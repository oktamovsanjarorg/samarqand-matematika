import type { LessonLink, LessonView } from "@samarqand/shared";
import { Block, List, Row } from "@samarqand/ui";
import { Bot, ChevronLeft, ChevronRight, ClipboardCheck, Lock } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

function LinkRow(p: { to: string; state?: unknown; icon: ReactNode; title: string; sub?: ReactNode }) {
  return (
    <Link to={p.to} state={p.state} className="tap block border-t border-line first:border-t-0">
      <List>
        <Row
          icon={p.icon}
          title={p.title}
          sub={p.sub}
          value={<ChevronRight size={18} className="text-hint" aria-hidden />}
        />
      </List>
    </Link>
  );
}

function Neighbor({ l, next }: { l: LessonLink; next?: boolean }) {
  const Icon = l.locked ? Lock : next ? ChevronRight : ChevronLeft;
  return (
    <LinkRow
      to={`/lessons/${l.id}`}
      icon={<Icon size={20} aria-label={l.locked ? "Yopiq" : undefined} />}
      title={`${next ? "Keyingi dars" : "Oldingi dars"}: ${l.title}`}
    />
  );
}

/** Dars oxiri: AI dan so'rash, mavzu testi va qo'shni darslar (T-066, ilova-04) */
export function LessonFooter({ l }: { l: LessonView }) {
  return (
    <Block flush testId="lesson-footer">
      <LinkRow
        to="/tutor"
        state={{ ask: `«${l.title}» darsini tushuntirib ber` }}
        icon={<Bot size={20} aria-hidden />}
        title="Shu darsni AIʼdan soʻrash"
        sub="Dars mavzusi suhbatga qoʻshiladi"
      />
      {l.questionCount > 0 && (
        <LinkRow
          to={`/topics/${l.topicId}/test`}
          icon={<ClipboardCheck size={20} aria-hidden />}
          title={`Mavzu testini ishlash · ${l.questionCount} savol`}
        />
      )}
      {l.prev && <Neighbor l={l.prev} />}
      {l.next && <Neighbor l={l.next} next />}
    </Block>
  );
}
