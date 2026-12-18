import type { ReactNode } from "react";
import { cx } from "./cx";

/**
 * Sahifa: nom, ixtiyoriy ikkinchi qator va o'ngda amal. Bloklar orasi 10px.
 * Telefonda bloklar chetdan chetga, kompyuterda (md) yumaloq (docs/redesign/DESIGN.md).
 */
export function Page(props: {
  title: string;
  sub?: ReactNode;
  action?: ReactNode;
  /** Pastda yozish maydoni turgan sahifa: pastki bo'shliq qo'yilmaydi */
  flushEnd?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cx("flex flex-1 flex-col gap-2.5", !props.flushEnd && "pb-3.5")}>
      <header className="flex items-center gap-2.5 px-4 pb-1 pt-1.5 md:px-0">
        <div className="min-w-0 flex-1">
          <h1 className="text-title">{props.title}</h1>
          {props.sub && <p className="text-sub text-hint">{props.sub}</p>}
        </div>
        {props.action}
      </header>
      {props.children}
    </div>
  );
}

/** Oq blok. `flush`: ichida ro'yxat bo'lsa chetsiz (qatorlar o'zi chekinadi) */
export function Block(props: {
  title?: string;
  action?: ReactNode;
  flush?: boolean;
  children: ReactNode;
  testId?: string;
}) {
  const head = props.title && (
    <div
      className={cx("flex items-center justify-between gap-2.5", props.flush ? "px-4 pb-1 pt-3.5" : "mb-2.5")}
    >
      <h2 className="text-block">{props.title}</h2>
      {props.action}
    </div>
  );
  return (
    <section
      data-testid={props.testId}
      className={cx("overflow-hidden bg-section md:rounded-block", !props.flush && "px-4 py-3.5")}
    >
      {head}
      {props.children}
    </section>
  );
}

/** Sahifadagi bitta eng muhim javob yoki amal: to'q ko'k blok (sahifada ko'pi bilan bitta) */
export function Hero(props: { label: string; value: ReactNode; children?: ReactNode; testId?: string }) {
  return (
    <section
      data-testid={props.testId}
      className="relative isolate overflow-hidden bg-brand p-4 text-white md:rounded-block"
    >
      <p className="text-sub text-white/85">{props.label}</p>
      <p className="text-title">{props.value}</p>
      {props.children}
    </section>
  );
}

/** Eslatma qutisi: oddiy, ogohlantirish yoki xato */
export function Note(props: { tone?: "info" | "warn" | "bad"; children: ReactNode }) {
  const tone = { info: "bg-soft", warn: "bg-accent/10", bad: "bg-danger/10" }[props.tone ?? "info"];
  return <div className={cx("rounded-ctl px-3 py-2.5 text-sub", tone)}>{props.children}</div>;
}
