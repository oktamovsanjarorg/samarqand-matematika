import { Page } from "@samarqand/ui";
import type { ComponentProps } from "react";

/** R-04: `packages/ui` sahifasi ilova karkasida: bloklar chetdan chetga, kompyuterda o'rtada */
export function PageScreen(props: ComponentProps<typeof Page>) {
  return (
    <div className="-mx-4 -mt-4 md:mx-auto md:max-w-xl">
      <Page {...props} />
    </div>
  );
}
