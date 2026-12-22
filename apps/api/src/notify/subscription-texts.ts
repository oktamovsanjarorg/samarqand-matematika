import { esc } from "./notify.service";

const RENEW = "Uzaytirish: ustozga naqd bering yoki ilovada Profil → Obuna va toʻlovlar.";
const PARENT_PAY = "Ustozga naqd berishingiz yoki chekni kabinetdan yuborishingiz mumkin.";

/** Tugayotgan obuna: necha kun qoldi, qaysi kungacha to'langan, keyingi oy narxi (guruhda narx bo'lsa) */
export interface Ending {
  days: number;
  /** "20-dekabr" */
  until: string;
  /** "450 000" */
  price: string | null;
  /** Kalendar oyli guruhda birinchi to'lov to'liq oy emas: "28-yanvar" (BR-B13) */
  partUntil?: string | null;
}

const endingHead = (days: number) =>
  `<b>Toʻlov ${days <= 0 ? "bugun" : days === 1 ? "ertaga" : `${days} kundan keyin`} tugaydi</b>`;
const nextPrice = ({ price, partUntil }: Ending) =>
  price ? `\n${partUntil ? `Keyingi toʻlov (${partUntil}gacha)` : "Keyingi oy"}: ${price} soʻm` : "";
const overdueHead = (days: number) => `<b>Toʻlov muddati ${days} kun oldin tugagan</b>`;

/** Obuna tugashiga oz qoldi (T-090, R-12): o'quvchiga va ota-onaga */
export const subscriptionEndingText = (e: Ending) =>
  `${endingHead(e.days)}\n${e.until}gacha toʻlangan.${nextPrice(e)}`;
export const subscriptionEndingParentText = (child: string, e: Ending) =>
  `${endingHead(e.days)}\n<b>${esc(child)}</b>, ${e.until}gacha toʻlangan.${nextPrice(e)}`;
export const subscriptionEndedText = `<b>Toʻlov muddati tugadi</b>\nPullik darslar va testlar yopildi.\n${RENEW}`;
/** Obuna tugadi (T-230): ota-onaga ham */
export const subscriptionEndedParentText = (child: string) =>
  `<b>Toʻlov muddati tugadi</b>\n<b>${esc(child)}</b>: pullik darslar va testlar yopildi.\n${PARENT_PAY}`;
/** Tugaganiga OVERDUE kun bo'ldi, hali to'lanmagan (T-230): o'quvchiga va ota-onaga */
export const subscriptionOverdueText = (days: number) =>
  `${overdueHead(days)}\nDarslar va testlar yopiq.\n${RENEW}`;
export const subscriptionOverdueParentText = (child: string, days: number) =>
  `${overdueHead(days)}\n<b>${esc(child)}</b>: pullik darslar va testlar yopiq.\n${PARENT_PAY}`;
