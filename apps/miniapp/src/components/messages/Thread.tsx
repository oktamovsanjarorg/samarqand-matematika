import { byDay, messageTime, type MessageView } from "@samarqand/shared";
import { cx } from "@samarqand/ui";
import { useEffect, useRef } from "react";

function Bubble({ m }: { m: MessageView }) {
  const mine = m.direction === "IN";
  return (
    <li
      className={cx(
        "w-fit max-w-[85%] rounded-2xl px-3 py-2",
        mine ? "ml-auto rounded-br-md bg-chat-out" : "rounded-bl-md bg-chat-in",
      )}
    >
      {!mine && <span className="sr-only">Ustoz: </span>}
      <span className="block whitespace-pre-wrap break-words">{m.text}</span>
      <span className="block text-right text-nav font-normal text-chat-meta">{messageTime(m.createdAt)}</span>
    </li>
  );
}

/** Ustoz bilan suhbat: kunlarga bo'lingan, oxiridan ochiladi */
export function Thread({ list }: { list: MessageView[] }) {
  const end = useRef<HTMLDivElement>(null);
  const lastId = list.at(-1)?.id;
  // Ochilganda va yangi xabarda oxiriga
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [lastId]);
  return (
    <div
      className="chat-wall -mb-2.5 flex flex-1 flex-col justify-end gap-3 px-3 pt-2.5"
      role="log"
      aria-label="Xabarlar"
      data-testid="messages"
    >
      {byDay(list, Date.now()).map((d) => (
        <section key={d.day} aria-label={d.day} className="space-y-2">
          <p className="text-center text-cap text-text/80">{d.day}</p>
          <ul className="space-y-2">
            {d.items.map((m) => (
              <Bubble key={m.id} m={m} />
            ))}
          </ul>
        </section>
      ))}
      <div ref={end} className="h-0.5 scroll-mb-28" />
    </div>
  );
}
