import type { Me } from "@samarqand/shared";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { useAuth } from "../store/auth";
import { getInitData } from "./telegram";
import { viewToken } from "./view";

/**
 * T-191: oxirgi ma'lum holat (ona tili loyihasidagidek stale-while-revalidate). Ilova ochilganda oxirgi
 * ko'rilgan ma'lumot darhol chiziladi, yangisi fonda keladi: sekin internetda bo'sh "yuklanmoqda" ekrani yo'q.
 *
 * Qoidalar:
 * - Kesh faqat ko'rsatish uchun: ruxsat, ball va muddat qarorlari baribir serverdan (so'rov fonda ketadi).
 * - Telegram foydalanuvchisi bo'yicha alohida: bir telefonda ikki akkaunt bir-birining ma'lumotini ko'rmaydi.
 * - Versiya ma'lumot shakliga bog'langan (t1218: shared tiplari va src/lib hash'i, vite.config.ts): shakl
 *   o'zgargan deploy'dan keyin eski ma'lumot o'qilmaydi (ona tili loyihasida eski shakl oq ekran bergan),
 *   qolgan deploy'lar esa keshni o'chirmaydi.
 * - Faqat ro'yxatdagi kalitlar: test savollari, urinishlar, to'lov va AI suhbatlari keshlanmaydi.
 * - t1218: kirgan foydalanuvchi (rol) ham saqlanadi: ota-ona keshdan ochilganda kirish tugashini kutmay o'z
 *   sahifasini ko'radi (aks holda bir zum o'quvchi sahifasi chizilib, keraksiz so'rovlar va qayta kirish ketardi).
 *   Rol versiyaga bog'lanmaydi (shakli oddiy): deploy'dan keyin ham o'quvchi so'rovlari kirishni kutmay ketadi.
 *   Token saqlanmaydi: so'rovlar initData bilan ketadi (lib/api.ts).
 */
const CACHED = new Set([
  "profile",
  "stats",
  "progress",
  "recommendations",
  "weekly",
  "mocks",
  "ranking",
  "school",
  "courses",
  "offline-results",
  // t1218: "Bugun" tepadagi bloki shu ro'yxatni kutadi: keshda bo'lmasa har ochilishda skelet turardi
  "quick-tests",
  "children",
  "child",
  "child-progress",
]);
const PREFIX = "skd-q:";
const MAX_AGE_MS = 7 * 24 * 3600_000;
const MAX_BYTES = 400_000;
const SAVE_DELAY_MS = 1000;

interface Saved {
  build: string;
  savedAt: number;
  user?: Me | null;
  entries: { key: QueryKey; data: unknown; updatedAt: number }[];
}

const build = import.meta.env.VITE_CACHE_VERSION;

/** initData'dagi Telegram ID (imzosi server tekshiradi, bu yerda faqat kesh nomi uchun) */
function storageKey(): string | null {
  // T-351: xodim ko'rinishlari keshlanmaydi: rollar ma'lumoti aralashmasin
  if (viewToken()) return null;
  try {
    const user = new URLSearchParams(getInitData() ?? "").get("user");
    const id = user ? (JSON.parse(user) as { id?: unknown }).id : undefined;
    return typeof id === "number" ? `${PREFIX}${id}` : null;
  } catch {
    return null;
  }
}

/** Saqlangan holat: so'rovlar faqat shu versiyaniki, foydalanuvchi (rol) esa versiyadan qat'i nazar */
function read(key: string): { user: Me | null; entries: Saved["entries"] } {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null") as Saved | null;
    if (!saved || Date.now() - saved.savedAt > MAX_AGE_MS) return { user: null, entries: [] };
    const user = typeof saved.user?.role === "string" ? saved.user : null;
    return { user, entries: saved.build === build ? saved.entries : [] };
  } catch {
    return { user: null, entries: [] };
  }
}

function write(qc: QueryClient, key: string): void {
  const entries = qc
    .getQueryCache()
    .getAll()
    .filter((q) => q.state.status === "success" && CACHED.has(String(q.queryKey[0])))
    .map((q) => ({ key: q.queryKey, data: q.state.data, updatedAt: q.state.dataUpdatedAt }));
  const user = useAuth.getState().user;
  const text = JSON.stringify({ build, savedAt: Date.now(), user, entries } satisfies Saved);
  try {
    // Boshqa akkauntlar va eski versiyalar joy egallamasin
    for (const k of Object.keys(localStorage))
      if (k.startsWith(PREFIX) && k !== key) localStorage.removeItem(k);
    if (text.length <= MAX_BYTES) localStorage.setItem(key, text);
    else localStorage.removeItem(key);
  } catch {
    // Xotira to'la yoki yopiq: kesh ixtiyoriy
  }
}

/** Keshdagi ma'lumotni QueryClient'ga yozadi va keyingi o'zgarishlarni saqlab boradi */
export function persistQueries(qc: QueryClient): void {
  const key = storageKey();
  if (!key) return;
  const saved = read(key);
  if (saved.user && !useAuth.getState().user) useAuth.setState({ user: saved.user });
  for (const e of saved.entries) qc.setQueryData(e.key, e.data, { updatedAt: e.updatedAt });
  let timer: ReturnType<typeof setTimeout> | undefined;
  qc.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || !CACHED.has(String(event.query.queryKey[0]))) return;
    clearTimeout(timer);
    timer = setTimeout(() => write(qc, key), SAVE_DELAY_MS);
  });
}
