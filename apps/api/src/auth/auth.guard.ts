import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import {
  effectivePermissions,
  ERROR_CODES,
  STAFF_ROLES,
  type RoleName,
  type StaffPermission,
} from "@samarqand/shared";
import { validateInitData } from "@samarqand/shared/server";
import { ENV, type Env } from "../config/env";
import { PrismaService } from "../prisma/prisma.service";
import { isMember } from "../access/access-rules";
import { GROUPLESS_KEY, IS_PUBLIC, JwtUser, PERMS_KEY, ROLES_KEY } from "./decorators";

interface AuthRequest {
  headers?: { authorization?: string };
  method?: string;
  user?: JwtUser;
}

/** t1218: Mini App kirish javobini kutmay yuboradigan so'rov sarlavhasi (Telegram tavsiyasi: `tma <initData>`) */
const TMA = "tma ";

/**
 * T-351 (BR-A07): xodim boshqa rol ko'rinishida bo'lsa so'rov shu rol bilan tekshiriladi: admin endpoint'lari
 * yopiladi, huquq faqat kamayadi. Xodim bo'lmagan hisobda tokendagi ko'rinish e'tiborsiz qoladi.
 */
function asUser(payload: JwtUser, db: { role: RoleName; permissions: StaffPermission[] }): JwtUser {
  const granted = effectivePermissions(db.role, db.permissions);
  const user: JwtUser = { sub: payload.sub, role: db.role, permissions: granted };
  if (payload.exp) user.exp = payload.exp;
  if (!STAFF_ROLES.includes(db.role)) return user;
  user.staffRole = db.role;
  if (!payload.view) return user;
  // O'quvchini tanlab ko'rish "O'quvchilar" huquqi bilan: huquq olinsa darhol yopiladi
  const child = payload.view === "PARENT" && granted.includes("STUDENTS") ? payload.child : undefined;
  return { ...user, role: payload.view, view: payload.view, permissions: [], ...(child ? { child } : {}) };
}

