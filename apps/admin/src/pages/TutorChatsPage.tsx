import { matchesSearch, TUTOR_MODES, type TutorMode } from "@samarqand/shared";
import { Avatar, Chips } from "@samarqand/ui";
import { useState } from "react";
import { MathText } from "../components/MathText";
import { LinkRow } from "../components/today/LinkRow";
import { EmptyState, ErrorState, SkeletonList } from "../components/ui";
import { SearchBox } from "../components/SearchBox";
import { ListBar } from "../components/SortMenu";
import { useSort } from "../lib/sort";
import { CHAT_SORTS } from "../lib/sorts";
import { MODE_LABELS, useTutorChats } from "../lib/tutor";

const stamp = (iso: string) =>
  new Date(iso).toLocaleString("uz-UZ", {
    timeZone: "Asia/Tashkent",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

const MODES = [
  { value: "ALL" as const, label: "Hammasi" },
  ...TUTOR_MODES.map((value) => ({ value, label: MODE_LABELS[value] })),
];

/** O'quvchilarning AI yordamchi bilan suhbatlari (BR-T04): oxirgi faollik bo'yicha */
export function TutorChatsPage() {
  const [mode, setMode] = useState<TutorMode | null>(null);
  const q = useTutorChats(mode);
  const [text, setText] = useState("");
  const sort = useSort("ai-chats", CHAT_SORTS);
  const rows = sort.apply(q.data ?? []).filter((c) => matchesSearch([c.student.name, c.question], text));
  return (
    <div className="flex flex-col gap-2.5">
      <Chips
        label="Suhbat turi"
        options={MODES}
        value={mode ?? "ALL"}
        onChange={(v) => setMode(v === "ALL" ? null : v)}
      />
      <div className="px-4 md:px-0">
        <ListBar sort={sort}>
          <SearchBox value={text} onChange={setText} placeholder="Oʻquvchi ismi yoki savol" />
        </ListBar>
      </div>
      {q.isPending && <SkeletonList />}
      {q.isError && <ErrorState message={q.error.message} onRetry={() => q.refetch()} />}
      {q.data?.length === 0 && (
        <EmptyState title="Suhbatlar yoʻq" hint="Oʻquvchi yordamchiga yozganda shu yerda chiqadi" />
      )}
      {rows.length > 0 && (
        <ul className="bg-section md:rounded-block">
          {rows.map((c) => (
            <LinkRow
              key={c.id}
              testId="tutor-chat-row"
              to={`/ai/chats/${c.id}`}
              icon={<Avatar id={c.student.userId} name={c.student.name} />}
              title={c.student.name}
              sub={
                <>
                  {c.question && <MathText text={c.question} className="line-clamp-1" />}
                  {MODE_LABELS[c.mode]} · {c.asked} ta savol
                </>
              }
              value={<span className="text-cap text-hint">{stamp(c.lastAt)}</span>}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
