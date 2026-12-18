import { byDay, messageTime, type MyTutorChatRow } from "@samarqand/shared";
import { Block, List, Row, Skeleton } from "@samarqand/ui";
import type { UseQueryResult } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { ErrorState } from "../states";

/** "Bugun 18:02", "Kecha 20:15" yoki sana */
function when(c: MyTutorChatRow): string {
  const day = byDay([{ createdAt: c.lastAt }], Date.now())[0]?.day ?? "";
  return day === "Bugun" || day === "Kecha" ? `${day} ${messageTime(c.lastAt)}` : day;
}

/** O'quvchining avvalgi erkin suhbatlari (T-354) */
export function ChatList(p: { q: UseQueryResult<MyTutorChatRow[]>; onOpen: (id: string) => void }) {
  if (p.q.isPending) return <Skeleton className="mx-4 h-32" />;
  if (p.q.isError) return <ErrorState message={p.q.error.message} onRetry={() => void p.q.refetch()} />;
  if (!p.q.data.length) return <p className="px-4 text-sub text-hint">Hali suhbat yoʻq</p>;
  return (
    <Block flush testId="tutor-chats">
      <List>
        {p.q.data.map((c) => (
          <Row
            key={c.id}
            title={<span className="line-clamp-2 break-words">{c.title || "Rasmli savol"}</span>}
            sub={when(c)}
            value={<ChevronRight size={18} className="text-hint" aria-hidden />}
            onClick={() => p.onOpen(c.id)}
          />
        ))}
      </List>
    </Block>
  );
}
