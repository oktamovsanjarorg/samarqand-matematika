import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { SalaryMonth, SalaryPaid, SalaryPayInput, SalaryRow } from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { personName, PERSON_SELECT } from "../common/person";
import { PrismaService } from "../prisma/prisma.service";
import { trashRecord } from "../trash/trash-people";

const PAID_SELECT = { id: true, month: true, amountUzs: true, note: true, paidAt: true } as const;
const toPaid = (p: { id: string; month: string; amountUzs: number; note: string | null; paidAt: Date }) =>
  ({ ...p, paidAt: p.paidAt.toISOString() }) satisfies SalaryPaid;

/**
 * t1218: yordamchilar (shogirdlar) oyligi. Ustoz har biriga belgilangan summa yozadi va oy bo'yicha chiqaradi:
 * bitta oyda bitta yozuv, yozuv bor = to'landi. Tushumda xarajat sifatida ko'rinadi (IncomeService)
 */
@Injectable()
export class SalariesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Faol yordamchilar va shu oyda oylik olganlar (keyin olib tashlanganlar ham) */
  async month(month: string): Promise<SalaryMonth> {
    const users = await this.prisma.user.findMany({
      where: { OR: [{ role: "ASSISTANT", isBlocked: false }, { salaries: { some: { month } } }] },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        role: true,
        salaryUzs: true,
        ...PERSON_SELECT,
        salaries: { where: { month }, select: PAID_SELECT },
      },
    });
    const rows: SalaryRow[] = users.map((u) => ({
      staffId: u.id,
      name: personName(u),
      salaryUzs: u.salaryUzs,
      active: u.role === "ASSISTANT",
      paid: u.salaries[0] ? toPaid(u.salaries[0]) : null,
    }));
    const paidUzs = rows.reduce((s, r) => s + (r.paid?.amountUzs ?? 0), 0);
    const dueUzs = rows.reduce((s, r) => s + (r.active && !r.paid ? (r.salaryUzs ?? 0) : 0), 0);
    return { month, rows, paidUzs, dueUzs };
  }

  /** Belgilangan oylik (null: olib tashlash) */
  async setSalary(actorId: string, staffId: string, salaryUzs: number | null): Promise<void> {
    await this.assistant(staffId);
    await this.prisma.user.update({ where: { id: staffId }, data: { salaryUzs } });
    await this.audit.log({
      actorId,
      action: "salary.set",
      entity: "User",
      entityId: staffId,
      data: { fields: ["salaryUzs"] },
    });
  }

  async pay(actorId: string, input: SalaryPayInput): Promise<SalaryPaid> {
    await this.assistant(input.staffId);
    const taken = await this.prisma.staffSalary.findUnique({
      where: { staffId_month: { staffId: input.staffId, month: input.month } },
      select: { id: true },
    });
    if (taken) throw new ConflictException("Bu oy uchun oylik allaqachon chiqarilgan");
    const p = await this.prisma.staffSalary.create({
      data: { ...input, note: input.note || null, paidById: actorId },
      select: PAID_SELECT,
    });
    await this.audit.log({
      actorId,
      action: "salary.pay",
      entity: "StaffSalary",
      entityId: p.id,
      data: { month: p.month },
    });
    return toPaid(p);
  }

  /** Xato chiqarilgan oylikni bekor qilish */
  async cancel(actorId: string, id: string): Promise<void> {
    const row = await this.prisma.staffSalary.findUnique({
      where: { id },
      include: { staff: { select: PERSON_SELECT } },
    });
    if (!row) throw new NotFoundException("Oylik topilmadi");
    const { staff, ...p } = row;
    const title = `${personName(staff)} · ${p.month}`;
    const data = { salary: p };
    await this.prisma.$transaction([
      trashRecord(this.prisma, { actorId, entity: "Salary", entityId: id, title, data }),
      this.prisma.staffSalary.delete({ where: { id } }),
    ]);
    await this.audit.log({
      actorId,
      action: "salary.cancel",
      entity: "StaffSalary",
      entityId: id,
      data: { month: p.month },
    });
  }

  /** Bitta yordamchining oyliklar tarixi, yangisi birinchi */
  async history(staffId: string): Promise<SalaryPaid[]> {
    const rows = await this.prisma.staffSalary.findMany({
      where: { staffId },
      orderBy: { month: "desc" },
      take: 24,
      select: PAID_SELECT,
    });
    return rows.map(toPaid);
  }

  private async assistant(id: string): Promise<void> {
    const u = await this.prisma.user.findUnique({ where: { id }, select: { role: true } });
    if (u?.role !== "ASSISTANT") throw new NotFoundException("Yordamchi topilmadi");
  }
}
