import type { StaffPermission } from "./staff";

export const TRASH_ENTITIES = [
  "Course",
  "Topic",
  "Lesson",
  "Question",
  "OfflineTest",
  "ParentLink",
  "Group",
  "Student",
  "QuickTest",
  "QuickPage",
  "WeeklyTest",
  "MockTest",
  "SolutionPhoto",
  "DraftPhoto",
  "Attendance",
  "Payment",
  "Subscription",
  "Salary",
  "BroadcastPlan",
] as const;
export type TrashEntity = (typeof TRASH_ENTITIES)[number];

export const TRASH_LABELS: Record<TrashEntity, string> = {
  Course: "Kurs",
  Topic: "Mavzu",
  Lesson: "Dars",
  Question: "Savol",
  OfflineTest: "Offline test",
  ParentLink: "Ota-ona ulanishi",
  Group: "Guruh",
  Student: "Oʻquvchi",
  QuickTest: "Tez test",
  QuickPage: "Tez test sahifasi",
  WeeklyTest: "Haftalik test",
  MockTest: "Mock imtihon",
  SolutionPhoto: "Yechim rasmi",
  DraftPhoto: "Qoralama rasmi",
  Attendance: "Davomat belgisi",
  Payment: "Toʻlov cheki",
  Subscription: "Bekor qilingan toʻlov",
  Salary: "Ish haqi",
  BroadcastPlan: "Rejalashtirilgan eʼlon",
};

/** T-260: yozuvni o'chira oladigan yordamchi uni ko'radi va tiklaydi (ustozda hammasi) */
export const TRASH_PERMS: Record<TrashEntity, StaffPermission> = {
  Course: "CONTENT",
  Topic: "CONTENT",
  Lesson: "CONTENT",
  Question: "CONTENT",
  OfflineTest: "GROUPS",
  ParentLink: "STUDENTS",
  Group: "GROUPS",
  Student: "STUDENTS",
  QuickTest: "TESTS",
  QuickPage: "TESTS",
  WeeklyTest: "TESTS",
  MockTest: "TESTS",
  SolutionPhoto: "TESTS",
  DraftPhoto: "TESTS",
  Attendance: "GROUPS",
  Payment: "PAYMENTS",
  Subscription: "PAYMENTS",
  Salary: "PAYMENTS",
  BroadcastPlan: "STUDENTS",
};

/** T-261: faqat ustoz o'chiradigan narsani faqat ustoz tiklaydi */
export const TRASH_TEACHER_ONLY: readonly TrashEntity[] = [
  "Group",
  "Student",
  "Payment",
  "Subscription",
  "Salary",
  "BroadcastPlan",
];

/** Axlat qutisini ochishga yetadigan huquqlar (bittasi bo'lsa ham) */
export const TRASH_ANY_PERMS: readonly StaffPermission[] = [
  ...new Set(TRASH_ENTITIES.filter((e) => !TRASH_TEACHER_ONLY.includes(e)).map((e) => TRASH_PERMS[e])),
];

export interface TrashRow {
  id: string;
  entity: TrashEntity;
  title: string;
  /** Qayerda edi: kurs, "Kurs · Mavzu" yoki guruh; ota o'chirilgan yoki yo'q bo'lsa null */
  place: string | null;
  deletedAt: string;
  deletedBy: string | null;
}
