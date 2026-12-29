import { formatQuestionList, type OfflinePreview, type OfflineScoring } from "@samarqand/shared";
import { Block, Button, Chips, Note } from "@samarqand/ui";
import { useState } from "react";
import { fmtScore } from "../../../lib/offline";
import { SectionsField } from "../SectionsField";
import { Foot } from "./Foot";
import type { Paper } from "./usePaper";

const HINTS: Record<OfflineScoring, string> = {
  PLAIN: "Har toʻgʻri javob 1 ball. Ball = toʻgʻri javoblar soni.",
  RASCH: "Qiyin savol koʻproq ball, 75 ballik shkala va daraja (qatnashchi 30 dan kam boʻlsa savollar teng).",
};

function Scoring({ p }: { p: Paper }) {
  return (
    <Block title="Hisoblash" testId="offline-scoring">
      <Chips
        inBlock
        label="Hisoblash"
        options={[
          { value: "PLAIN", label: "Oddiy ball" },
          { value: "RASCH", label: "Milliy sertifikat (Rasch)" },
        ]}
        value={p.scoring ?? ""}
        onChange={(v) => v && p.pickScoring(v)}
      />
      <p className="mt-2 text-sub text-hint">{p.scoring ? HINTS[p.scoring] : "Hisoblash turini tanlang."}</p>
    </Block>
  );
}

function Sections({ p }: { p: Paper }) {
  const [edit, setEdit] = useState(false);
  const s = p.sections;
  const bad = s && "error" in s ? s.error : null;
  const list = s && "list" in s ? s.list : [];
  return (
    <Block
      title="Boʻlimlar"
      action={
        <button
          type="button"
          className="min-h-10 text-sub font-semibold text-link"
          onClick={() => setEdit(!edit)}
        >
          {edit ? "Yopish" : "Oʻzgartirish"}
        </button>
      }
    >
      {edit || bad ? (
        <SectionsField
          value={p.text}
          onChange={p.setText}
          questionCount={p.data?.questionCount ?? 0}
          error={bad}
        />
      ) : (
        <ul className="space-y-1">
          {list.map((x) => (
            <li key={x.title} className="flex justify-between gap-3">
              <span>{x.title}</span>
              <b>{formatQuestionList(x.questions)}</b>
            </li>
          ))}
          {!list.length && (
            <li className="text-sub text-hint">Boʻlim yozilmagan. Keyin ham qoʻshish mumkin.</li>
          )}
        </ul>
      )}
    </Block>
  );
}

/** O'quvchiga boradigan xabar ko'rinishi (birinchi moslangan qator misolida) */
function Preview({ p, data }: { p: Paper; data: OfflinePreview }) {
  const r = data.rows.find((x) => x.match);
  const students = data.rows.filter((x) => x.match || p.picks[x.line]).length;
  const place = r ? data.rows.filter((x) => x.score > r.score).length + 1 : 0;
  return (
    <Block title="Xabar koʻrinishi">
      {r && p.scoring && (
        <Note>
          📝 Offline test <b>{p.head.title}</b> natijasi: {fmtScore(r.score)}/{data.scaleMax},{" "}
          {data.rows.length} kishidan {place}-oʻrin
          {p.scoring === "RASCH" && !data.calibrated && ". Bu dastlabki natija."}
        </Note>
      )}
      <p className="mt-2 text-sub text-hint">
        {students} oʻquvchi va ularning ulangan ota-onalariga shunday boradi.
      </p>
    </Block>
  );
}

export function StepPublish({ p }: { p: Paper }) {
  const ok = !!p.scoring && !!p.sections && "list" in p.sections && !p.preview.isPending;
  if (!p.data) return null;
  return (
    <>
      <Scoring p={p} />
      <Sections p={p} />
      <Preview p={p} data={p.data} />
      <Foot>
        <Button wide onClick={() => p.submit(true)} disabled={!ok || p.save.isPending}>
          Eʼlon qilish va yuborish
        </Button>
        <Button wide variant="secondary" onClick={() => p.submit(false)} disabled={!ok || p.save.isPending}>
          Hozircha faqat saqlash
        </Button>
        {p.save.error && (
          <p className="text-sub text-danger" role="alert">
            {p.save.error.message}
          </p>
        )}
      </Foot>
    </>
  );
}
