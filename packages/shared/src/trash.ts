import type { StaffPermission } from "./staff";

/** Axlat qutisi (T-099, T-260, FR-U05): o'chirilgan yozuv shuncha kun tiklanadi */
export const TRASH_DAYS = 30;

export const TRASH_ENTITIES = [
  "Course",
  "Topic",
  "Lesson",
  "Question",
  "OfflineTest",
  "ParentLink",
  "Group",
  "Student",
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
};

/** T-261: guruhni faqat ustoz o'chiradi, shuning uchun faqat ustoz tiklaydi */
export const TRASH_TEACHER_ONLY: readonly TrashEntity[] = ["Group", "Student"];

/** Axlat qutisini ochishga yetadigan huquqlar (bittasi bo'lsa ham) */
export const TRASH_ANY_PERMS: readonly StaffPermission[] = [...new Set(Object.values(TRASH_PERMS))];

export interface TrashRow {
  id: string;
  entity: TrashEntity;
  title: string;
  /** Qayerda edi: kurs, "Kurs · Mavzu" yoki guruh; ota o'chirilgan yoki yo'q bo'lsa null */
  place: string | null;
  deletedAt: string;
  deletedBy: string | null;
  /** Shu vaqtdan keyin butunlay o'chadi */
  expiresAt: string;
}
