/**
 * T-365, T-366: yuklanish ekrani (logotip chizilishi) index.html ichida turadi: packages/ui-tokens/splash.html.
 * Ilova uni qayta yaratmaydi, faqat ushlab turadi va yopadi: chizilish bir marta, uzilmasdan ketadi.
 */
let waiting = 0;

/** Hech kim kutmayotgan bo'lsa yopiladi */
export function syncSplash(): void {
  document.getElementById("splash")?.classList.toggle("done", waiting === 0);
}

/** Yuklanish tugaguncha ushlab turadi; qaytgan funksiya qo'yib yuboradi */
export function holdSplash(): () => void {
  waiting += 1;
  syncSplash();
  return () => {
    waiting -= 1;
    syncSplash();
  };
}

/** Panelga Telegram orqali kirgan xodimning Telegram ID'si: shu telefonda Mini App darhol panelga o'tadi (T-366) */
export const STAFF_TG_KEY = "samarqand-staff-tg";

/** initData'dagi Telegram ID. Imzosini server tekshiradi, bu yerda faqat qurilmadagi belgi uchun */
export function initDataUserId(initData: string): string | null {
  try {
    const user = JSON.parse(new URLSearchParams(initData).get("user") ?? "null") as { id?: unknown } | null;
    return typeof user?.id === "number" ? String(user.id) : null;
  } catch {
    return null;
  }
}
