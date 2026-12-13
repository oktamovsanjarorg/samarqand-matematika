import { sectionScores, type AdminOfflineTestDetail } from "@samarqand/shared";
import { FileDown, Printer } from "lucide-react";
import { useParams } from "react-router-dom";
import { ErrorState, SkeletonList } from "../components/ui";
import { fmtScore, useOfflineTest } from "../lib/offline";
import { exportOffline, offlineIntro } from "../lib/offline-export";

const th = "border border-hint/30 bg-brand/10 px-1.5 py-1 text-left font-bold";
const td = "border border-hint/30 px-1.5 py-1 tabular-nums";

function Table({ t }: { t: AdminOfflineTestDetail }) {
  const w = t.rasch.items.map((i) => i.w);
  return (
    <table className="w-full border-collapse text-[11px]" data-testid="print-table">
      <thead>
        <tr>
          {["№", "Ism", "Toʻgʻri", "Xato", "Boʻsh", "Foiz", "Ball", "Daraja"].map((h) => (
            <th key={h} className={th}>
              {h}
            </th>
          ))}
          {t.sections.map((s) => (
            <th key={s.title} className={th}>
              {s.title}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {t.rows.map((r) => (
          <tr key={r.id} className="break-inside-avoid">
            <td className={td}>{r.rank}</td>
            <td className={`${td} font-semibold`}>{r.userName ?? r.name}</td>
            <td className={td}>{r.correct}</td>
            <td className={td}>{r.wrong}</td>
            <td className={td}>{r.blank}</td>
            <td className={td}>{fmtScore(r.percent)}%</td>
            <td className={`${td} font-bold`}>{fmtScore(r.score)}</td>
            <td className={td}>{r.grade ?? ""}</td>
            {sectionScores(t.sections, r.answers, r.score, w).map((s, i) => (
              <td key={t.sections[i]?.title ?? i} className={td}>
                {s.correct}/{s.max}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * T-286 (ustoz so'rovi 3): offline test natijasi chop etish uchun (A4). "Chop etish" bosilsa brauzer
 * oynasi ochiladi, u yerda "PDF sifatida saqlash" tanlanadi. Menyu va tugmalar qog'ozga chiqmaydi
 */
export function OfflinePrintPage() {
  const { id = "" } = useParams();
  const t = useOfflineTest(id);
  if (t.isPending) return <SkeletonList rows={6} />;
  if (t.isError) return <ErrorState message={t.error.message} onRetry={() => t.refetch()} />;
  const [title, ...lines] = offlineIntro(t.data);
  // T-369: qog'ozga har doim yorug' rangda, panel tungi bo'lsa ham
  return (
    <main
      data-scheme="light"
      className="mx-auto min-h-screen max-w-4xl space-y-3 bg-section p-6 text-text print:max-w-none print:p-0"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-brand">Samarqand matematika</p>
          <h1 className="text-xl font-extrabold">{title}</h1>
          {lines.map((l) => (
            <p key={l} className="text-sm text-hint">
              {l}
            </p>
          ))}
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="tap inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-brand px-4 text-sm font-bold text-white print:hidden"
          >
            <Printer size={16} /> Chop etish
          </button>
          {/* T-389: Telegram ichida chop etish oynasi ochilmaydi: PDF yasaladi va botga ham yuboriladi */}
          <button
            type="button"
            onClick={() => exportOffline(t.data, "pdf")}
            className="tap inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-brand px-4 text-sm font-bold text-brand print:hidden"
          >
            <FileDown size={16} /> PDF yuklab olish
          </button>
        </div>
      </div>
      <div className="overflow-x-auto print:overflow-visible">
        <Table t={t.data} />
      </div>
    </main>
  );
}
