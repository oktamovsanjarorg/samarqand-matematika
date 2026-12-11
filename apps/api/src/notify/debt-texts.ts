import { esc } from "./notify.service";

/** Ustoz "Eslatish"ni bosdi (T-361, BR-B10): hozir faol obunasi yo'q o'quvchiga va ota-onasiga */
export const debtStudentText =
  "⏰ Darslar uchun toʻlov hali qilinmagan. Toʻlov: ustozga naqd bering yoki ilovada Profil → Obuna va toʻlovlar.\nToʻlagan boʻlsangiz, ustozga yozing.";
export const debtParentText = (child: string) =>
  `⏰ <b>${esc(child)}</b> uchun toʻlov hali qilinmagan. Ustozga naqd berishingiz yoki chekni kabinetdan yuborishingiz mumkin.\nToʻlagan boʻlsangiz, ustozga yozing.`;
