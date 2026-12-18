import { cx } from "./cx";

const AV = ["bg-av-0", "bg-av-1", "bg-av-2", "bg-av-3", "bg-av-4", "bg-av-5", "bg-av-6"] as const;

/** Bosh harflar: "Ali Valiyev" → "AV" */
export function initials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean).slice(0, 2);
  return parts.map((w) => w[0]?.toUpperCase()).join("") || "?";
}

/** Rang id bo'yicha: bir odam doim bir xil rangda (oq harf bilan 4.5+) */
export function avatarTone(id: string): string {
  const hash = [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  return AV[hash % AV.length] ?? AV[0];
}

/** Avatar: rasm saqlanmaydi, faqat bosh harflar. `large`: profil sarlavhasi (56px) */
export function Avatar(props: { id: string; name: string; large?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "grid shrink-0 select-none place-items-center rounded-full font-semibold text-white",
        props.large ? "h-14 w-14 text-xl" : "h-[38px] w-[38px] text-sm",
        avatarTone(props.id),
      )}
    >
      {initials(props.name)}
    </span>
  );
}
