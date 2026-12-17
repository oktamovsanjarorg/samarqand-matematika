import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

const VARIANTS = {
  /** Asosiy: to'q ko'k, sahifada bitta */
  primary: "bg-brand text-white",
  /** Ikkinchi: blok ichida och fon */
  secondary: "bg-soft text-brand",
  /** To'q ko'k blok (Hero) ustida */
  inverse: "bg-section text-brand",
  danger: "bg-danger/10 text-danger",
} as const;

export type ButtonVariant = keyof typeof VARIANTS;

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: "md" | "sm";
  /** Butun kenglik (pastdagi asosiy tugma) */
  wide?: boolean;
  icon?: ReactNode;
};

/** Tugma. Matn nima bo'lishini aytadi: "Saqlash va xabar yuborish" (DESIGN.md: Matn) */
export function Button({
  variant = "primary",
  size = "md",
  wide,
  icon,
  className,
  children,
  ...rest
}: Props) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(
        "tap inline-flex items-center justify-center gap-2 rounded-ctl font-semibold disabled:opacity-40",
        size === "md" ? "min-h-btn px-[18px]" : "min-h-10 px-3.5 text-sm",
        wide && "flex w-full",
        VARIANTS[variant],
        className,
      )}
    >
      {icon}
      {children}
    </button>
  );
}

/** Faqat belgili tugma: 44x44, nomi `label` da (ekran o'quvchi uchun) */
export function IconButton(props: { label: string; icon: ReactNode; onClick?: () => void; badge?: number }) {
  return (
    <button
      type="button"
      aria-label={props.label}
      onClick={props.onClick}
      className="tap relative grid h-11 w-11 place-items-center text-brand"
    >
      {props.icon}
      {!!props.badge && <Count n={props.badge} className="absolute right-0.5 top-1" />}
    </button>
  );
}

/** Qizil son (o'qilmagan, kutilayotgan) */
export function Count({ n, className }: { n: number; className?: string }) {
  return (
    <span
      className={cx(
        "inline-grid h-[19px] min-w-[19px] place-items-center rounded-full bg-danger px-1.5 text-nav font-bold text-white",
        className,
      )}
    >
      {n > 99 ? "99+" : n}
    </span>
  );
}
