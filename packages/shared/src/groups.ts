import { z } from "zod";
import {
  ATTENDANCE_STATUSES,
  CAME_STATUSES,
  HOMEWORK_STATUSES,
  type AttendanceStatus,
  type HomeworkStatus,
} from "./groups-consts";
import type { GroupBilling } from "./group-billing";

export * from "./groups-consts";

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
  /** t1218: to'lov turi (guruh bo'yicha qarz va muddat shunga qarab hisoblanadi) */
  billing: GroupBilling;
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
  /** Botga kirgan (Telegram ulangan) */
  linked: boolean;
  /** Ulangan (tasdiqlangan) ota-onalar soni */
  parents: number;
  /** Tasdiq kutayotgan ota-ona so'rovlari */
  parentsPending: number;
}

export interface AdminGroupDetail extends AdminGroupRow {
  students: GroupStudent[];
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

/**
 * Oylik jadvaldan ommaviy saqlash: har o'zgarish bitta katak (o'quvchi + sana). `status: null` belgini
 * olib tashlaydi. Hammasi bitta tranzaksiyada yoziladi; bir katak ikki marta kelishi mumkin emas
 */
export const attendanceBatchBody = z.object({
  changes: z
    .array(
      z.object({
        userId: z.string().min(1),
        date: isoDate,
        status: z.enum(ATTENDANCE_STATUSES).nullable(),
      }),
    )
    .min(1)
    .max(400)
    .refine((c) => new Set(c.map((x) => `${x.userId}|${x.date}`)).size === c.length, {
      message: "Bir katak ikki marta kelgan",
    }),
});
export type AttendanceBatchBody = z.infer<typeof attendanceBatchBody>;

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
    /** 48-band: boshqa (avvalgi) guruhda qo'yilgan belgi: sana → o'sha guruh nomi. Davomat o'quvchiga ergashadi */
    elsewhere?: Record<string, string>;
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
