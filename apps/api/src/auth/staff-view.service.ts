import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import {
  effectivePermissions,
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
