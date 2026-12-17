import type { AdminQuickTestRow } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Library, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge, EmptyState, ErrorState, PageTitle, SkeletonList } from "../components/ui";
import { api } from "../lib/api";
import { WINDOW_LABELS } from "../lib/quick";

const TONES = { draft: "hint", upcoming: "accent", open: "success", closed: "brand" } as const;

function Row({ t }: { t: AdminQuickTestRow }) {
  const todo = [
    t.keyMissing ? `kalitda ${t.keyMissing} ta yoʻq` : null,
    t.pageCount || t.fromBank ? null : "fayl yoʻq",
  ].filter(Boolean);
  return (
    <li>
      <Link to={`/tests/${t.id}`} className="card flex min-h-16 items-center gap-3" data-testid="quick-row">
        <span className="min-w-0 flex-1 space-y-1">
          <span className="block break-words font-bold">{t.title}</span>
          <span className="flex flex-wrap items-center gap-1.5 text-xs text-hint">
            <Badge tone={TONES[t.window]}>{WINDOW_LABELS[t.window]}</Badge>
            {t.questionCount} ta savol · {t.submitted} ta topshirdi
            {todo.length > 0 && t.window === "draft" && (
              <span className="text-danger">· {todo.join(", ")}</span>
            )}
          </span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-hint" />
      </Link>
    </li>
  );
}

/** Tez testlar (8-bosqich): fayl + kalit, o'quvchi javob varaqasini to'ldiradi */
export function QuickListPage() {
  const list = useQuery({
    queryKey: ["quick-tests"],
    queryFn: () => api.get<AdminQuickTestRow[]>("/admin/quick-tests"),
  });
  return (
    <div className="space-y-4">
      <PageTitle title="Testlar">
        <div className="flex flex-wrap gap-2">
          <Link
            to="/tests/new?from=bank"
            className="tap flex min-h-11 items-center gap-1 rounded-xl border border-brand/30 px-4 text-sm font-semibold text-brand"
          >
            <Library size={18} /> Bankdan
          </Link>
          <Link
            to="/tests/new"
            className="tap flex min-h-11 items-center gap-1 rounded-xl bg-brand px-4 text-sm font-semibold text-white"
          >
            <Plus size={18} /> Yangi test
          </Link>
        </div>
      </PageTitle>
      <p className="text-sm text-hint">
        Test faylini (PDF yoki rasm) yuklang va faqat toʻgʻri javoblarni yozing. Oʻquvchi ilovada javob
        varaqasini toʻldiradi, natija darhol hisoblanadi. Yoki «Bankdan»: savollar bankidan mavzu va qiyinlik
        boʻyicha test yigʻing.
      </p>
      {list.isPending && <SkeletonList rows={3} />}
      {list.isError && <ErrorState message={list.error.message} onRetry={() => list.refetch()} />}
      {list.data?.length === 0 && <EmptyState title="Hali test yoʻq" hint="«Yangi test» tugmasini bosing" />}
      <ul className="space-y-2">
        {list.data?.map((t) => (
          <Row key={t.id} t={t} />
        ))}
      </ul>
    </div>
  );
}
