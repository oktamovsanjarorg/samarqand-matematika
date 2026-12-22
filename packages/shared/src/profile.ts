import type { AttendanceStatus, HomeworkStatus } from "./groups";
import { z } from "zod";
import type { StudentArchive } from "./archive";
import type { PhoneMatch } from "./phone-match";
import { telegramProfileSchema } from "./telegram-profile";
import type { StudentDiscount } from "./discount";

import { STUDENT_ACCESS, type StudentAccess } from "./student-consts";

export * from "./student-consts";

/** Ism-familiya: kamida ikki so'z, faqat harflar, apostrof va chiziqcha (BR-S01) */
export const fullName = z
  .string()
  .trim()
  .transform((s) => s.replace(/\s+/g, " "))
  .pipe(
    z
      .string()
      .min(3, "Ism va familiyani yozing")
      .max(80)
      .regex(
        /^[\p{L}ʻʼ'`-]+( [\p{L}ʻʼ'`-]+)+$/u,
        "Ism va familiyani harflar bilan, boʻsh joy bilan ajratib yozing",
      ),
  );

export const fullNameBody = z.object({ fullName });
export type FullNameBody = z.infer<typeof fullNameBody>;

/** Bot: foydalanuvchi "raqamni ulashish" tugmasini bosdi (request_contact) */
export const userPhoneBody = z.object({
  from: telegramProfileSchema,
  contact: z.object({ phone_number: z.string().min(5).max(20), user_id: z.number().int().optional() }),
});
export type UserPhoneBody = z.infer<typeof userPhoneBody>;

export const adminStudentPatch = z
  .object({ fullName: fullName.nullable(), accessMode: z.enum(STUDENT_ACCESS) })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Oʻzgartirish yoʻq");
export type AdminStudentPatch = z.infer<typeof adminStudentPatch>;

/** T-280: o'quvchi va ota-ona telefonlarini ustoz tahrirlaydi. Bo'sh qator: raqam o'chiriladi */
export const studentPhonesBody = z.object({
  phone: z.string().trim().max(30).nullable(),
  parentPhones: z.array(z.string().trim().max(30)).max(2),
});
export type StudentPhonesInput = z.infer<typeof studentPhonesBody>;

/** O'quvchining o'z profili: onboarding va kirish holati */
export interface MyProfile {
  fullName: string | null;
  hasPhone: boolean;
  /** Ism yoki telefon yo'q, yoki raqam ro'yxatdagi yozuvga mos (T-225): ilova avval onboarding'ni ko'rsatadi */
  needsOnboarding: boolean;
  /** Raqam ustoz ro'yxatidagi yozuvga mos keldi, javob kutilmoqda (T-224) */
  match: PhoneMatch | null;
  /** BR-A04 qadamlari: Asosiy ekranda nima yetishmayotgani ko'rsatiladi */
  access: { full: boolean; accepted: boolean; parentApproved: boolean; paid: boolean; mode: StudentAccess };
  /** t1218: o'quvchi = ustoz qabul qilgan + faol guruhda. Aks holda ilova faqat "guruhga qo'shilmagansiz" ekranini ko'rsatadi */
  member: boolean;
  /** R-02: o'quvchiga ko'rinadigan nashr qilingan test yoki dars bormi ("Mashq" tabi); boshqa rollarda false */
  hasPractice: boolean;
}

export interface AdminStudentRow {
  id: string;
  /** T-298: "Hammasi"da ota-onalar ham chiqadi; ularning kartasi yo'q */
  /** GUEST: botga kirgan, lekin qabul qilinmagan va guruhsiz (BR-S12), o'quvchi sanalmaydi */
  role: "STUDENT" | "PARENT" | "GUEST";
  /** T-298: ota-ona bo'lsa farzandlari ismi (rad etilmagan bog'lanishlar) */
  children: string[];
  telegramName: string;
  username: string | null;
  fullName: string | null;
  phone: string | null;
  accessMode: StudentAccess;
  /** T-398: shaxsiy chegirma guruh narxidan; yo'q bo'lsa null */
  discount: StudentDiscount | null;
  acceptedAt: string | null;
  /** Offline guruh nomi (T-054) */
  groupName: string | null;
  /** Faol obuna tugash vaqti; obuna yo'q yoki tugagan bo'lsa null (T-110) */
  paidUntil: string | null;
  /** R-08: obuna qachon tugagan (faol obuna yo'q, lekin oldin bo'lgan); aks holda null */
  expiredAt: string | null;
  /** Tasdiqlangan ota-onalar telefoni (T-123): ustoz qo'ng'iroq qilishi uchun */
  parentPhones: string[];
  /** Ustoz yozgan ota-ona raqamlari (T-224, T-280): shu raqamli odam botga kirsa ota-ona bo'lib ulanadi */
  notedParentPhones: string[];
  createdAt: string;
  lastSeenAt: string | null;
  groupId: string | null;
  /** Telegram'ga ulangan; false: ustoz qo'lda kiritgan, botga hali kirmagan (T-186) */
  linked: boolean;
  /** Bloklangan: ilovaga kira olmaydi (T-185) */
  blocked: boolean;
  blockedReason: string | null;
  /** Ustoz tasdig'ini kutayotgan ota-ona so'rovlari */
  parentsPending: number;
  /** Oxirgi 30 kun davomati: keldi (kechikkan ham), kelmadi, jami belgi */
  attendance30: { present: number; absent: number; total: number };
  /** T-406 (BR-S14): arxivda bo'lsa qachon, nega va qaysi guruhdan */
  archived: StudentArchive | null;
}

/** Qabul qilish: guruhga qo'shib yoki guruhsiz (T-185) */
export const studentAcceptBody = z.object({ groupId: z.string().min(1).nullable().optional() });
/** T-276: qabul faqat qabul; birlashtirishni ustoz alohida tanlaydi */
export type StudentAcceptResult = AdminStudentRow;

/** T-276 (BR-S10): yangi o'quvchiga ismi o'xshash, ustoz qo'lda kiritgan (Telegram'siz) yozuv */
export interface MergeCandidateRow {
  id: string;
  fullName: string;
  group: string | null;
  phone: string | null;
  /** T-277: o'quvchi ilovada o'zi "men shuman" deb tanlagan yozuv */
  claimed?: boolean;
}
/** Ustoz panelda "Shu o'quvchi" ni bosdi: qo'lda kiritilgan yozuv shu o'quvchiga birlashadi */
export const studentMergeAdminBody = z.object({ manualId: z.string().min(1).max(40) });
export interface StudentMergeDone {
  /** Ustoz yozgan ism va guruh (birlashgandan keyin o'quvchida shu qoladi) */
  name: string;
  group: string | null;
}
export const studentBlockBody = z.object({
  blocked: z.boolean(),
  reason: z.string().trim().max(300).nullable().optional(),
});

/** Bitta darsdagi belgi (BR-G02): uy vazifasi va ustoz izohi botdagi xabar bilan bir xil (BR-G03) */
export interface MyAttendance {
  date: string;
  status: AttendanceStatus;
  homework: HomeworkStatus | null;
  note: string | null;
  /** Belgi qo'yilgan guruh: faqat ustoz kartasida keladi (kartadan davomatni tuzatish uchun) */
  groupId?: string;
}

/** Guruh jadvalidan keyingi dars: Toshkent sanasi (YYYY-MM-DD) va vaqti (HH:MM, yozilmagan bo'lsa null) */
export interface NextLesson {
  date: string;
  time: string | null;
}

/** Profil: offline maktab ma'lumoti (T-065). O'quvchi, tasdiqlangan ota-ona va ustoz kartasi ko'radi */
export interface MySchool {
  group: { name: string; schedule: string | null } | null;
  /** Ota-ona ulanishlari: tasdiqlangan va ustoz ko'rib chiqishini kutayotgan */
  parents: { approved: number; pending: number };
  /** Oxirgi 30 kun davomati, yangisi birinchi */
  attendance: MyAttendance[];
  /** Guruhsiz, faol bo'lmagan guruhda yoki jadval tushunilmasa null */
  nextLesson: NextLesson | null;
}

/** T-196: "yangi o'quvchi" xabaridagi guruh tugmasi. callback_data Telegram'da ≤64 bayt (cuid 25 belgi) */
export const newStudentPick = (studentId: string, groupId: string | null) =>
  `ng:${studentId}:${groupId ?? "-"}`;

export function parseNewStudentPick(data: string): { studentId: string; groupId: string | null } | null {
  const [tag, studentId, group, extra] = data.split(":");
  const id = /^[a-z0-9]{1,30}$/;
  if (tag !== "ng" || extra !== undefined || !studentId || !id.test(studentId) || !group) return null;
  if (group === "-") return { studentId, groupId: null };
  return id.test(group) ? { studentId, groupId: group } : null;
}

/** Bot: xodim guruh tugmasini bosdi (groupId null: guruhsiz) */
export const studentPickBody = z.object({
  from: telegramProfileSchema,
  studentId: z.string().min(1).max(40),
  groupId: z.string().min(1).max(40).nullable(),
});
export type StudentPickBody = z.infer<typeof studentPickBody>;
/** merged (T-251): guruhda ismi o'xshash qo'lda kiritilgan yozuv bor edi, o'quvchi unga birlashtirildi */
export type StudentPickResult =
  | { status: "done" | "already" | "merged"; name: string; group: string | null }
  | { status: "forbidden" | "missing" };

/** T-197: xodimning /yangi buyrug'i: qabul kutayotganlar unga tugmalar bilan qayta yuboriladi */
export const pendingStudentsBody = z.object({ from: telegramProfileSchema });

/** T-298: bot /start: foydalanuvchi bazaga yoziladi, Mini App'ni ochmagan bo'lsa ham ro'yxatda ko'rinadi */
export const userSeenBody = z.object({ from: telegramProfileSchema });
export type PendingStudentsResult = { status: "ok"; sent: number; total: number } | { status: "forbidden" };

/** T-221: "yangi o'quvchi" xabaridagi "Birlashtirish" tugmasi: Telegram'li o'quvchi + qo'lda kiritilgan yozuv */
export const newStudentMerge = (studentId: string, manualId: string) => `nm:${studentId}:${manualId}`;

export function parseNewStudentMerge(data: string): { studentId: string; manualId: string } | null {
  const [tag, studentId, manualId, extra] = data.split(":");
  const id = /^[a-z0-9]{1,30}$/;
  if (tag !== "nm" || extra !== undefined || !studentId || !manualId) return null;
  return id.test(studentId) && id.test(manualId) ? { studentId, manualId } : null;
}

/** Bot: xodim "Birlashtirish" tugmasini bosdi (BR-S10) */
export const studentMergeBody = z.object({
  from: telegramProfileSchema,
  studentId: z.string().min(1).max(40),
  manualId: z.string().min(1).max(40),
});
export type StudentMergeBody = z.infer<typeof studentMergeBody>;
export type StudentMergeResult =
  { status: "done"; name: string; group: string | null } | { status: "forbidden" | "missing" };
