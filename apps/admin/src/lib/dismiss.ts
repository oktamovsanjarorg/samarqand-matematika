import { isDismissed, parseDismissed, reconcileDismissed, type DismissMap } from "@samarqand/shared";
import { useEffect, useState } from "react";

/** T-357: shu brauzerda yashirilgan ish va maslahatlar. Mantiq va testlari: packages/shared/src/dismiss.ts */
const KEY = "admin.dismissed";

function read(): DismissMap {
  try {
    return parseDismissed(localStorage.getItem(KEY));
  } catch {
    return {};
  }
}

function write(map: DismissMap) {
  try {
    localStorage.setItem(KEY, JSON.stringify(map));
  } catch {
    // Saqlash yopiq (yashirin rejim): faqat shu sahifada
  }
}

interface Item {
  key: string;
  count: number;
}

/**
 * Ro'yxatni ko'rinadigan va yashirilganga ajratadi. `items`: yuklangan to'liq ro'yxat (yuklanmagan bo'lsa undefined):
 * unda yo'q kalit bajarilgan hisoblanadi va yashirish belgisi olinadi
 */
export function useDismissed<T extends Item>(prefix: string, items: T[] | undefined) {
  const [map, setMap] = useState(read);
  const full = (i: Item) => ({ key: prefix + i.key, count: i.count });
  const update = (fn: (m: DismissMap) => DismissMap) => {
    // Boshqa ro'yxat ham shu kalitga yozadi: har safar saqlanganidan boshlanadi
    const next = fn(read());
    write(next);
    setMap(next);
  };
  const counts = JSON.stringify(items?.map((i) => [prefix + i.key, i.count]) ?? null);
  useEffect(() => {
    const rows = JSON.parse(counts) as [string, number][] | null;
    if (!rows) return;
    const saved = read();
    const next = reconcileDismissed(saved, Object.fromEntries(rows), prefix);
    if (next === saved) return;
    write(next);
    setMap(next);
  }, [counts, prefix]);
  const now = Date.now();
  const all = items ?? [];
  return {
    shown: all.filter((i) => !isDismissed(map, full(i), now)),
    hidden: all.filter((i) => isDismissed(map, full(i), now)),
    hide: (i: T) => update((m) => ({ ...m, [prefix + i.key]: { count: i.count, at: Date.now() } })),
    restore: () =>
      update((m) => Object.fromEntries(Object.entries(m).filter(([k]) => !k.startsWith(prefix)))),
  };
}
