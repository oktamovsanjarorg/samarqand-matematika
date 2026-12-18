import { cx } from "./cx";

export interface ChipOption<T extends string> {
  value: T;
  label: string;
  /** Yonidagi son: "Kelmagan 3" */
  count?: number;
}

/**
 * Filtr chiplari: bittasi tanlanadi. Bo'limni almashtirish uchun emas (u `Segment`), ro'yxatni toraytirish uchun.
 * `inBlock`: oq blok ichida (och fon), aks holda sahifa fonida (oq chip).
 */
export function Chips<T extends string>(props: {
  options: ChipOption<T>[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  inBlock?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={props.label}
      className={cx("flex gap-2", props.inBlock ? "flex-wrap" : "overflow-x-auto px-4 md:px-0")}
    >
      {props.options.map((o) => {
        const on = o.value === props.value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => props.onChange(o.value)}
            className={cx(
              "tap inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full px-[13px] text-sub font-semibold",
              on ? "bg-brand text-white" : props.inBlock ? "bg-soft" : "bg-section",
            )}
          >
            {o.label}
            {o.count !== undefined && <span className={on ? "text-white/80" : "text-hint"}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
