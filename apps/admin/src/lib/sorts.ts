import {
  time,
  type AdminOfflineTestRow,
  type AdminTutorChatRow,
  type PaymentStudentRow,
  type SortOption,
  type TrashRow,
} from "@samarqand/shared";

/** T-320: sahifalardagi ro'yxatlarni saralash variantlari (birinchisi standart) */

type TestRow = { title: string; opensAt: string; closesAt: string; questionCount: number; submitted: number };

/** Haftalik test va sinov imtihonlari */
export const TEST_SORTS: SortOption<TestRow>[] = [
  { id: "opens", label: "Ochilish sanasi", value: (t) => time(t.opensAt), dir: "desc" },
  { id: "title", label: "Nomi", value: (t) => t.title, dir: "asc" },
  { id: "submitted", label: "Topshirganlar soni", value: (t) => t.submitted, dir: "desc" },
  { id: "questions", label: "Savollar soni", value: (t) => t.questionCount, dir: "desc" },
];

export const OFFLINE_SORTS: SortOption<AdminOfflineTestRow>[] = [
  { id: "date", label: "Test sanasi", value: (t) => time(t.date), dir: "desc" },
  { id: "title", label: "Nomi", value: (t) => t.title, dir: "asc" },
  { id: "avg", label: "Oʻrtacha natija", value: (t) => t.avgPercent, dir: "desc" },
  { id: "count", label: "Qatnashchilar soni", value: (t) => t.count, dir: "desc" },
  { id: "unmatched", label: "Moslanmaganlar", value: (t) => t.count - t.matched || null, dir: "desc" },
  { id: "group", label: "Guruh nomi", value: (t) => t.groupName, dir: "asc" },
];

export const PAY_STUDENT_SORTS: SortOption<PaymentStudentRow>[] = [
  { id: "oldest", label: "Eng eski qarz", value: (s) => time(s.expiredAt), dir: "asc" },
  { id: "name", label: "Ism-familiya", value: (s) => s.name, dir: "asc" },
  { id: "debt", label: "Toʻlamaganlar birinchi", value: (s) => Boolean(s.paidUntil), dir: "asc" },
  {
    id: "promise",
    label: "Vaʼda sanasi",
    value: (s) => time(s.followUps.find((f) => f.kind === "PROMISE")?.promisedAt),
    dir: "asc",
  },
  { id: "paid", label: "Obuna tugashi", value: (s) => time(s.paidUntil), dir: "asc" },
  { id: "last", label: "Oxirgi toʻlov sanasi", value: (s) => time(s.lastPayment?.at), dir: "desc" },
  { id: "amount", label: "Oxirgi toʻlov summasi", value: (s) => s.lastPayment?.amountUzs, dir: "desc" },
  { id: "group", label: "Guruh nomi", value: (s) => s.groupName, dir: "asc" },
];

export const TRASH_SORTS: SortOption<TrashRow>[] = [
  { id: "deleted", label: "Oʻchirilgan sana", value: (r) => time(r.deletedAt), dir: "desc" },
  { id: "expires", label: "Tez oʻchib ketadiganlar", value: (r) => time(r.expiresAt), dir: "asc" },
  { id: "title", label: "Nomi", value: (r) => r.title, dir: "asc" },
  { id: "entity", label: "Turi", value: (r) => r.entity, dir: "asc" },
];

export const CHAT_SORTS: SortOption<AdminTutorChatRow>[] = [
  { id: "last", label: "Oxirgi xabar", value: (c) => time(c.lastAt), dir: "desc" },
  { id: "asked", label: "Savollar soni", value: (c) => c.asked, dir: "desc" },
  { id: "name", label: "Oʻquvchi ismi", value: (c) => c.student.name, dir: "asc" },
];
