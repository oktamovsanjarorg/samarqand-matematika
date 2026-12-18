import type { ChipOption } from "./chips";
import { cx } from "./cx";

/** Tanlovga qo'shadi yoki olib tashlaydi (tartib saqlanadi) */
export function toggleIn<T extends string>(list: readonly T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

/** URL parametri ("a,b") ro'yxatga va orqaga */
export const parseList = (raw: string | null | undefined): string[] => [
  ...new Set((raw ?? "").split(",").filter(Boolean)),
];
export const joinList = (list: readonly string[]): string => list.join(",");

/**
 * Ko'p tanlanadigan filtr chiplari. Birinchi chip ("Hamma …") = tanlovni tozalash: hech narsa tanlanmasa
 * hammasi ko'rinadi. Tanlangan soni yoniga yoziladi. Bitta tanlov kerak joyda `Chips` ishlatiladi.
 */
export function MultiChips<T extends string>(props: {
  options: ChipOption<T>[];
  value: T[];
  onChange: (v: T[]) => void;
  label: string;
  /** Tozalovchi chip yozuvi: "Hamma guruh" */
  allLabel: string;
  inBlock?: boolean;
}) {
  const { value } = props;
  const chip = (on: boolean) =>
    cx(
      "tap inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full px-[13px] text-sub font-semibold",
      on ? "bg-brand text-white" : props.inBlock ? "bg-soft" : "bg-section",
    );
  return (
    <div className="flex flex-col gap-1.5">
      <div
        role="group"
        aria-label={props.label}
        className={cx("flex gap-2", props.inBlock ? "flex-wrap" : "overflow-x-auto px-4 md:px-0")}
      >
        <button
          type="button"
          aria-pressed={!value.length}
          onClick={() => props.onChange([])}
          className={chip(!value.length)}
        >
          {props.allLabel}
        </button>
        {props.options.map((o) => {
          const on = value.includes(o.value);
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              onClick={() => props.onChange(toggleIn(value, o.value))}
              className={chip(on)}
            >
              {o.label}
              {o.count !== undefined && <span className={on ? "text-white/80" : "text-hint"}>{o.count}</span>}
            </button>
          );
        })}
      </div>
      {value.length > 0 && (
        <p className={cx("text-sub text-hint", !props.inBlock && "px-4 md:px-0")} aria-live="polite">
          Tanlangan: {value.length} ta
        </p>
      )}
    </div>
  );
}
