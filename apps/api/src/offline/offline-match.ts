import { phoneKey, type OfflineMatchBy } from "@samarqand/shared";

export interface Candidate {
  id: string;
  name: string;
  phone: string | null;
  inGroup: boolean;
}

type Row = { name: string; phone: string | null };
export type Matched<T> = T & { match: { userId: string; name: string; by: OfflineMatchBy } | null };

/** Ismni solishtirish uchun: kichik harf, apostrof turlari va ortiqcha bo'shliqsiz */
export const nameKey = (s: string) =>
  s
    .toLowerCase()
    .replace(/[ʻʼ'`’‘]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** Bir xil kalitli yagona nomzod; guruh a'zolari ustun turadi */
function unique(list: Candidate[]): Candidate | null {
  const group = list.filter((c) => c.inGroup);
  const pool = group.length ? group : list;
  return pool.length === 1 ? (pool[0] ?? null) : null;
}

/** Oldingi testlarda fayldagi ism qaysi o'quvchiga biriktirilgan */
export type PastMatch = { name: string; userId: string };

/** T-422: ism doim bitta o'quvchiga biriktirilgan bo'lsa o'sha; ikki xil o'quvchiga tushgan ism olinmaydi */
function remembered(past: PastMatch[]): Map<string, string> {
  const ids = new Map<string, Set<string>>();
  for (const p of past) {
    const key = nameKey(p.name);
    if (key) ids.set(key, (ids.get(key) ?? new Set()).add(p.userId));
  }
  return new Map([...ids].flatMap(([key, set]) => (set.size === 1 ? [[key, [...set][0] ?? ""]] : [])));
}

/**
 * Fayl qatorlarini o'quvchilarga moslaydi (BR-G04): avval telefon, keyin aniq ism, oxirida ustoz oldingi
 * testda shu ismga tanlagan o'quvchi (T-422). Bitta o'quvchi ikki qatorga biriktirilmaydi; noaniq bo'lsa
 * moslanmaydi (ustoz qo'lda tanlaydi).
 */
export function matchRows<T extends Row>(
  rows: T[],
  candidates: Candidate[],
  past: PastMatch[] = [],
): Matched<T>[] {
  const byPhone = new Map<string, Candidate[]>();
  const byName = new Map<string, Candidate[]>();
  for (const c of candidates) {
    const p = phoneKey(c.phone);
    if (p) byPhone.set(p, [...(byPhone.get(p) ?? []), c]);
    const n = nameKey(c.name);
    if (n) byName.set(n, [...(byName.get(n) ?? []), c]);
  }
  const used = new Set<string>();
  const exact = rows.map((row): Matched<T> => {
    const p = phoneKey(row.phone);
    const viaPhone = p ? unique(byPhone.get(p) ?? []) : null;
    const viaName = viaPhone ? null : unique(byName.get(nameKey(row.name)) ?? []);
    const hit = viaPhone ?? viaName;
    if (!hit || used.has(hit.id)) return { ...row, match: null };
    used.add(hit.id);
    return { ...row, match: { userId: hit.id, name: hit.name, by: viaPhone ? "phone" : "name" } };
  });

  // Qisqa ism boshqa guruhda boshqa bola bo'lishi mumkin: faqat shu test guruhidagi o'quvchi olinadi
  const members = new Map(candidates.filter((c) => c.inGroup).map((c) => [c.id, c]));
  const known = remembered(past);
  return exact.map((row) => {
    const key = nameKey(row.name);
    const hit = row.match || byName.has(key) ? undefined : members.get(known.get(key) ?? "");
    if (!hit || used.has(hit.id)) return row;
    used.add(hit.id);
    return { ...row, match: { userId: hit.id, name: hit.name, by: "name" } };
  });
}
