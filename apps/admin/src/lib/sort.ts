import { formatSort, parseSort, sortRows, type SortDir, type SortOption } from "@samarqand/shared";
import { useSearchParams } from "react-router-dom";

const KEY = (page: string) => `sort:${page}`;

function remembered(page: string): string | null {
  try {
    return localStorage.getItem(KEY(page));
  } catch {
    return null;
  }
}

function remember(page: string, value: string) {
  try {
    localStorage.setItem(KEY(page), value);
  } catch {
    // Xotira yopiq bo'lsa (maxfiy rejim) tanlov faqat URL'da qoladi
  }
}

export interface SortState<T> {
  options: readonly SortOption<T>[];
  option: SortOption<T>;
  dir: SortDir;
  choose: (id: string) => void;
  flip: () => void;
  apply: (rows: readonly T[]) => T[];
}

/**
 * T-320: sahifa ro'yxatining saralanishi. Tanlov URL'da (?sort=id.dir, havola bilan ulashiladi) va
 * brauzer xotirasida (sahifaga qaytganda saqlanadi) turadi. Birinchi variant standart
 */
export function useSort<T>(page: string, options: readonly SortOption<T>[], param = "sort"): SortState<T> {
  const [params, setParams] = useSearchParams();
  const first = options[0];
  if (!first) throw new Error("useSort: variant yo'q");
  const picked = parseSort(params.get(param) ?? remembered(page), options) ?? {
    option: first,
    dir: first.dir,
  };
  const set = (id: string, dir: SortDir) => {
    const value = formatSort(id, dir);
    remember(page, value);
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (id === first.id && dir === first.dir) next.delete(param);
        else next.set(param, value);
        return next;
      },
      { replace: true },
    );
  };
  const { option, dir } = picked;
  return {
    options,
    option,
    dir,
    choose: (id) => set(id, options.find((o) => o.id === id)?.dir ?? first.dir),
    flip: () => set(option.id, dir === "asc" ? "desc" : "asc"),
    apply: (rows) => (option.keep ? [...rows] : sortRows(rows, option.value, dir)),
  };
}
