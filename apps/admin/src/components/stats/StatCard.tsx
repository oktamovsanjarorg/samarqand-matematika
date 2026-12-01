import { Link } from "react-router-dom";

/** Son kartasi (bosh sahifa va statistika): katta son, nomi, izoh va havola. `wide`: telefonda butun qator */
export function StatCard(p: {
  value: string | number;
  label: string;
  hint?: string;
  link?: { to: string; text: string };
  wide?: boolean;
}) {
  return (
    <div className={`card ${p.wide ? "col-span-2 lg:col-span-1" : ""}`}>
      <p className="text-2xl font-extrabold tabular-nums text-brand">{p.value}</p>
      <p className="text-sm text-hint">{p.label}</p>
      {p.hint && <p className="text-xs text-hint">{p.hint}</p>}
      {p.link && (
        <Link to={p.link.to} className="mt-1 inline-block text-sm font-semibold text-link">
          {p.link.text}
        </Link>
      )}
    </div>
  );
}
