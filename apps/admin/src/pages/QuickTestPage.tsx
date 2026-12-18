import type { AdminQuickTestDetail, QuickPublishResult } from "@samarqand/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Circle } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BackLink } from "../components/BackNav";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { BankQuestions } from "../components/quick/BankQuestions";
import { KeyEditor } from "../components/quick/KeyEditor";
import { PagesEditor } from "../components/quick/PagesEditor";
import { QuickForm } from "../components/quick/QuickForm";
import { QuickResults } from "../components/quick/QuickResults";
import { QuickStats } from "../components/quick/QuickStats";
import { Badge, Button, ErrorState, SkeletonList } from "../components/ui";
import { api } from "../lib/api";
import { bodyOf, draftOf, WINDOW_LABELS, type QuickDraft } from "../lib/quick";

type Tab = "key" | "file" | "settings" | "results" | "stats";

function Step({ done, children }: { done: boolean; children: string }) {
  return (
    <li className={`flex items-center gap-2 text-sm ${done ? "text-success" : "text-text"}`}>
      {done ? <Check size={16} /> : <Circle size={16} className="text-hint" />} {children}
    </li>
  );
}

/** Nashr: kalit va fayl tayyor bo'lsa; nashrda o'quvchilarga bir marta Telegram xabari (BR-QT05, BR-QT06) */
function PublishBox({ t }: { t: AdminQuickTestDetail }) {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["quick", t.id] });
  const publish = useMutation({
    mutationFn: () => api.post<QuickPublishResult>(`/admin/quick-tests/${t.id}/publish`),
    onSuccess: refresh,
  });
  const unpublish = useMutation({
    mutationFn: () => api.post(`/admin/quick-tests/${t.id}/unpublish`),
    onSuccess: refresh,
  });
  const missing = t.key.filter((k) => !k).length;
  if (t.publishedAt)
    return (
      <section className="card space-y-2">
        <p className="text-sm">
          Nashr qilingan{publish.data ? ` · ${publish.data.sent} ta oʻquvchiga xabar ketdi` : ""}.{" "}
          {t.groupNames.length ? `Guruhlar: ${t.groupNames.join(", ")}` : "Hamma oʻquvchiga ochiq"}.
        </p>
        <Button variant="secondary" onClick={() => unpublish.mutate()} busy={unpublish.isPending}>
          Nashrdan olish
        </Button>
      </section>
    );
  return (
    <section className="card space-y-3">
      <ul className="space-y-1">
        <Step done={!missing}>{missing ? `Kalit: ${missing} ta savol javobi yoʻq` : "Kalit tayyor"}</Step>
        <Step done={t.pageCount > 0 || t.bank.length > 0}>
          {t.bank.length
            ? `Savollar bankidan: ${t.bank.length} ta`
            : t.pageCount
              ? `Fayl: ${t.pageCount} ta sahifa`
              : "Fayl yuklanmagan"}
        </Step>
      </ul>
      <Button
        onClick={() => publish.mutate()}
        busy={publish.isPending}
        disabled={!!missing || (!t.pageCount && !t.bank.length)}
      >
        Nashr qilish va oʻquvchilarga yuborish
      </Button>
      {publish.error && <p className="text-sm text-danger">{publish.error.message}</p>}
    </section>
  );
}

function Settings({ t }: { t: AdminQuickTestDetail }) {
  const [d, setD] = useState<QuickDraft>(() => draftOf(t));
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: () => {
      const r = bodyOf(d);
      if ("error" in r) throw new Error(r.error);
      return api.put<AdminQuickTestDetail>(`/admin/quick-tests/${t.id}`, r.body);
    },
    onSuccess: (x) => qc.setQueryData(["quick", t.id], x),
  });
  const navigate = useNavigate();
  return (
    <div className="space-y-4">
      <QuickForm d={d} set={(p) => setD((prev) => ({ ...prev, ...p }))} locked={t.bank.length > 0} />
      <Button onClick={() => save.mutate()} busy={save.isPending}>
        Saqlash
      </Button>
      {save.isSuccess && <span className="ml-3 text-sm text-success">Saqlandi</span>}
      {save.error && <p className="text-sm text-danger">{save.error.message}</p>}
      <section className="card">
        <ConfirmDelete
          label="Testni oʻchirish"
          testId="delete-quick"
          path={`/admin/quick-tests/${t.id}`}
          warning={
            <>
              «{t.title}» va uning {t.submitted} ta natijasi butunlay oʻchiriladi.
            </>
          }
          onDone={async () => {
            await qc.invalidateQueries({ queryKey: ["quick-tests"] });
            navigate("/tests");
          }}
        />
      </section>
    </div>
  );
}

const TABS: { id: Tab; label: string }[] = [
  { id: "key", label: "Kalit" },
  { id: "file", label: "Fayl" },
  { id: "settings", label: "Sozlamalar" },
  { id: "results", label: "Natijalar" },
  { id: "stats", label: "Statistika" },
];

function Body({ t }: { t: AdminQuickTestDetail }) {
  const [tab, setTab] = useState<Tab>(
    t.publishedAt ? "results" : t.key.some((k) => !k) || t.bank.length ? "key" : "file",
  );
  return (
    <>
      <div className="max-w-full overflow-x-auto">
        <div
          className="flex w-max gap-1 rounded-xl bg-hint/10 p-1"
          role="tablist"
          aria-label="Test boʻlimlari"
        >
          {TABS.map((x) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={tab === x.id}
              onClick={() => setTab(x.id)}
              className={`min-h-10 whitespace-nowrap rounded-lg px-3.5 text-sm font-bold ${tab === x.id ? "bg-section shadow-sm" : "text-hint"}`}
            >
              {x.id === "file" && t.bank.length ? "Savollar" : x.label}
              {x.id === "results" && t.submitted > 0 ? ` (${t.submitted})` : ""}
            </button>
          ))}
        </div>
      </div>
      {tab === "key" && <KeyEditor key={`${t.questionCount}:${JSON.stringify(t.sections)}`} t={t} />}
      {tab === "file" && (t.bank.length ? <BankQuestions t={t} /> : <PagesEditor t={t} />)}
      {tab === "settings" && <Settings t={t} />}
      {tab === "results" && <QuickResults id={t.id} title={t.title} />}
      {tab === "stats" && <QuickStats id={t.id} />}
    </>
  );
}

export function QuickTestPage() {
  const { id = "" } = useParams();
  const q = useQuery({
    queryKey: ["quick", id],
    queryFn: () => api.get<AdminQuickTestDetail>(`/admin/quick-tests/${id}`),
  });
  return (
    <div className="space-y-4">
      <BackLink to="/tests" label="Testlar" />
      {q.isPending && <SkeletonList rows={3} />}
      {q.isError && <ErrorState message={q.error.message} onRetry={() => q.refetch()} />}
      {q.data && (
        <>
          <div className="space-y-1">
            <h1 className="break-words text-xl font-extrabold">{q.data.title}</h1>
            <p className="flex flex-wrap items-center gap-2 text-sm text-hint">
              <Badge>{WINDOW_LABELS[q.data.window]}</Badge>
              {q.data.questionCount} ta savol{q.data.durationMin ? ` · ${q.data.durationMin} daqiqa` : ""}
            </p>
          </div>
          <PublishBox t={q.data} />
          <Body t={q.data} />
        </>
      )}
    </div>
  );
}
