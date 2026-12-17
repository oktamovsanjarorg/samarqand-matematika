import { useId, type InputHTMLAttributes } from "react";
import { cx } from "./cx";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  /** Maydon ostidagi izoh */
  hint?: string;
  /** Xato matni: nima bo'lgani va nima qilish kerakligi */
  error?: string;
};

/** Yozish maydoni: nom tepada, xato ostida (aria-invalid va aria-describedby bilan) */
export function Field({ label, hint, error, className, ...rest }: Props) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sub font-semibold">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? `${id}-n` : undefined}
        {...rest}
        className={cx(
          "min-h-btn w-full rounded-ctl border bg-section px-3 py-2.5 text-base outline-none",
          "placeholder:text-hint focus:border-2 focus:border-link",
          error ? "border-danger" : "border-field",
        )}
      />
      {note && (
        <p id={`${id}-n`} className={cx("mt-1 text-sub", error ? "text-danger" : "text-hint")}>
          {note}
        </p>
      )}
    </div>
  );
}
