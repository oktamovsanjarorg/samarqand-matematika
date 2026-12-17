import type { MyRecommendations, TopicRecommendation } from "@samarqand/shared";
import { Block, List } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, RotateCcw, Target, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import { useMistakes } from "../../lib/me";
import { useAuth } from "../../store/auth";

function LinkRow(p: {
  to: string;
  Icon: LucideIcon;
  title: string;
  value?: ReactNode;
  testId: string;
  children: ReactNode;
}) {
  return (
    <li data-testid={p.testId} className="border-t border-line first:border-t-0">
      <Link to={p.to} className="tap flex min-h-row items-center gap-3 px-4 py-2.5">
        <p.Icon size={22} className="shrink-0 text-brand" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block break-words font-[550]">{p.title}</span>
          <span className="block text-sub text-hint">{p.children}</span>
        </span>
        {p.value}
        <ChevronRight size={18} className="shrink-0 text-hint" aria-hidden />
      </Link>
    </li>
  );
}

function Recommended({ r }: { r: TopicRecommendation }) {
  const skills = r.weakSkills.map((k) => k.replaceAll("-", " ")).join(", ");
  return (
    <LinkRow
      testId="recommendation"
      to={r.lessonId ? `/lessons/${r.lessonId}` : `/topics/${r.topicId}/test`}
      Icon={Target}
      title={r.topicTitle}
      value={<b className="shrink-0 tabular-nums text-danger">{r.percent}%</b>}
    >
      Oxirgi 90 kunda {r.total} ta savoldan {r.correct} tasi toʻgʻri
      {skills && <span className="block">Koʻp xato: {skills}</span>}
    </LinkRow>
  );
}

/** "Nimani takrorlash kerak": kuchsiz mavzular (T-062, BR-R01, faqat faktlar) va "Xatolarim" (T-083) */
export function Review() {
  const isStudent = useAuth((s) => s.user?.role === "STUDENT");
  const rec = useQuery({
    queryKey: ["recommendations"],
    queryFn: () => api<MyRecommendations>("/me/recommendations"),
    enabled: isStudent,
  }).data;
  const mistakes = useMistakes().data ?? [];
  const items = rec?.items ?? [];
  if (!items.length && !mistakes.length) return null;
  const topics = new Set(mistakes.map((m) => m.topicId)).size;
  return (
    <Block flush title="Nimani takrorlash kerak" testId="recommendations">
      <List>
        {items.map((r) => (
          <Recommended key={r.topicId} r={r} />
        ))}
        {mistakes.length > 0 && (
          <LinkRow testId="mistakes-home" to="/mistakes" Icon={RotateCcw} title="Xatolarim">
            {mistakes.length} ta savol, {topics} ta mavzu qayta ishlashni kutyapti
          </LinkRow>
        )}
      </List>
    </Block>
  );
}
