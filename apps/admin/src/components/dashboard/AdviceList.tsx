import type { Advice } from "@samarqand/shared";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { ChevronRight, Lightbulb } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import { useDismissed } from "../../lib/dismiss";
import { usePermissions } from "../../lib/permissions";
import { canOpen } from "../layout/nav";
import { Badge } from "../ui";
import { HideButton, RestoreHidden } from "./HideButton";

const LEVEL = {
  urgent: { tone: "danger", text: "Shoshilinch" },
  important: { tone: "accent", text: "Muhim" },
  info: { tone: "hint", text: "Maʼlumot" },
} as const;

export const adviceQuery = queryOptions({
  queryKey: ["advisor"],
  queryFn: () => api.get<Advice[]>("/admin/advisor"),
});

/** Maslahatchi (T-161): sinf va platforma bo'yicha faktli tavsiyalar; bo'sh bo'lsa ko'rinmaydi. ✕ yashiradi (T-357) */
export function AdviceList() {
  const q = useQuery(adviceQuery);
  const perms = usePermissions();
  // T-199: yordamchi bajara olmaydigan maslahat (yopiq bo'limga havola) ko'rsatilmaydi
  const open = q.data
    ?.filter((a) => !a.action || canOpen(a.action.to, perms))
    .map((a) => ({ ...a, count: 1 }));
  const list = useDismissed("maslahat:", open);
  if (!open?.length) return null;
  return (
    <section className="space-y-2 px-4 md:px-0" aria-label="Maslahatlar">
      <h2 className="flex items-center gap-2 font-bold">
        <Lightbulb size={18} className="text-accent" /> Maslahatlar
      </h2>
      <ul className="space-y-2">
        {list.shown.map((a) => (
          <li key={a.key} className="card space-y-1" data-testid="advice">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={LEVEL[a.level].tone}>{LEVEL[a.level].text}</Badge>
              <span className="flex-1" />
              <span className="-my-2 -mr-2">
                <HideButton title={a.title} onHide={() => list.hide(a)} />
              </span>
            </div>
            <p className="font-bold">{a.title}</p>
            <p className="text-sm text-hint">{a.why}</p>
            {a.action && (
              <Link
                to={a.action.to}
                className="tap inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-link"
              >
                {a.action.label} <ChevronRight size={16} />
              </Link>
            )}
          </li>
        ))}
      </ul>
      <RestoreHidden n={list.hidden.length} onRestore={list.restore} />
    </section>
  );
}
