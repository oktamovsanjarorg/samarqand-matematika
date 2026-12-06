import { z } from "zod";

/** Offline guruh (T-054): o'quvchi bitta guruhda bo'ladi */
export const groupInput = z.object({
  name: z.string().trim().min(2, "Nom kamida 2 belgi").max(80),
  /** Masalan: "Du/Chor/Ju 14:00" */
  schedule: z.string().trim().max(120).nullable().optional(),
});
export type GroupInput = z.infer<typeof groupInput>;

export const groupPatch = groupInput
  .partial()
  .extend({ isActive: z.boolean().optional() })
  .refine((v) => Object.keys(v).length > 0, "Oʻzgartirish yoʻq");
export type GroupPatch = z.infer<typeof groupPatch>;

/** T-291: guruh oylik narxi, faqat ustoz (BR-B05); null: tarif narxi ishlatiladi */
export const groupPriceBody = z.object({
  priceUzs: z.int().min(1000, "Narx kamida 1 000 soʻm").max(100_000_000).nullable(),
});

export const groupMembersBody = z.object({ userIds: z.array(z.string().min(1)).min(1).max(100) });

export interface AdminGroupRow {
  id: string;
  name: string;
  schedule: string | null;
  /** T-291: guruh oylik narxi; null bo'lsa tarif narxi */
  priceUzs: number | null;
  isActive: boolean;
  studentCount: number;
  /** Bugun (Toshkent) davomat to'liq belgilangan: hamma a'zoga belgi qo'yilgan (T-217, T-253) */
  markedToday: boolean;
  /** T-253: bugun belgilangan a'zolar soni (qisman belgilanganini ko'rsatish uchun) */
  markedTodayCount: number;
}

export interface GroupStudent {
  id: string;
  name: string;
  phone: string | null;
}

export interface AdminGroupDetail extends AdminGroupRow {
  students: GroupStudent[];
}

/** Ustoz ro'yxati tartibida (T-223): keldi, kelmadi, kechikdi. "Sababli" yo'q: sababi izohga yoziladi */
export const ATTENDANCE_STATUSES = ["PRESENT", "ABSENT", "LATE"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const ATTENDANCE_LABELS = {
  PRESENT: "Keldi",
  ABSENT: "Kelmadi",
  LATE: "Kechikdi",
} as const satisfies Record<AttendanceStatus, string>;

/** Uy vazifasi (T-219, BR-G02): faqat kelgan (keldi, kechikdi) o'quvchiga */
export const HOMEWORK_STATUSES = ["DONE", "NOT_DONE", "PARTIAL"] as const;
export type HomeworkStatus = (typeof HOMEWORK_STATUSES)[number];

export const HOMEWORK_LABELS = {
  DONE: "Bajarilgan",
  NOT_DONE: "Bajarilmagan",
  PARTIAL: "Chala bajarilgan",
} as const satisfies Record<HomeworkStatus, string>;

/** Uy vazifasi so'raladigan holatlar: o'quvchi darsda bo'lgan */
export const CAME_STATUSES: readonly AttendanceStatus[] = ["PRESENT", "LATE"];

/** BR-G03 (T-242): xabar faqat bugungi va kechagi belgiga boradi; eski kunlar jim saqlanadi */
export const NOTICE_DAYS_BACK = 1;

/** Shu sanadagi belgi o'quvchi va ota-onaga xabar qilinadimi. Sanalar "YYYY-MM-DD", today Toshkent bo'yicha */
export function attendanceNotifies(date: string, today: string): boolean {
  const days = (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86_400_000;
  return days <= NOTICE_DAYS_BACK;
}

/** Toshkent sanasi "YYYY-MM-DD" */
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Sana YYYY-MM-DD koʻrinishida");

/** Davomat (T-055): guruh va kun bo'yicha belgilash */
export const attendanceBody = z.object({
  date: isoDate,
  marks: z
    .array(
      z
        .object({
          userId: z.string().min(1),
          status: z.enum(ATTENDANCE_STATUSES),
          homework: z.enum(HOMEWORK_STATUSES).nullable().optional(),
          /**
           * T-253: varaq ochilganda ko'rilgan belgining updatedAt qiymati (belgi yo'q bo'lsa null). Berilsa va
           * oraliqda boshqa xodim o'zgartirgan bo'lsa 409 ATTENDANCE_CHANGED. Berilmasa tekshirilmaydi (AI agent)
           */
          since: z.string().datetime().nullable().optional(),
          note: z.string().trim().max(200).nullable().optional(),
        })
        .refine((m) => !m.homework || CAME_STATUSES.includes(m.status), {
          message: "Uy vazifasi faqat kelgan oʻquvchiga belgilanadi",
          path: ["homework"],
        }),
    )
    .min(1)
    .max(200),
});
export type AttendanceBody = z.infer<typeof attendanceBody>;

/** Oylik davomat (T-108): "YYYY-MM" */
export const attendanceMonthQuery = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Oy YYYY-MM koʻrinishida");

export interface AttendanceMonth {
  month: string;
  /** Kamida bitta belgi qo'yilgan kunlar, o'sish tartibida */
  dates: string[];
  rows: {
    userId: string;
    name: string;
    /** Guruhda hozir yo'q, lekin shu oyda belgisi bor */
    left: boolean;
    marks: Record<string, AttendanceStatus>;
    counts: Record<AttendanceStatus, number>;
  }[];
}

export interface AttendanceSheet {
  date: string;
  rows: {
    userId: string;
    name: string;
    /** T-245: guruhdan chiqib ketgan, lekin shu kunga belgisi bor */
    left: boolean;
    /** T-245: shu kundan keyin guruhga qo'shilgan ("Qolganlar keldi" uni belgilamaydi) */
    later: boolean;
    /** T-253: belgining oxirgi o'zgarishi (ISO), belgi yo'q bo'lsa null */
    updatedAt: string | null;
    status: AttendanceStatus | null;
    homework: HomeworkStatus | null;
    note: string | null;
  }[];
}
