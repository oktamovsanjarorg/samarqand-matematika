import type { ViewRole } from "@samarqand/shared";

/**
 * T-351 (BR-A07): xodim ilovani o'quvchi yoki ota-ona ko'rinishida ochadi. Admin panel ko'rinish tokenini
 * hash'da beradi (#view=<token>: serverga va loglarga tushmaydi); u shu oyna yopilguncha sessionStorage'da turadi.
 */
const KEY = "staff-view";

function store(token: string | null) {
  try {
    if (token) sessionStorage.setItem(KEY, token);
    else sessionStorage.removeItem(KEY);
  } catch {
    // Xotira yopiq: ko'rinish faqat shu sahifada yashaydi
  }
}

function stored(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** Ochilishda: hash'dagi yangi token; Telegram qaytadan ochgan bo'lsa (tgWebAppData) eski ko'rinish tugaydi */
function initial(): string | null {
  const hash = new URLSearchParams(window.location.hash.slice(1));
  const token = hash.get("view");
  if (token) {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    store(token);
    return token;
  }
  if (hash.has("tgWebAppData")) store(null);
  return stored();
}

let current = initial();

export const viewToken = () => current;

export function endView() {
  current = null;
  store(null);
}

/** Yangi ko'rinishda ilova boshidan ochiladi: oldingi rolning ma'lumoti xotirada qolmaydi */
export function startView(token: string) {
  store(token);
  window.location.assign("/");
}

/** Tokendagi ko'rinish (imzosini server tekshiradi): sahifa yangilanganda shu ko'rinish qayta so'raladi */
export function viewOf(token: string): ViewRole | null {
  try {
    const part = (token.split(".")[1] ?? "").replace(/-/g, "+").replace(/_/g, "/");
    const { view } = JSON.parse(atob(part)) as { view?: unknown };
    return view === "STUDENT" || view === "PARENT" ? view : null;
  } catch {
    return null;
  }
}
