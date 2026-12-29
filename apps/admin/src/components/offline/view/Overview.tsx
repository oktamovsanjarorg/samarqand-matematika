import type { AdminOfflineTestDetail } from "@samarqand/shared";
import { Block, Button, Hero, Note } from "@samarqand/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../../lib/api";
import { fmtScore } from "../../../lib/offline";
import { Counts, SectionAverages, weakNote } from "../TestStats";
import { SectionsEditor } from "../SectionsEditor";
import { signed, type Previous } from "./usePrevious";
import { Tools } from "./Tools";

/** T-264: e'lon qilish natijani o'quvchi va ota-onaga ochadi va xabar yuboradi; keyin moslanganlarga xabar */
function Publish({ t }: { t: AdminOfflineTestDetail }) {
  const qc = useQueryClient();
  const waiting = t.rows.filter((r) => r.userId && !r.notifiedAt).length;
  const send = useMutation({
    mutationFn: () => api.post<{ students: number; parents: number }>(`/admin/offline-tests/${t.id}/publish`),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["offline"] }),
  });
  if (t.publishedAt && !waiting && !send.data) return null;
  return (
    <Block>
      {!t.publishedAt && (
        <div data-testid="offline-unpublished" className="mb-2.5">
          <Note tone="warn">
            Natijalar eʼlon qilinmagan: oʻquvchi va ota-ona hali koʻrmaydi. Tekshirib boʻlgach «Eʼlon
            qilish»ni bosing.
          </Note>
        </div>
      )}
      <Button wide onClick={() => send.mutate()} disabled={send.isPending || (!!t.publishedAt && !waiting)}>
        {t.publishedAt ? `Xabar yuborish (${waiting})` : "Eʼlon qilish"}
      </Button>
      {send.data && (
        <p className="mt-2 text-sub text-success" role="status">
          Yuborildi: {send.data.students} oʻquvchi, {send.data.parents} ota-ona
        </p>
      )}
      {send.error && <p className="mt-2 text-sub text-danger">{send.error.message}</p>}
    </Block>
  );
}

function Score({ t, prev }: { t: AdminOfflineTestDetail; prev?: Previous }) {
  const compare =
    prev?.avgDiff != null && signed(prev.avgDiff)
      ? `, ${prev.title}dan ${fmtScore(Math.abs(prev.avgDiff))} ball ${prev.avgDiff > 0 ? "yuqori" : "past"}`
      : "";
  const sub =
    t.scoring === "PLAIN"
      ? "Oddiy hisob: har toʻgʻri javob 1 ball"
      : `Milliy sertifikat (Rasch), ${t.scaleMax} ballik shkala${t.rasch.calibrated ? "" : ", dastlabki ball"}`;
  return (
    <Hero
      testId="offline-tiles"
      label={t.scoring === "PLAIN" ? "Oʻrtacha ball (oddiy)" : "Oʻrtacha ball (Rasch)"}
      value={
        t.avgScore === null
          ? "—"
          : `${fmtScore(t.avgScore)} / ${t.scoring === "PLAIN" ? t.questionCount : t.scaleMax}`
      }
    >
      <p>
        {t.count} qatnashchi{compare}
      </p>
      <p className="text-sub text-white/85">
        {sub}
        {t.stats.median === null ? "" : ` · mediana ${fmtScore(t.stats.median)}%`}
        {t.avgPercent === null ? "" : ` · oʻrtacha ${fmtScore(t.avgPercent)}%`}
      </p>
    </Hero>
  );
}

function Sections({ t }: { t: AdminOfflineTestDetail }) {
  const [edit, setEdit] = useState(false);
  const note = weakNote(t);
  return (
    <Block
      title="Boʻlimlar"
      action={
        <button
          type="button"
          className="min-h-10 text-sub font-semibold text-link"
          onClick={() => setEdit(!edit)}
        >
          {edit ? "Yopish" : t.sections.length ? "Oʻzgartirish" : "Yozish"}
        </button>
      }
    >
      {edit ? (
        <SectionsEditor t={t} onDone={() => setEdit(false)} />
      ) : t.sections.length ? (
        <>
          <SectionAverages t={t} />
          {note && (
            <div className="mt-3">
              <Note>{note}</Note>
            </div>
          )}
        </>
      ) : (
        <p className="text-hint">Fan boʻlimlari yozilmagan: har boʻlim boʻyicha natija chiqmaydi.</p>
      )}
    </Block>
  );
}

/** panel-16, "Umumiy": o'rtacha ball, bo'limlar, taqsimot va ishlar (xabar, rasm, yuklab olish) */
export function Overview({ t, prev }: { t: AdminOfflineTestDetail; prev?: Previous }) {
  return (
    <>
      <Publish t={t} />
      <Score t={t} prev={prev} />
      <Sections t={t} />
      {/* T-310: oddiy hisobda daraja yo'q */}
      {t.scoring === "RASCH" && (
        <Counts title="Darajalar" items={t.stats.grades.map((g) => ({ label: g.label, value: g.count }))} />
      )}
      <Counts
        title="Foiz taqsimoti"
        items={t.stats.buckets.map((b) => ({ label: b.label, value: b.count }))}
      />
      <Tools t={t} />
    </>
  );
}
