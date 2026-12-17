import type { ReactNode } from "react";
import { cx } from "./cx";

/** Ro'yxat: qatorlar orasida chiziq (belgi bo'lsa, chiziq matndan boshlanadi) */
export function List(props: { children: ReactNode; label?: string }) {
  return (
    <ul aria-label={props.label} className="flex flex-col">
      {props.children}
    </ul>
  );
}

interface RowProps {
  title: ReactNode;
  sub?: ReactNode;
  /** O'ngdagi qiymat yoki belgi */
  value?: ReactNode;
  icon?: ReactNode;
  active?: boolean;
  onClick?: () => void;
  testId?: string;
}

/** Ro'yxat qatori: balandligi kamida 56px. `onClick` bo'lsa butun qator tugma */
export function Row(props: RowProps) {
  const body = (
    <>
      {props.icon && (
        <span className="grid h-8 w-8 shrink-0 place-items-center text-brand">{props.icon}</span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block font-[550] leading-snug">{props.title}</span>
        {props.sub && <span className="block text-sub text-hint">{props.sub}</span>}
      </span>
      {props.value !== undefined && <span className="shrink-0 text-right font-[650]">{props.value}</span>}
    </>
  );
  const cls = cx(
    "flex min-h-row w-full items-center gap-3 px-4 py-2.5 text-left",
    props.active && "bg-soft",
    props.onClick && "tap",
  );
  return (
    <li
      data-testid={props.testId}
      className={cx(
        "relative [&+&]:before:absolute [&+&]:before:right-0 [&+&]:before:top-0 [&+&]:before:h-px",
        "[&+&]:before:bg-line [&+&]:before:content-['']",
        props.icon ? "[&+&]:before:left-[60px]" : "[&+&]:before:left-4",
      )}
    >
      {props.onClick ? (
        <button
          type="button"
          onClick={props.onClick}
          className={cls}
          aria-current={props.active || undefined}
        >
          {body}
        </button>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </li>
  );
}
