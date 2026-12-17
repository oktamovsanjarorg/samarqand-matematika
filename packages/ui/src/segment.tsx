import { useRef, type KeyboardEvent } from "react";
import { cx } from "./cx";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

/**
 * Yagona tab tanlagich: bo'limlarni almashtiradi ("Testlar | Davomat"). Hamma joyda shu, boshqa uslub yozilmaydi.
 * Klaviatura: chap va o'ng strelka, Home, End (WAI-ARIA tabs).
 */
export function Segment<T extends string>(props: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const onKey = (e: KeyboardEvent) => {
    const i = props.options.findIndex((o) => o.value === props.value);
    const n = props.options.length;
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1 + n, Home: 0, End: n - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const o = props.options[next % n];
    if (!o) return;
    props.onChange(o.value);
    ref.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[next % n]?.focus();
  };
  return (
    <div
      ref={ref}
      role="tablist"
      aria-label={props.label}
      onKeyDown={onKey}
      className={cx("flex gap-0.5 rounded-ctl bg-track p-[3px]", props.className)}
    >
      {props.options.map((o) => {
        const on = o.value === props.value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            tabIndex={on ? 0 : -1}
            onClick={() => props.onChange(o.value)}
            className={cx(
              "min-h-[38px] flex-1 whitespace-nowrap rounded-lg px-2 text-center text-sub font-semibold",
              on ? "bg-section text-brand" : "text-track-text",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
