/**
 * To'lov konstantalari. Zod'siz alohida modul (T-365, T-172 dagi kabi): birinchi ekran faqat shularni ishlatadi va
 * zod kutubxonasi asosiy faylga tushmaydi.
 */
/** Chek rasmi: faqat shu turlar, 5 MB gacha (BR-B02) */
export const RECEIPT_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

export const PAYMENT_STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** CARD: kartaga o'tkazib chek yuborilgan (BR-B01), CASH: ustoz naqd olib qayd etgan (BR-B09) */
export const PAYMENT_METHODS = ["CARD", "CASH"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** 150000 → "150 000" */
export const formatSum = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
