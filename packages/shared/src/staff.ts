import { z } from "zod";
import { STAFF_PERMISSIONS, type StaffPermission } from "./staff-consts";

export * from "./staff-consts";

/** Takrorlar olib tashlanadi, tartib STAFF_PERMISSIONS bo'yicha */
export const staffPermissions = z
  .array(z.enum(STAFF_PERMISSIONS))
  .max(STAFF_PERMISSIONS.length * 2)
  .transform((list) => STAFF_PERMISSIONS.filter((p) => list.includes(p)));

/** Xodim: ustoz (egasi, .env dagi OWNER_*) yoki yordamchi (T-086) */
export interface StaffRow {
  id: string;
  name: string;
  username: string | null;
  /** Telefon (botda ulashgan yoki ustoz kiritgan); yo'q bo'lsa null */
  phone: string | null;
  role: "TEACHER" | "ASSISTANT";
  lastSeenAt: string | null;
  /** Ustozda hammasi */
  permissions: StaffPermission[];
}

/** permissions berilmasa hammasi (avvalgi xulq) */
export const staffAdd = z.object({
  userId: z.string().min(1),
  permissions: staffPermissions.default([...STAFF_PERMISSIONS]),
});
export type StaffAdd = z.infer<typeof staffAdd>;

/** T-155: yordamchini havola bilan taklif qilish. Bitta faol havola, 24 soat, bir marta ishlaydi */
export const STAFF_INVITE_TTL_MS = 24 * 3_600_000;
/** Havola orqali kelgan yordamchi shu huquqlarni oladi */
export const staffInviteCreate = z.object({ permissions: staffPermissions.default([...STAFF_PERMISSIONS]) });
/** Mavjud yordamchining huquqlarini o'zgartirish */
export const staffPermissionsPatch = z.object({ permissions: staffPermissions });
export interface StaffInvite {
  /** t.me/<bot>?start=s_<kod>; bot nomi aniqlanmasa null (kod baribir ishlaydi) */
  link: string | null;
  code: string;
  expiresAt: string;
  permissions: StaffPermission[];
}
/** Bot → API: taklif kodini ishlatish natijasi */
export type StaffInviteStatus = "ok" | "invalid" | "already" | "teacher" | "parent" | "blocked";
export const staffInviteUse = z.object({
  code: z.string().regex(/^[A-Za-z0-9_-]{22}$/),
});

/** t1218: yordamchi kartasi "Umumiy" bo'limi: tanlangan oyda nima qilgani (davomat belgilari va tekshirilgan ishlar) */
export interface StaffActivity {
  month: string;
  /** Davomat olingan darslar (guruh + kun) */
  lessons: number;
  /** Belgilangan o'quvchi-kun yozuvlari */
  marks: number;
  /** Tekshirilgan yechimlar (haftalik test savollari) */
  reviewed: number;
  /** Davomat olgan guruhlari, darslari ko'p tartibda */
  groups: { id: string; name: string; lessons: number }[];
}

export interface StaffCard {
  staff: StaffRow;
  /** Belgilangan oylik (so'm); null: belgilanmagan */
  salaryUzs: number | null;
  /** Yordamchi bo'lgan birinchi oy (YYYY-MM): oylik tarixi shundan boshlanadi */
  since: string;
  activity: StaffActivity;
}
