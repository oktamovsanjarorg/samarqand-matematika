import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import {
  ERROR_CODES,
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

  /**
   * Bitta o'quvchi (T-240): oddiy formadan. Telefon bo'lsa noyob: boshqa o'quvchida bo'lsa 409 PHONE_TAKEN
   * (forma o'sha o'quvchini guruhga qo'shishni yoki raqamni ota-onaniki deb saqlashni taklif qiladi, T-247).
   * parentPhone: o'z raqami yo'q, ota-ona raqami ma'lum (aka-uka bitta raqam bilan) — T-224 bo'yicha
   * shu raqamli odam botga kirsa "ota-onasimisiz?" deb so'raladi
   */
  async add(actorId: string, input: StudentAddInput): Promise<StudentAddResult> {
    await this.mustGroup(input.groupId);
    const phone = this.phoneOf(input.phone);
    const parentPhone = this.phoneOf(input.parentPhone);
    const taken = phone ? await this.taken(phone) : null;
    if (taken?.student) throw new ConflictException({ code: ERROR_CODES.PHONE_TAKEN, message: taken.reason });
    if (taken) throw new ConflictException(taken.reason);
    const id = await this.create(actorId, input.fullName, phone, input.groupId ?? null);
    if (parentPhone)
      await this.prisma.studentProfile.update({
        where: { userId: id },
        data: { parentPhones: [parentPhone] },
      });
    await this.audit.log({
      actorId,
      action: "student.create",
      entity: "User",
      entityId: id,
      data: { created: 1, skipped: 0, groupId: input.groupId ?? null, parentPhone: !!parentPhone },
    });
    return { id, fullName: input.fullName, phone };
  }

  private phoneOf(raw?: string | null): string | null {
    const text = raw?.trim();
    if (!text) return null;
    const phone = normUzPhone(text);
    if (!phone) throw new BadRequestException("Telefon notoʻgʻri: 9 yoki 998 bilan 12 raqam boʻlsin");
    return phone;
  }

  private async mustGroup(groupId?: string | null) {
    if (groupId && !(await this.prisma.group.count({ where: { id: groupId, isActive: true } })))
      throw new NotFoundException("Guruh topilmadi");
  }

  /**
   * Har qator "Ism Familiya, telefon" yoki faqat ism (T-297). Telefon band bo'lsa yoki telefonsiz qatordagi
   * ism bilan o'quvchi allaqachon bo'lsa (takror kiritmaslik uchun) qator sabab bilan o'tkaziladi
   */
  async bulk(actorId: string, input: StudentBulkInput): Promise<StudentBulkResult> {
    await this.mustGroup(input.groupId);
    const lines: Line[] = input.text
      .split(/\r?\n/)
      .map((text, i) => ({ line: i + 1, text: text.trim() }))
      .filter((l) => l.text)
      .slice(0, MANUAL_MAX_LINES);
    const parsed = lines.map((l) => ({ l, p: parseStudentLine(l.text) }));
    const ok = parsed.flatMap(({ p }) => ("error" in p ? [] : [p]));
    const known = await this.knownNames(ok.filter((p) => !p.phone).map((p) => p.fullName));
    const out: StudentBulkResult = { created: [], skipped: [] };
    const seen = new Set<string>();
    for (const { l, p } of parsed) {
      if ("error" in p) {
        out.skipped.push({ ...l, reason: p.error });
        continue;
      }
      const reason = await this.skipReason(p, seen, known);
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

  private async skipReason(
    p: { fullName: string; phone: string | null },
    seen: Set<string>,
    known: Set<string>,
  ): Promise<string | undefined> {
    const key = p.phone ?? `name:${p.fullName.toLowerCase()}`;
    if (seen.has(key)) return "Roʻyxatda ikki marta";
    seen.add(key);
    if (p.phone) return (await this.taken(p.phone))?.reason;
    if (known.has(p.fullName.toLowerCase()))
      return "Shu ismli oʻquvchi bor: ajratish uchun telefonini yozing";
    return undefined;
  }

  /** Telefonsiz qatorlar uchun: shu ismli o'quvchilar (kichik harfda), bitta so'rov bilan */
  private async knownNames(names: string[]): Promise<Set<string>> {
    if (!names.length) return new Set();
    const rows = await this.prisma.studentProfile.findMany({
      where: { OR: names.map((n) => ({ fullName: { equals: n, mode: "insensitive" as const } })) },
      select: { fullName: true },
    });
    return new Set(rows.flatMap((r) => (r.fullName ? [r.fullName.toLowerCase()] : [])));
  }

  private async taken(phone: string): Promise<{ reason: string; student: boolean } | null> {
    const u = await this.prisma.user.findFirst({
      where: { phone },
      select: { role: true, firstName: true, student: { select: { fullName: true } } },
    });
    if (!u) return null;
    if (u.role !== "STUDENT") return { reason: "Bu telefon xodim yoki ota-onaga tegishli", student: false };
    return { reason: `Bu telefon bilan oʻquvchi bor: ${u.student?.fullName ?? u.firstName}`, student: true };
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
