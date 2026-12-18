import type { ReactNode } from "react";
import { Button } from "./button";
import { cx } from "./cx";

/** Yuklanish: haqiqiy joylashuv shaklida, spinner emas, qimirlamaydi */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cx("rounded-lg bg-track", className)} />;
}

/**
 * Bo'sh holat: nima qachon chiqishi va hozir nima qilish mumkinligi (DESIGN.md: Matn).
 * `art`: odatda bo'sh `Panjara`.
 */
export function EmptyState(props: { title: string; hint: string; art?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2.5 px-8 py-14 text-center">
      {props.art}
      <h2 className="text-block">{props.title}</h2>
      <p className="text-hint">{props.hint}</p>
      {props.action}
    </div>
  );
}

/** Xato: nima bo'lgani va "Qayta urinish" */
export function ErrorState(props: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-4 px-6 py-14 text-center">
      <p className="text-hint">{props.message}</p>
      {props.onRetry && <Button onClick={props.onRetry}>Qayta urinish</Button>}
    </div>
  );
}
