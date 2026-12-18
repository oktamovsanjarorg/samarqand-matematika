import type { AdminStudentRow, OfflinePreview, OfflinePreviewRow } from "@samarqand/shared";
import { Block, Button, List, Row } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../../lib/api";
import { SearchBox } from "../../SearchBox";
import { Foot } from "./Foot";
import type { Paper, Pick } from "./usePaper";

const BY = { phone: "telefon", name: "ism" } as const;

/** Qidiruv so'zi: fayldagi ismning eng uzun bo'lagi (tartib va bosh harf farq qilsa ham topiladi) */
const keyWord = (name: string) =>
  name
    .split(/[\s.]+/)
    .sort((a, b) => b.length - a.length)
    .at(0) ?? "";

function useStudents(q: string) {
  return useQuery({
    queryKey: ["students", "all", q],
    queryFn: () => api.get<AdminStudentRow[]>(`/admin/students?filter=all&q=${encodeURIComponent(q)}`),
    enabled: q.trim().length >= 2,
  });
}

const nameOf = (s: AdminStudentRow) => s.fullName ?? s.telegramName;
const label = (s: AdminStudentRow) => [nameOf(s), s.groupName].filter(Boolean).join(", ");

function Choices(p: { q: string; limit: number; onPick: (v: Pick) => void }) {
  const found = useStudents(p.q);
  return (
    <>
      {found.data?.slice(0, p.limit).map((s) => (
        <Button key={s.id} size="sm" onClick={() => p.onPick({ userId: s.id, name: label(s) })}>
          {label(s)}
        </Button>
      ))}
      {found.data?.length === 0 && <span className="text-sub text-hint">Oʻxshash ism topilmadi</span>}
    </>
  );
}

/** Topilmagan ism: taklif, "Boshqa" (qidiruv) yoki tanlovni bekor qilish */
function Lost(p: { r: OfflinePreviewRow; n: number; pick?: Pick; set: (v: Pick | null) => void }) {
  const { r, pick } = p;
  const [search, setSearch] = useState(false);
  const [q, setQ] = useState("");
  return (
    <Block>
      <div data-testid="offline-row">
        <p className="font-semibold">{r.name}</p>
        <p className="text-sub text-hint">
          Faylda shunday yozilgan, {r.correct}/{p.n}
        </p>
        {pick ? (
          <p className="mt-2 flex flex-wrap items-center gap-2">
            <b className="text-success">{pick.name}</b>
            <Button size="sm" variant="secondary" onClick={() => p.set(null)}>
              Bekor qilish
            </Button>
          </p>
        ) : (
          <div className="mt-2.5 space-y-2">
            {search && (
              <SearchBox
                value={q}
                onChange={setQ}
                placeholder="Ism yoki telefon"
                label={`${r.name}: oʻquvchi`}
              />
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Choices q={search ? q : keyWord(r.name)} limit={search ? 5 : 1} onPick={p.set} />
              {!search && (
                <Button size="sm" variant="secondary" onClick={() => setSearch(true)}>
                  Boshqa
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </Block>
  );
}

function Found({ data, n }: { data: OfflinePreview; n: number }) {
  const rows = data.rows.filter((r) => r.match);
  if (!rows.length) return null;
  return (
    <Block title="Topilganlar" flush>
      <List label="Topilganlar">
        {rows.map((r) => (
          <Row
            key={r.line}
            testId="offline-row"
            title={r.match?.name}
            sub={r.match && `${r.name} (${BY[r.match.by]} boʻyicha), ${r.percent}%`}
            value={`${r.correct}/${n}`}
          />
        ))}
      </List>
    </Block>
  );
}

export function StepNames({ p }: { p: Paper }) {
  const { data, picks, setPicks } = p;
  if (!data) return null;
  const lost = data.rows.filter((r) => !r.match);
  const found = data.rows.length - lost.length;
  const set = (line: number) => (v: Pick | null) =>
    setPicks((old) => {
      const rest = Object.fromEntries(Object.entries(old).filter(([k]) => k !== String(line)));
      return v ? { ...rest, [line]: v } : rest;
    });
  return (
    <div className="flex flex-col gap-2.5" data-testid="offline-preview">
      <Block>
        <p>
          <b>{found} kishi topildi</b>
          {lost.length ? `, ${lost.length} tasi roʻyxatda yoʻq.` : ". Hammasi roʻyxatda."}
        </p>
        <p className="text-sub text-hint">
          {data.format === "omr" ? "Skaner eksporti" : "Q1..Qn jadval"}, {data.questionCount} savol
        </p>
      </Block>
      {lost.map((r) => (
        <Lost key={r.line} r={r} n={data.questionCount} pick={picks[r.line]} set={set(r.line)} />
      ))}
      <Found data={data} n={data.questionCount} />
      <Foot>
        <Button wide onClick={() => p.setStep(3)}>
          Davom etish
        </Button>
      </Foot>
    </div>
  );
}
