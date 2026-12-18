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
import { IS_PUBLIC, JwtUser, PERMS_KEY, ROLES_KEY } from "./decorators";

interface AuthRequest {
  headers?: { authorization?: string };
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
    const { role, permissions = [], ...user } = asUser(payload, await this.current(payload.sub));
    req.user = { ...user, role, permissions };

    const roles = this.reflector.getAllAndOverride<RoleName[] | undefined>(ROLES_KEY, targets);
    if (roles?.length && !roles.includes(role)) throw new ForbiddenException("Ruxsat yoʻq");
    const perms = this.reflector.getAllAndOverride<StaffPermission[] | undefined>(PERMS_KEY, targets);
    if (role === "ASSISTANT" && perms?.length && !perms.some((p) => permissions.includes(p)))
      throw new ForbiddenException({
        code: ERROR_CODES.NO_PERMISSION,
        message: "Bu boʻlimga ruxsatingiz yoʻq. Ustozdan soʻrang",
      });
    return true;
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
  private async current(userId: string): Promise<{ role: RoleName; permissions: StaffPermission[] }> {
    const db = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, permissions: true, isBlocked: true, blockedReason: true },
    });
    if (!db) throw new UnauthorizedException("Hisob topilmadi");
    if (db.isBlocked) {
      const message = db.blockedReason ? `Hisob bloklangan: ${db.blockedReason}` : "Hisob bloklangan";
      throw new UnauthorizedException({ code: ERROR_CODES.BLOCKED, message });
    }
    return { role: db.role, permissions: db.permissions };
  }
}
