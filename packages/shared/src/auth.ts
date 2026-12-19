import { z } from "zod";
import type { MyProfile } from "./profile";
import { ROLES } from "./roles";
import { STAFF_PERMISSIONS } from "./staff";

export const authTelegramBody = z.object({ initData: z.string().min(1).max(4096) });
export type AuthTelegramBody = z.infer<typeof authTelegramBody>;

/** T-351: xodim ilovani shu rollar ko'zi bilan ko'ra oladi (bazadagi roli o'zgarmaydi, BR-A07) */
export const VIEW_ROLES = ["STUDENT", "PARENT"] as const;
export type ViewRole = (typeof VIEW_ROLES)[number];

export const staffViewBody = z.object({
  view: z.enum(VIEW_ROLES),
  /**
   * O'quvchi (User id). Ota-ona ko'rinishida: uning ota-onasi ko'radigan sahifa (bo'lmasa o'z farzandlari).
   * O'quvchi ko'rinishida: ustoz ilovani AYNAN shu o'quvchi ko'rgandek ochadi (faqat o'qish, 30 daqiqa)
   */
  studentId: z.string().min(1).max(40).optional(),
});
export type StaffViewBody = z.infer<typeof staffViewBody>;

/** T-373: ota-ona ko'rinishida qidirilgan o'quvchi */
export interface ViewStudent {
  /** User id: `POST /auth/view` dagi studentId */
  id: string;
  /** O'quvchi profili: ota-ona sahifasidagi farzand (ChildView.studentId) */
  studentId: string;
  name: string;
  group: string | null;
}

export const meSchema = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string().nullable(),
  username: z.string().nullable(),
  role: z.enum(ROLES),
  /** T-198: xodim huquqlari (ustozda hammasi, boshqa rollarda bo'sh) */
  permissions: z.array(z.enum(STAFF_PERMISSIONS)).optional(),
  /**
   * T-351: xodim shu rol ko'rinishida; preview: tanlangan o'quvchining ota-onasi ko'radigan sahifa;
   * pick: ilovaning o'zida istalgan o'quvchini tanlay oladi ("Oʻquvchilar" huquqi, T-373)
   */
  staffView: z
    .object({
      preview: z.boolean(),
      pick: z.boolean(),
      /** Ustoz o'quvchi ilovasini aynan o'quvchidek ko'ryapti: faqat o'qish, tasma ko'rinadi */
      readOnly: z.boolean().optional(),
      /** readOnly ko'rinishida: o'quvchining ismi (tasma uchun) */
      studentName: z.string().optional(),
    })
    .optional(),
});
export type Me = z.infer<typeof meSchema>;

export interface AuthResponse {
  token: string;
  expiresIn: string;
  user: Me;
  /** T-189: o'quvchi va ota-ona profili shu javobda: ilova ochilishida /me/profile kutilmaydi */
  profile?: MyProfile;
}

export const ERROR_CODES = {
  BLOCKED: "BLOCKED",
  /** Pullik dars: to'liq kirish (BR-A04) yo'q */
  LOCKED: "LOCKED",
  /** Ichida mavzu yoki dars bor: avval ularni o'chirish kerak */
  NOT_EMPTY: "NOT_EMPTY",
  /** Ustoz qabul qilgan: ismni endi faqat ustoz o'zgartiradi (BR-S01) */
  NAME_LOCKED: "NAME_LOCKED",
  /** T-247: shu telefonli o'quvchi bor (qo'shish formasi uni guruhga qo'shishni yoki ota-ona raqami deb saqlashni taklif qiladi) */
  PHONE_TAKEN: "PHONE_TAKEN",
  /** T-253: davomat belgisini oraliqda boshqa xodim o'zgartirdi */
  ATTENDANCE_CHANGED: "ATTENDANCE_CHANGED",
  /** Yordamchi bu savol bo'yicha yordam bermaydi: haftalik test ochiq (BR-T01) */
  AI_BLOCKED: "AI_BLOCKED",
  /** Yordamchining kunlik limiti tugadi (BR-T03) */
  AI_LIMIT: "AI_LIMIT",
  /** AI o'chiq yoki javob bermadi */
  AI_UNAVAILABLE: "AI_UNAVAILABLE",
  /** T-198: yordamchiga bu bo'lim berilmagan */
  NO_PERMISSION: "NO_PERMISSION",
  /** T-388: o'quvchi shu testda boshqa qatorga biriktirilgan (almashtirish taklif qilinadi) */
  RESULT_TAKEN: "RESULT_TAKEN",
  /** t1218: o'quvchi emas (tasdiqlanmagan yoki faol guruhda emas): faqat ro'yxatdan o'tish va ustozga yozish ochiq */
  NOT_MEMBER: "NOT_MEMBER",
} as const;

/** Admin panel: bot yuborgan bir martalik havoladagi token */
export const adminLinkBody = z.object({ token: z.string().min(20).max(200) });

/** Ustoz o'quvchi ko'rinishining amal qilish muddati (soniya): xavfsizlik uchun qisqa */
export const READ_ONLY_VIEW_TTL_SEC = 30 * 60;

/** Bir martalik admin kirish havolasining amal qilish muddati */
export const LOGIN_TOKEN_TTL_MS = 5 * 60 * 1000;
