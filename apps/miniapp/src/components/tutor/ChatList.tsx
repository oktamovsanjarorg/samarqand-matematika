import type { MyTutorChatRow } from "@samarqand/shared";
import type { UseQueryResult } from "@tanstack/react-query";
import { formatDay } from "../../lib/me";
import { ErrorState } from "../states";

/** O'quvchining avvalgi erkin suhbatlari (T-354) */
export function ChatList(p: { q: UseQueryResult<MyTutorChatRow[]>; onOpen: (id: string) => void }) {
  if (p.q.isPending) return <div className="skeleton h-32" aria-busy="true" />;
  if (p.q.isError) return <ErrorState message={p.q.error.message} onRetry={() => void p.q.refetch()} />;
  if (!p.q.data.length) return <p className="card text-sm text-hint">Hali suhbat yoʻq</p>;
  return (
    <ul className="card divide-y divide-hint/10 py-1" data-testid="tutor-chats">
      {p.q.data.map((c) => (
        <li key={c.id}>
          <button
            type="button"
            onClick={() => p.onOpen(c.id)}
            className="tap flex min-h-12 w-full items-center justify-between gap-3 text-left"
          >
            <span className="min-w-0 truncate font-semibold">{c.title || "Rasmli savol"}</span>
            <span className="shrink-0 text-xs tabular-nums text-hint">{formatDay(c.lastAt)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
