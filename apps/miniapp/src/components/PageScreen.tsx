import { cx, Page } from "@samarqand/ui";
import type { ComponentProps } from "react";

/** R-04: `packages/ui` sahifasi ilova karkasida: bloklar chetdan chetga, kompyuterda o'rtada */
export function PageScreen(props: ComponentProps<typeof Page>) {
  return (
    <div
      className={cx(
        "-mx-4 -mt-4 md:mx-auto md:max-w-xl",
        // Yozish maydonli sahifa butun balandlikni egallaydi
        props.flushEnd && "-mb-4 flex min-h-[calc(100%+2rem)] flex-col",
      )}
    >
      <Page {...props} />
    </div>
  );
}

/** Ekran pastida qotib turadigan yozish qatori */
export const COMPOSER_BAR = "sticky -bottom-4 border-t border-line bg-section px-4 py-2.5";
export const COMPOSER_INPUT =
  "max-h-32 min-h-btn min-w-0 flex-1 resize-none rounded-ctl border border-field bg-section px-3 py-3 text-body outline-none [field-sizing:content] placeholder:text-hint focus:border-link";
export const SEND_BUTTON =
  "tap grid h-12 w-12 shrink-0 place-items-center rounded-ctl bg-brand text-white disabled:opacity-40";