const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * "O'quvchi ko'zi bilan" ko'rish: faqat bazadagi roli TEACHER bo'lgan ustoz, faqat mavjud o'quvchi.
 * So'rov o'quvchi sifatida (`sub` = o'quvchi) bajariladi: o'sha servislar, o'sha javoblar. Yozish yo'q.
 */
function asStudent(user: JwtUser, payload: JwtUser, student: string): JwtUser {
  const out: JwtUser = {
    sub: student,
    role: "STUDENT",
    permissions: [],
    view: "STUDENT",
    as: student,
    viewer: payload.sub,
    readOnly: true,
    ...(user.staffRole ? { staffRole: user.staffRole } : {}),
  };
  if (payload.exp) out.exp = payload.exp;
  return out;
}

/** O'qish rejimida faqat o'qiydigan so'rovlar o'tadi: yozuvchi amal serverning o'zida rad etiladi */
function assertRead(method: string | undefined): void {
  if (!READ_METHODS.has((method ?? "").toUpperCase()))
    throw new ForbiddenException("Koʻrish rejimida oʻzgartirib boʻlmaydi");
}
const NOT_MEMBER_MESSAGE = "Siz hali guruhga qoʻshilmagansiz. Ustoz tasdiqlashini kuting yoki ustozga yozing";

/** Global guard: JWT tekshiradi, keyin @Roles() bo'yicha ruxsatni tekshiradi */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const req = ctx.switchToHttp().getRequest<AuthRequest>();
    const payload = await this.credentials(req.headers?.authorization);
    const db = await this.current(payload.sub);
    const { role, permissions = [], ...user } = await this.resolve(payload, db);
    req.user = { ...user, role, permissions };
    if (user.readOnly) assertRead(req.method);

    this.authorize(ctx, { role, permissions, staffRole: user.staffRole, member: db.member });
    return true;
  }

  /** @Roles, @Perm va a'zolik (t1218) tekshiruvi */
  private authorize(
    ctx: ExecutionContext,
    who: { role: RoleName; permissions: StaffPermission[]; staffRole?: RoleName; member: boolean },
  ): void {
    const targets = [ctx.getHandler(), ctx.getClass()];
    const { role, permissions } = who;
    const roles = this.reflector.getAllAndOverride<RoleName[] | undefined>(ROLES_KEY, targets);
    if (roles?.length && !roles.includes(role)) throw new ForbiddenException("Ruxsat yoʻq");
    const perms = this.reflector.getAllAndOverride<StaffPermission[] | undefined>(PERMS_KEY, targets);
    if (role === "ASSISTANT" && perms?.length && !perms.some((p) => permissions.includes(p)))
      throw new ForbiddenException({
        code: ERROR_CODES.NO_PERMISSION,
        message: "Bu boʻlimga ruxsatingiz yoʻq. Ustozdan soʻrang",
      });
    // t1218: guruhsiz yoki qabul qilinmagan o'quvchi faqat @OpenToGroupless endpoint'larga kiradi (xodim ko'rinishi bundan mustasno)
    const open = this.reflector.getAllAndOverride<boolean>(GROUPLESS_KEY, targets);
    if (role === "STUDENT" && !who.staffRole && !who.member && !open)
      throw new ForbiddenException({ code: ERROR_CODES.NOT_MEMBER, message: NOT_MEMBER_MESSAGE });
  }

  private async resolve(
    payload: JwtUser,
    db: { role: RoleName; permissions: StaffPermission[] },
  ): Promise<JwtUser> {
    const user = asUser(payload, db);
    if (!payload.as) return user;
    // Token ustoz uchun berilgan; roli olingan yoki o'quvchi o'chirilgan bo'lsa ko'rinish darhol yopiladi
    if (db.role !== "TEACHER") throw new ForbiddenException("Ruxsat yoʻq");
    const target = await this.prisma.user.findUnique({
      where: { id: payload.as },
      select: { role: true },
    });
    if (target?.role !== "STUDENT") throw new UnauthorizedException("Oʻquvchi topilmadi");
    return asStudent(user, payload, payload.as);
  }

  private credentials(header: string | undefined): Promise<JwtUser> {
    if (header?.startsWith("Bearer ")) return this.verify(header.slice(7));
    if (header?.startsWith(TMA)) return this.fromInitData(header.slice(TMA.length));
    throw new UnauthorizedException("Token yoʻq");
  }

  /**
   * t1218: ilova ochilganda ma'lumot so'rovlari kirish (JWT) javobini kutmasdan initData bilan ketadi: sekin
   * internetda bir aylanish tejaladi. Faqat bazada bor, xodim bo'lmagan hisob: yangi foydalanuvchi va xodim
   * (qisqa muddatli initData, ko'rinishlar) 401 oladi va ilova odatdagidek kirib so'rovni takrorlaydi.
   */
  private async fromInitData(initData: string): Promise<JwtUser> {
    let tgId: number;
    try {
      tgId = validateInitData(initData, this.env.BOT_TOKEN, this.env.INIT_DATA_MAX_AGE_SEC).user.id;
    } catch {
      throw new UnauthorizedException("initData yaroqsiz");
    }
    const user = await this.prisma.user.findUnique({
      where: { telegramId: BigInt(tgId) },
      select: { id: true, role: true },
    });
    if (!user || STAFF_ROLES.includes(user.role)) throw new UnauthorizedException("Avval kiring");
    return { sub: user.id, role: user.role };
  }

  private async verify(token: string): Promise<JwtUser> {
    try {
      return await this.jwt.verifyAsync<JwtUser>(token);
    } catch {
      throw new UnauthorizedException("Token yaroqsiz");
    }
  }

  /**
   * Har so'rovda hisob bazadan tekshiriladi: bloklangan yoki o'chirilgan foydalanuvchining tokeni
   * darhol kuchini yo'qotadi, rol va yordamchi huquqlari ham bazadagisi olinadi (tokendagisi eskirgan bo'lishi mumkin).
   */
  private async current(
    userId: string,
  ): Promise<{ role: RoleName; permissions: StaffPermission[]; member: boolean }> {
    const db = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        role: true,
        permissions: true,
        isBlocked: true,
        blockedReason: true,
        student: { select: { acceptedAt: true, group: { select: { isActive: true } } } },
      },
    });
    if (!db) throw new UnauthorizedException("Hisob topilmadi");
    if (db.isBlocked) {
      const message = db.blockedReason ? `Hisob bloklangan: ${db.blockedReason}` : "Hisob bloklangan";
      throw new UnauthorizedException({ code: ERROR_CODES.BLOCKED, message });
    }
    const member = isMember({
      accepted: !!db.student?.acceptedAt,
      groupActive: !!db.student?.group?.isActive,
    });
    return { role: db.role, permissions: db.permissions, member };
  }
}
