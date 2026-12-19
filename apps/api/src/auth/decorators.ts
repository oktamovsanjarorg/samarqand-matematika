import { createParamDecorator, ExecutionContext, SetMetadata } from "@nestjs/common";
import type { RoleName, StaffPermission, ViewRole } from "@samarqand/shared";

export interface JwtUser {
  sub: string;
  role: RoleName;
  /** T-200: AuthGuard bazadan qo'yadi (ustozda hammasi, xodim bo'lmaganda bo'sh) */
  permissions?: StaffPermission[];
  /** Token tugash vaqti, soniya */
  exp?: number;
  /** T-351 (BR-A07): tokendagi ko'rinish; faqat bazadagi roli xodim bo'lsa kuchga kiradi */
  view?: ViewRole;
  /** T-351: ota-ona ko'rinishida ustoz tanlagan o'quvchi (StudentProfile id) */
  child?: string;
  /** Tokendagi o'quvchi (User id): ustoz uni aynan o'quvchidek ko'radi. Faqat TEACHER va faqat o'qish */
  as?: string;
  /** AuthGuard qo'yadi: `as` kuchda bo'lsa `sub` o'quvchi, `viewer` esa uni ko'rayotgan ustoz */
  viewer?: string;
  /** AuthGuard qo'yadi: so'rov o'qish rejimida, yozuvchi amallar rad etiladi */
  readOnly?: boolean;
  /** AuthGuard qo'yadi: hisobning bazadagi xodim roli (ko'rinishda ham) */
  staffRole?: RoleName;
}

export const IS_PUBLIC = "isPublic";
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const ROLES_KEY = "roles";
export const Roles = (...roles: RoleName[]) => SetMetadata(ROLES_KEY, roles);

/**
 * T-198: yordamchiga shu bo'limlardan biri berilgan bo'lishi kerak (ustozga ta'sir qilmaydi).
 * @Roles bilan birga ishlatiladi: rol tekshiruvidan keyin qo'llanadi. Handler'dagisi class'nikidan ustun
 */
export const PERMS_KEY = "staffPermissions";
export const Perm = (...perms: StaffPermission[]) => SetMetadata(PERMS_KEY, perms);

/**
 * t1218: o'quvchi roli uchun standart QAT'IY: qabul qilinmagan yoki faol guruhsiz o'quvchi har endpoint'dan 403 (NOT_MEMBER)
 * oladi. Faqat shu belgi qo'yilgan endpoint'lar ochiq (ro'yxatdan o'tish, profil, ustozga yozish). Yangi endpoint
 * yopiq bo'lib tug'iladi: ochish ongli qaror bo'lishi kerak.
 */
export const GROUPLESS_KEY = "openToGroupless";
export const OpenToGroupless = () => SetMetadata(GROUPLESS_KEY, true);

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): JwtUser => ctx.switchToHttp().getRequest().user,
);
