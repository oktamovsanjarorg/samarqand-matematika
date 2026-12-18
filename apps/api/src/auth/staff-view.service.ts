import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import {
  effectivePermissions,
  READ_ONLY_VIEW_TTL_SEC,
  type AuthResponse,
  type StaffViewBody,
  type ViewStudent,
} from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { PERSON_SELECT, personName } from "../common/person";
import { PrismaService } from "../prisma/prisma.service";
import { searchWhere } from "../students/admin-students.service";
import { ProfileService } from "../students/profile.service";
import { UsersService } from "../users/users.service";
import type { JwtUser } from "./decorators";

/**
 * T-351 (BR-A07): ustoz yoki yordamchi ilovani o'quvchi yoki ota-ona ko'rinishida ochadi.
 * Bazadagi rol o'zgarmaydi: yangi token faqat huquqni kamaytiradi va asl token bilan birga tugaydi.
 */
@Injectable()
export class StaffViewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly users: UsersService,
    private readonly profile: ProfileService,
    private readonly audit: AuditService,
  ) {}

  async open(u: JwtUser, { view, studentId }: StaffViewBody): Promise<AuthResponse> {
    if (!u.staffRole) throw new ForbiddenException("Ruxsat yoʻq");
    if (view === "STUDENT" && studentId) return this.openStudent(u, studentId);
    // Sahifa yangilanganda ilova shu ko'rinishni qayta so'raydi: tanlangan o'quvchi saqlanadi
    const again = u.view === view && !studentId;
    const child = studentId ? await this.child(u.sub, studentId) : again ? u.child : undefined;
    const left = Math.max(1, (u.exp ?? 0) - Math.floor(Date.now() / 1000));
    const token = await this.jwt.signAsync(
      { sub: u.sub, role: u.staffRole, view, ...(child ? { child } : {}) },
      { expiresIn: left },
    );
    if (!again)
      await this.audit.log({
        actorId: u.sub,
        action: "staff.view",
        entity: "User",
        entityId: studentId ?? u.sub,
        data: { view },
      });
    const [me, profile, pick] = await Promise.all([
      this.users.me(u.sub),
      this.profile.my(u.sub, view),
      this.canPick(u.sub),
    ]);
    return {
      token,
      expiresIn: `${left}s`,
      user: { ...me, role: view, permissions: [], staffView: { preview: !!child, pick } },
      profile,
    };
  }

  /**
   * Ustoz ilovani tanlangan o'quvchining o'zidek ochadi: guard so'rovlarni o'quvchi sifatida bajaradi,
   * lekin faqat o'qish (yozuvchi amal 403). Token 30 daqiqa; har ochilish jurnalga yoziladi.
   */
  async openStudent(u: JwtUser, studentId: string): Promise<AuthResponse> {
    if (u.staffRole !== "TEACHER") throw new ForbiddenException("Ruxsat yoʻq");
    const target = await this.prisma.user.findFirst({
      where: { id: studentId, role: "STUDENT" },
      select: { id: true },
    });
    if (!target) throw new NotFoundException("Oʻquvchi topilmadi");
    const left = Math.max(1, (u.exp ?? 0) - Math.floor(Date.now() / 1000));
    const ttl = Math.min(left, READ_ONLY_VIEW_TTL_SEC);
    const token = await this.jwt.signAsync(
      { sub: u.sub, role: u.staffRole, view: "STUDENT", as: studentId },
      { expiresIn: ttl },
    );
    await this.audit.log({
      actorId: u.sub,
      action: "staff.view_student",
      entity: "User",
      entityId: studentId,
      data: { readOnly: true, minutes: Math.ceil(ttl / 60) },
    });
    return { ...(await this.studentSession(studentId)), token, expiresIn: `${ttl}s` };
  }

  /** Ko'rinish ochiq turganda sahifa yangilansa: o'sha token, o'quvchining joriy holati; jurnalga qayta yozilmaydi */
  async current(u: JwtUser, token: string): Promise<AuthResponse> {
    if (!u.readOnly) throw new ForbiddenException("Ruxsat yoʻq");
    const left = Math.max(1, (u.exp ?? 0) - Math.floor(Date.now() / 1000));
    return { ...(await this.studentSession(u.sub)), token, expiresIn: `${left}s` };
  }

  private async studentSession(studentId: string): Promise<Omit<AuthResponse, "token" | "expiresIn">> {
    const [me, profile] = await Promise.all([
      this.users.me(studentId),
      this.profile.my(studentId, "STUDENT"),
    ]);
    const studentName =
      profile.fullName ?? ([me.firstName, me.lastName].filter(Boolean).join(" ") || "Oʻquvchi");
    return {
      user: {
        ...me,
        role: "STUDENT",
        permissions: [],
        staffView: { preview: true, pick: false, readOnly: true, studentName },
      },
      profile,
    };
  }

  /** T-373: ota-ona ko'rinishida o'quvchi tanlash: ism, username yoki telefon bo'yicha */
  async search(u: JwtUser, q: string): Promise<ViewStudent[]> {
    if (!u.staffRole) throw new ForbiddenException("Ruxsat yoʻq");
    await this.mustPick(u.sub);
    if (q.trim().length < 2) return [];
    const rows = await this.prisma.studentProfile.findMany({
      where: { user: { role: "STUDENT", isBlocked: false, AND: [searchWhere(q)] } },
      select: { id: true, userId: true, group: { select: { name: true } }, user: { select: PERSON_SELECT } },
      orderBy: [{ fullName: "asc" }, { createdAt: "asc" }],
      take: 20,
    });
    return rows.map((r) => ({
      id: r.userId,
      studentId: r.id,
      name: personName(r.user),
      group: r.group?.name ?? null,
    }));
  }

  /** Faqat "O'quvchilar" huquqi bor xodim: u bu ma'lumotni panelda ham ko'radi */
  private async canPick(staffId: string): Promise<boolean> {
    const staff = await this.prisma.user.findUniqueOrThrow({
      where: { id: staffId },
      select: { role: true, permissions: true },
    });
    return effectivePermissions(staff.role, staff.permissions).includes("STUDENTS");
  }

  private async mustPick(staffId: string): Promise<void> {
    if (!(await this.canPick(staffId)))
      throw new ForbiddenException("Bu boʻlimga ruxsatingiz yoʻq. Ustozdan soʻrang");
  }

  private async child(staffId: string, studentId: string): Promise<string> {
    await this.mustPick(staffId);
    const p = await this.prisma.studentProfile.findUnique({
      where: { userId: studentId },
      select: { id: true },
    });
    if (!p) throw new NotFoundException("Oʻquvchi topilmadi");
    return p.id;
  }
}
