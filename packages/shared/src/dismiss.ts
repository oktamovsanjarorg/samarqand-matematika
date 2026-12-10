/**
 * T-357: bosh sahifadagi ish va maslahatlarni yashirish mantig'i (saqlash joyi: admin `lib/dismiss`).
 * Kalit + son bilan yashiriladi: son oshsa yoki 7 kun o'tsa qaytadi. Ish bajarilib son kamaysa, saqlangan
 * son ham kamayadi (`reconcileDismissed`), aks holda keyingi yangi ishlar ko'rinmay qolardi.
 */
export interface DismissEntry {
  count: number;
  /** Yashirilgan vaqt (ms) */
  at: number;
}
export type DismissMap = Record<string, DismissEntry>;

/** Hal bo'lmagan ish shuncha vaqtdan keyin yana chiqadi */
export const DISMISS_MS = 7 * 86_400_000;

const isEntry = (v: unknown): v is DismissEntry =>
  typeof v === "object" &&
  v !== null &&
  "count" in v &&
  "at" in v &&
  typeof v.count === "number" &&
  typeof v.at === "number";

/** Saqlangan JSON; buzuq yozuvlar tashlanadi */
export function parseDismissed(json: string | null): DismissMap {
  try {
    const raw: unknown = JSON.parse(json ?? "{}");
    if (!raw || typeof raw !== "object") return {};
    return Object.fromEntries(Object.entries(raw).filter((e): e is [string, DismissEntry] => isEntry(e[1])));
  } catch {
    return {};
  }
}

export function isDismissed(map: DismissMap, item: { key: string; count: number }, now: number): boolean {
  const e = map[item.key];
  return !!e && e.count >= item.count && now - e.at < DISMISS_MS;
}

/**
 * Hozirgi sonlarga moslaydi. `current`: shu ro'yxatning to'liq holati, unda yo'q kalit bajarilgan ish.
 * Faqat `prefix` li kalitlar; o'zgarish bo'lmasa o'sha obyektning o'zi qaytadi.
 */
export function reconcileDismissed(
  map: DismissMap,
  current: Record<string, number>,
  prefix: string,
): DismissMap {
  const next: DismissMap = {};
  let changed = false;
  for (const [k, e] of Object.entries(map)) {
    const count = k.startsWith(prefix) ? Math.min(e.count, current[k] ?? 0) : e.count;
    if (count !== e.count) changed = true;
    if (count > 0) next[k] = count === e.count ? e : { ...e, count };
  }
  return changed ? next : map;
}
