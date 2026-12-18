import { Injectable, NotFoundException } from "@nestjs/common";
import { effectivePermissions, type StaffActivity, type StaffCard } from "@samarqand/shared";
import { personName, PERSON_SELECT } from "../common/person";
import { PrismaService } from "../prisma/prisma.service";

const TASHKENT = "+05:00";
const monthOf = (d: Date) => new Date(d.getTime() + 5 * 3_600_000).toISOString().slice(0, 7);

/** [oy boshi, keyingi oy boshi) Toshkent vaqti bilan */
function bounds(month: string): { from: Date; to: Date } {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
  return {
    from: new Date(`${month}-01T00:00:00${TASHKENT}`),
    to: new Date(`${next}-01T00:00:00${TASHKENT}`),
  };
}

/**
 * t1218: yordamchi kartasi (faqat ustoz): kimligi, belgilangan oylik va tanlangan oydagi ishi.
 * Ish: davomat belgilagan guruhlari/darslari va tekshirgan yechimlari
 */
@Injectable()
export class StaffCardService {
  constructor(private readonly prisma: PrismaService) {}

  async card(id: string, month: string): Promise<StaffCard> {
    const u = await this.prisma.user.findFirst({
      where: { id, role: { in: ["TEACHER", "ASSISTANT"] } },
      select: {
        id: true,
        username: true,
        phone: true,
        role: true,
        lastSeenAt: true,
        permissions: true,
        salaryUzs: true,
        createdAt: true,
        ...PERSON_SELECT,
      },
    });
    if (!u) throw new NotFoundException("Xodim topilmadi");
    return {
      staff: {
        id: u.id,
        name: personName(u),
        username: u.username,
        phone: u.phone,
        role: u.role === "TEACHER" ? "TEACHER" : "ASSISTANT",
        lastSeenAt: u.lastSeenAt?.toISOString() ?? null,
        permissions: effectivePermissions(u.role, u.permissions),
      },
      salaryUzs: u.salaryUzs,
      since: monthOf(u.createdAt),
      activity: await this.activity(id, month),
    };
  }

  private async activity(id: string, month: string): Promise<StaffActivity> {
    const { from, to } = bounds(month);
    const [marks, reviewed] = await Promise.all([
      this.prisma.attendance.groupBy({
        by: ["groupId", "date"],
        where: {
          markedById: id,
          date: { gte: new Date(`${month}-01T00:00:00Z`), lt: new Date(`${monthOf(to)}-01T00:00:00Z`) },
        },
        _count: { _all: true },
      }),
      this.prisma.weeklyAnswer.count({ where: { reviewedById: id, reviewedAt: { gte: from, lt: to } } }),
    ]);
    const perGroup = new Map<string, number>();
    for (const m of marks) perGroup.set(m.groupId, (perGroup.get(m.groupId) ?? 0) + 1);
    const names = await this.prisma.group.findMany({
      where: { id: { in: [...perGroup.keys()] } },
      select: { id: true, name: true },
    });
    const groups = names
      .map((g) => ({ id: g.id, name: g.name, lessons: perGroup.get(g.id) ?? 0 }))
      .sort((a, b) => b.lessons - a.lessons || a.name.localeCompare(b.name));
    return {
      month,
      lessons: marks.length,
      marks: marks.reduce((s, m) => s + m._count._all, 0),
      reviewed,
      groups,
    };
  }
}
