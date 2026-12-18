import type { ReactElement, ReactNode } from "react";
import { Count } from "./button";
import { cx } from "./cx";

export interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
  badge?: number;
}

/** Havola chizuvchi: ilova o'z router'idagi `Link` ni beradi (paket router'ga bog'lanmaydi) */
export type LinkRender = (p: {
  href: string;
  className: string;
  "aria-current"?: "page";
  children: ReactNode;
}) => ReactElement;

const plainLink: LinkRender = ({ href, children, ...rest }) => (
  <a href={href} {...rest}>
    {children}
  </a>
);

/** Pastki menyu: 3–5 tab. Tanlangan tab tepasida panjara uchburchagi */
export function BottomNav(props: { items: NavItem[]; active: string; link?: LinkRender; label?: string }) {
  const Link = props.link ?? plainLink;
  return (
    <nav
      aria-label={props.label ?? "Asosiy menyu"}
      className="flex border-t border-line bg-section px-0.5 pb-safe-bottom pt-1"
    >
      {props.items.map((it) => {
        const on = it.href === props.active;
        return (
          <Link
            key={it.href}
            href={it.href}
            aria-current={on ? "page" : undefined}
            className={cx(
              "relative flex min-h-tap flex-1 flex-col items-center gap-0.5 pb-2 pt-1 text-nav",
              on ? "text-brand" : "text-hint",
              on &&
                "before:absolute before:-top-1 before:border-[7px] before:border-b-0 before:border-transparent before:border-t-brand before:content-['']",
            )}
          >
            {it.icon}
            {it.label}
            {/* Son tab nomiga qo'shilmaydi: "Oʻquvchilar" deb o'qiladi (soni sahifaning o'zida) */}
            {!!it.badge && (
              <span aria-hidden="true" className="absolute left-[calc(50%+7px)] top-0">
                <Count n={it.badge} />
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
