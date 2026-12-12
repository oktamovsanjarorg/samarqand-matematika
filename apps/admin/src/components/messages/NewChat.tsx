import type { ThreadPerson } from "@samarqand/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import { whoIs } from "./ThreadList";
import { TgAvatar } from "./tg";

/**
 * T-383: "Yangi xabar" (Telegram va ona tili loyihasidagidek): botdagi istalgan o'quvchi yoki ota-onani
 * topib, u bilan suhbat ochiladi. Chap panelning o'rnida ochiladi
 */
export function NewChat({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState("");
  const q = useDeferredValue(text.trim());
  const found = useQuery({
    queryKey: ["message-people", q],
    queryFn: () => api.get<ThreadPerson[]>(`/admin/messages/people?q=${encodeURIComponent(q)}`),
    enabled: q.length >= 2,
    placeholderData: keepPreviousData,
  });
  const rows = q.length >= 2 ? (found.data ?? []) : [];
  return (
    <div className="flex h-full min-h-0 flex-col bg-section" data-testid="new-chat">
      <div className="flex items-center gap-2 px-2 pb-2 pt-3">
        <button
          type="button"
          onClick={onClose}
          aria-label="Suhbatlarga qaytish"
          className="tap grid h-10 w-10 shrink-0 place-items-center rounded-full text-hint hover:bg-hint/10"
        >
          <ArrowLeft size={20} />
        </button>
        <h2 className="font-semibold">Yangi xabar</h2>
      </div>
      <div className="px-3 pb-2">
        <input
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Kimga"
          placeholder="Ism, farzand ismi yoki telefon"
          className="h-10 w-full rounded-full bg-hint/10 px-4 text-[15px] outline-none placeholder:text-hint"
        />
      </div>
      {q.length < 2 && (
        <p className="px-4 py-3 text-sm text-hint">Botga kirgan oʻquvchi yoki ota-onani qidiring.</p>
      )}
      {q.length >= 2 && found.data?.length === 0 && (
        <p className="px-4 py-3 text-sm text-hint">Topilmadi. Bu odam botga kirmagan boʻlishi mumkin.</p>
      )}
      <ul className="min-h-0 flex-1 overflow-y-auto" aria-label="Topilganlar">
        {rows.map((p) => (
          <li key={p.userId}>
            <Link
              to={`/messages/${p.userId}`}
              onClick={onClose}
              className="flex items-center gap-3 px-3 py-2 hover:bg-hint/10"
            >
              <TgAvatar id={p.userId} name={p.name} size={44} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{p.name}</span>
                <span className="block truncate text-xs text-hint">{whoIs(p)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
