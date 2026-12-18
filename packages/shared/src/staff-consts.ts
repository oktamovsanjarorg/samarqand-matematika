/**
 * Xodim huquqlari. Zod'siz alohida modul (T-365, T-172 dagi kabi): birinchi ekran faqat shularni ishlatadi va
 * zod kutubxonasi asosiy faylga tushmaydi.
 */
/**
 * Yordamchi huquqlari (T-198): ustoz har biriga bo'limlarni tanlab beradi.
 * Bosh sahifa, statistika va AI yordamchi hamma xodimda; tariflar, karta, tushum, jurnal,
 * e'lon va xodimlar faqat ustozda (BR-A05).
 */
export const STAFF_PERMISSIONS = [
  "CONTENT",
  "TESTS",
  "STUDENTS",
  "GROUPS",
  "PAYMENTS",
  "CHATS",
  "CASH",
] as const;
export type StaffPermission = (typeof STAFF_PERMISSIONS)[number];

export const STAFF_PERMISSION_LABELS: Record<StaffPermission, { title: string; hint: string }> = {
  CONTENT: { title: "Kontent", hint: "Kurslar, mavzular, darslar, savollar, axlat qutisi" },
  TESTS: { title: "Testlar", hint: "Haftalik va mock testlar, javoblarni tekshirish va ball" },
  STUDENTS: { title: "Oʻquvchilar", hint: "Qabul qilish, kirish rejimi, bloklash, ota-ona soʻrovlari" },
  GROUPS: { title: "Guruhlar", hint: "Offline guruhlar, davomat, offline test natijalari" },
  PAYMENTS: { title: "Toʻlov cheklari", hint: "Cheklarni koʻrish, tasdiqlash va rad etish" },
  CHATS: { title: "AI suhbatlar", hint: "Oʻquvchilarning AI yordamchi bilan suhbatlarini oʻqish" },
  CASH: { title: "Naqd toʻlov qabul qilish", hint: "Summalar, tarix va boshqalar toʻlovlari koʻrinmaydi" },
};

/**
 * t1218: to'lov qabul qila oladimi (to'liq "To'lovlar" yoki faqat naqd). CASH yolg'iz bo'lsa to'lov statistikasi
 * yashirin: tushum, cheklar, qarzdorlar ro'yxati, to'lov tarixi ko'rinmaydi (server 403 yoki bo'sh qaytaradi)
 */
export const canTakeCash = (perms: readonly StaffPermission[]) =>
  perms.includes("PAYMENTS") || perms.includes("CASH");
export const paymentsHidden = (perms: readonly StaffPermission[]) => !perms.includes("PAYMENTS");

/** Xodimning amaldagi huquqlari: ustozda hammasi, yordamchida berilgani, boshqalarda yo'q */
export function effectivePermissions(role: string, granted: readonly StaffPermission[]): StaffPermission[] {
  if (role === "TEACHER") return [...STAFF_PERMISSIONS];
  return role === "ASSISTANT" ? STAFF_PERMISSIONS.filter((p) => granted.includes(p)) : [];
}
