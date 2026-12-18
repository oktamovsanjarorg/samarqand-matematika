import { BadRequestException, Body, Controller, Get, Headers, HttpCode, Post, Query } from "@nestjs/common";
import {
  authTelegramBody,
  STAFF_ROLES,
  staffViewBody,
  type AuthResponse,
  type ViewStudent,
} from "@samarqand/shared";
import { ProfileService } from "../students/profile.service";
import { parseBody } from "../common/zod";
import { AuthService } from "./auth.service";
import { CurrentUser, JwtUser, Public } from "./decorators";
import { StaffViewService } from "./staff-view.service";

@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly profile: ProfileService,
    private readonly views: StaffViewService,
  ) {}

  @Public()
  @Post("telegram")
  @HttpCode(200)
  async telegram(@Body() body: unknown): Promise<AuthResponse> {
    const parsed = authTelegramBody.safeParse(body);
    if (!parsed.success) throw new BadRequestException("initData kerak");
    const auth = await this.auth.loginWithTelegram(parsed.data.initData);
    // T-189: Mini App ochilishida ikkinchi so'rov (/me/profile) kutilmaydi. Xodim admin panelga o'tadi
    if (STAFF_ROLES.includes(auth.user.role)) return auth;
    return { ...auth, profile: await this.profile.my(auth.user.id, auth.user.role) };
  }

  /**
   * T-351: xodim ilovani o'quvchi yoki ota-ona ko'rinishida ochadi. @Roles yo'q: ko'rinish ichida (roli
   * vaqtincha STUDENT/PARENT) boshqasiga o'tish uchun ham kerak; xodim ekanini servis bazadagi roldan tekshiradi
   */
  @Post("view")
  @HttpCode(200)
  view(@CurrentUser() u: JwtUser, @Body() body: unknown): Promise<AuthResponse> {
    return this.views.open(u, parseBody(staffViewBody, body));
  }

  /** O'quvchi ko'zi bilan ko'rish (faqat o'qish): sahifa yangilanganda sessiya tiklanadi, token o'sha qoladi */
  @Get("view/current")
  current(@CurrentUser() u: JwtUser, @Headers("authorization") auth?: string): Promise<AuthResponse> {
    return this.views.current(u, (auth ?? "").replace(/^Bearer /, ""));
  }

  /** T-373: ko'rinish ichidan (roli vaqtincha PARENT) chaqiriladi; xodim va huquqni servis bazadan tekshiradi */
  @Get("view/students")
  students(@CurrentUser() u: JwtUser, @Query("q") q?: string): Promise<ViewStudent[]> {
    return this.views.search(u, String(q ?? "").slice(0, 80));
  }
}
