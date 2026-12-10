/**
 * T-158: ustoz yoki yordamchi Mini App'ni ochsa, to'g'ridan-to'g'ri admin panel ochiladi.
 * initData hash'da beriladi (serverga va loglarga tushmaydi), panel uni admin tokenga almashtiradi.
 * T-168: xodim har doim admin panelga o'tadi; boshqa rol ko'rinishini o'sha yerdan ochadi (T-351, view.ts).
 */
export const adminLoginUrl = (initData: string, base = import.meta.env.VITE_ADMIN_URL ?? "/admin") =>
  `${base.replace(/\/$/, "")}/login#tg=${encodeURIComponent(initData)}`;

/** T-351: ko'rinishdan qaytish: panel sessiyasi shu brauzerda saqlangan */
export const adminHomeUrl = (base = import.meta.env.VITE_ADMIN_URL ?? "/admin") =>
  `${base.replace(/\/$/, "")}/`;
