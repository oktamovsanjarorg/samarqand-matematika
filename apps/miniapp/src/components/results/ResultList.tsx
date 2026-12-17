import { Block } from "@samarqand/ui";
import { ChevronRight, FileCheck, Smartphone } from "lucide-react";
import { Link } from "react-router-dom";
import { uzDay } from "../../lib/today";
import { resultDay, type ResultItem } from "./results";

/** Bitta natija qatori: nom, qayerda va qachon, ball va o'rin ("Bugun" va "Natijalar") */
export function ResultRow({ r }: { r: ResultItem }) {
  const Icon = r.paper ? FileCheck : Smartphone;
  return (
    <Link to={r.to} className="tap flex min-h-row items-center gap-3 px-4 py-2.5">
      <Icon size={22} className="shrink-0 text-brand" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block break-words font-[550]">{r.title}</span>
        <span className="block text-sub text-hint">
          {r.kind}
          {r.at ? `, ${uzDay(resultDay(r.at))}` : ""}
        </span>
      </span>
      <span className="shrink-0 text-right font-[650]">
        {r.score}
        {r.place && <span className="block text-cap font-normal text-hint">{r.place}-oʻrin</span>}
      </span>
      <ChevronRight size={18} className="shrink-0 text-hint" aria-hidden />
    </Link>
  );
}

/** Barcha turdagi testlar natijasi bitta ro'yxatda */
export function ResultList({ items }: { items: ResultItem[] }) {
  return (
    <Block flush title="Hamma natijalar">
      <ul className="divide-y divide-line" data-testid="results">
        {items.map((r) => (
          <li key={r.key}>
            <ResultRow r={r} />
          </li>
        ))}
      </ul>
    </Block>
  );
}
