import { cx } from "@samarqand/ui";
import { ChevronRight } from "lucide-react";
import { useId, type ReactNode } from "react";
import { Link } from "react-router-dom";

interface Props {
  to: string;
  title: ReactNode;
  sub?: ReactNode;
  icon?: ReactNode;
  /** O'ngda: son yoki belgi (strelkadan oldin) */
  value?: ReactNode;
  /** Qator yonida qo'shimcha tugma (yashirish) */
  extra?: ReactNode;
  testId?: string;
  /** Router holati ("orqaga" qaytish manzili) */
  state?: unknown;
}

/** Ro'yxat qatori-havola (packages/ui `Row` ning havola ko'rinishi): 56px, belgi bo'lsa chiziq matndan boshlanadi */
export function LinkRow(p: Props) {
  // Nomi faqat sarlavha (izoh va son nomga qo'shilmaydi, izoh tavsif bo'lib o'qiladi)
  const id = useId();
  return (
    <li
      className={cx(
        "relative flex items-center before:absolute before:right-0 before:top-0 before:h-px before:bg-line before:content-['']",
        "first:before:hidden",
        p.icon ? "before:left-[60px]" : "before:left-4",
      )}
    >
      <Link
        to={p.to}
        state={p.state}
        data-testid={p.testId}
        aria-labelledby={`${id}-t`}
        aria-describedby={p.sub ? `${id}-s` : undefined}
        className="tap flex min-h-row min-w-0 flex-1 items-center gap-3 py-2.5 pl-4 pr-3 text-left"
      >
        {p.icon && <span className="grid h-8 w-8 shrink-0 place-items-center text-brand">{p.icon}</span>}
        <span className="min-w-0 flex-1">
          <span id={`${id}-t`} className="block font-[550] leading-snug">
            {p.title}
          </span>
          {p.sub && (
            <span id={`${id}-s`} className="block text-sub text-hint">
              {p.sub}
            </span>
          )}
        </span>
        {p.value}
        <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-hint" />
      </Link>
      {p.extra}
    </li>
  );
}

/** Sahifa sarlavhasi (R-06): katta nom, ikkinchi qator va o'ngda belgili tugmalar */
export function PageHead(p: { title: string; sub?: ReactNode; subTestId?: string; children?: ReactNode }) {
  return (
    <header className="flex items-center gap-1 px-4 pb-1 md:px-0">
      <div className="min-w-0 flex-1">
        <h1 className="text-title">{p.title}</h1>
        {p.sub && (
          <p className="text-sub text-hint" data-testid={p.subTestId}>
            {p.sub}
          </p>
        )}
      </div>
      {p.children}
    </header>
  );
}

/** Telefonda bloklar chetdan chetga (asosiy maydonning 16px chetini yopadi), kompyuterda yumaloq */
export function Bleed(p: { children: ReactNode; className?: string }) {
  return <div className={cx("-mx-4 flex flex-col gap-2.5 md:mx-0", p.className)}>{p.children}</div>;
}
