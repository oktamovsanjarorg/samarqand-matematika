import { z } from "zod";
import { isoDate } from "./groups";

/**
 * t1218: guruh to'lov turi. Qarz, eslatma, prognoz va qarzdorlar ro'yxati obuna tugash sanasidan hisoblanadi;
 * tur to'lov tasdiqlanganda yangi obuna qachongacha bo'lishini belgilaydi.
 * ROLLING: har o'quvchining o'z davri (to'lagan sanadan +tarif kuni, hozirgi xatti-harakat);
 * CALENDAR: hamma har oyning N-sanasigacha; TERM: hamma bitta umumiy sanagacha
 */
export const GROUP_BILLING_MODES = ["ROLLING", "CALENDAR", "TERM"] as const;
export type GroupBillingMode = (typeof GROUP_BILLING_MODES)[number];

export const GROUP_BILLING_LABELS = {
  ROLLING: "Har oʻquvchining oʻz davri",
  CALENDAR: "Kalendar oy",
  TERM: "Hammasi bir sanagacha",
} as const satisfies Record<GroupBillingMode, string>;

export const GROUP_BILLING_HINTS = {
  ROLLING: "Toʻlagan sanadan +1 oy: «14.01.2027 gacha». Har oʻquvchi oʻz sanasida qarzdor boʻladi.",
  CALENDAR: "Hamma har oyning bir xil sanasigacha toʻlaydi. Muddat shu sanaga tushadi.",
  TERM: "Hamma bitta umumiy sanagacha. Toʻlov shu sanagacha ochadi; sana oʻtgach yangisini qoʻying.",
} as const satisfies Record<GroupBillingMode, string>;

/** Guruh to'lov turini o'zgartirish: faqat ustoz (BR-B05) */
export const groupBillingBody = z
  .object({
    mode: z.enum(GROUP_BILLING_MODES),
    billingDay: z.int().min(1, "Sana 1 dan 28 gacha").max(28, "Sana 1 dan 28 gacha").nullable(),
    termEndsAt: isoDate.nullable(),
  })
  .refine((v) => v.mode !== "CALENDAR" || v.billingDay !== null, {
    message: "Oyning qaysi sanasigacha ekanini kiriting",
    path: ["billingDay"],
  })
  .refine((v) => v.mode !== "TERM" || v.termEndsAt !== null, {
    message: "Tugash sanasini kiriting",
    path: ["termEndsAt"],
  });
export type GroupBillingInput = z.infer<typeof groupBillingBody>;

/** Guruhning to'lov sozlamasi (ro'yxat va kartada) */
export interface GroupBilling {
  mode: GroupBillingMode;
  billingDay: number | null;
  termEndsAt: string | null;
}

/** O'quvchi obunasi tugash sanasini qo'lda o'zgartirish (faqat ROLLING guruh): sabab majburiy, auditga yoziladi */
export const paidUntilBody = z.object({
  date: isoDate,
  reason: z.string().trim().min(3, "Sababni yozing").max(300),
});
export type PaidUntilInput = z.infer<typeof paidUntilBody>;
