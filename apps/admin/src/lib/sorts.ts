import {
  time,
  type AdminTutorChatRow,
  type PaymentStudentRow,
  type SortOption,
  type TrashRow,
} from "@samarqand/shared";

/** T-320: sahifalardagi ro'yxatlarni saralash variantlari (birinchisi standart) */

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
