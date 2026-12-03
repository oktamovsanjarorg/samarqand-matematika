import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import {
  MANUAL_MAX_LINES,
  normUzPhone,
  parseStudentLine,
  type StudentAddInput,
  type StudentAddResult,
  type StudentBulkInput,
  type StudentBulkResult,
} from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";

type Line = { line: number; text: string };

/** O'quvchini qo'lda kiritish va Telegram'ga avtomatik bog'lash (T-186) */
@Injectable()
export class ManualStudentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Bitta o'quvchi (T-240): oddiy formadan. Telefon bo'lsa noyob; bo'lmasa Telegram'ga qo'lda birlashtiriladi */
  async add(actorId: string, input: StudentAddInput): Promise<StudentAddResult> {
    await this.mustGroup(input.groupId);
    const raw = input.phone?.trim();
    const phone = raw ? normUzPhone(raw) : null;
    if (raw && !phone) throw new BadRequestException("Telefon notoʻgʻri: 9 yoki 998 bilan 12 raqam boʻlsin");
    const taken = phone ? await this.taken(phone) : null;
    if (taken) throw new ConflictException(taken);
    const id = await this.create(actorId, input.fullName, phone, input.groupId ?? null);
    await this.audit.log({
      actorId,
      action: "student.create",
      entity: "User",
      entityId: id,
      data: { created: 1, skipped: 0, groupId: input.groupId ?? null },
    });
    return { id, fullName: input.fullName, phone };
  }

  private async mustGroup(groupId?: string | null) {
    if (groupId && !(await this.prisma.group.count({ where: { id: groupId, isActive: true } })))
      throw new NotFoundException("Guruh topilmadi");
  }

  /** Har qator "Ism Familiya, telefon"; shu telefonli o'quvchi bor bo'lsa qator o'tkazib yuboriladi */
  async bulk(actorId: string, input: StudentBulkInput): Promise<StudentBulkResult> {
    await this.mustGroup(input.groupId);
    const lines: Line[] = input.text
      .split(/\r?\n/)
      .map((text, i) => ({ line: i + 1, text: text.trim() }))
      .filter((l) => l.text)
      .slice(0, MANUAL_MAX_LINES);
    const out: StudentBulkResult = { created: [], skipped: [] };
    const seen = new Set<string>();
    for (const l of lines) {
      const p = parseStudentLine(l.text);
      if ("error" in p) {
        out.skipped.push({ ...l, reason: p.error });
        continue;
      }
      const reason = seen.has(p.phone) ? "Roʻyxatda ikki marta" : await this.taken(p.phone);
      seen.add(p.phone);
      if (reason) {
        out.skipped.push({ ...l, reason });
        continue;
      }
      const id = await this.create(actorId, p.fullName, p.phone, input.groupId ?? null);
      out.created.push({ id, fullName: p.fullName, phone: p.phone });
    }
    await this.audit.log({
      actorId,
      action: "student.create",
      entity: "User",
      data: { created: out.created.length, skipped: out.skipped.length, groupId: input.groupId ?? null },
    });
    return out;
  }

  private async taken(phone: string): Promise<string | null> {
    const u = await this.prisma.user.findFirst({
      where: { phone },
      select: { role: true, firstName: true, student: { select: { fullName: true } } },
    });
    if (!u) return null;
    if (u.role !== "STUDENT") return "Bu telefon xodim yoki ota-onaga tegishli";
    return `Bu telefon bilan oʻquvchi bor: ${u.student?.fullName ?? u.firstName}`;
  }

  private async create(actorId: string, fullName: string, phone: string | null, groupId: string | null) {
    const [first = fullName, ...rest] = fullName.split(" ");
    const now = new Date();
    const u = await this.prisma.user.create({
      data: {
        telegramId: null,
        firstName: first,
        lastName: rest.join(" ") || null,
        phone,
        student: {
          create: { fullName, acceptedAt: now, acceptedById: actorId, announcedAt: now, groupId },
        },
      },
      select: { id: true },
    });
    return u.id;
  }
}
