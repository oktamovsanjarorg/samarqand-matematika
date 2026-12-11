import { byDay, MESSAGE_MAX, messageTime, type MessageView } from "@samarqand/shared";
import { SendHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ErrorState } from "../components/states";
import { useMessages } from "../lib/messages";
import { useAuth } from "../store/auth";

function Bubble({ m }: { m: MessageView }) {
  const mine = m.direction === "IN";
  return (
    <li className={`flex flex-col gap-0.5 ${mine ? "items-end" : "items-start"}`}>
      <p
        className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 ${mine ? "rounded-br-md bg-brand text-white" : "rounded-bl-md bg-hint/10"}`}
      >
        {m.text}
      </p>
      <p className="text-xs text-hint">
        {!mine && "Ustoz · "}
        {messageTime(m.createdAt)}
      </p>
    </li>
  );
}

function Messages({ list }: { list: MessageView[] }) {
  const end = useRef<HTMLDivElement>(null);
  const lastId = list.at(-1)?.id;
  // Ochilganda va yangi xabarda oxiriga
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [lastId]);
  return (
    <div className="space-y-4" role="log" aria-label="Xabarlar" data-testid="messages">
      {byDay(list, Date.now()).map((d) => (
        <section key={d.day} aria-label={d.day} className="space-y-2">
          <p className="text-center text-xs font-semibold text-hint">{d.day}</p>
          <ul className="space-y-2">
            {d.items.map((m) => (
              <Bubble key={m.id} m={m} />
            ))}
          </ul>
        </section>
      ))}
      <div ref={end} className="scroll-mb-28" />
    </div>
  );
}

/** Yozish maydoni ekran pastida turadi; xato bo'lsa matn qoladi */
function Composer({ send }: { send: ReturnType<typeof useMessages>["send"] }) {
  const [text, setText] = useState("");
  const ready = !!text.trim() && !send.isPending;
  return (
    <form
      className="sticky -bottom-4 -mx-4 -mb-4 mt-auto space-y-1 bg-surface px-4 py-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        const sent = text;
        send.mutate(sent.trim(), { onSuccess: () => setText((v) => (v === sent ? "" : v)) });
      }}
    >
      {send.error && (
        <p className="text-sm text-danger" role="alert">
          {send.error.message}
        </p>
      )}
      <div className="flex items-end gap-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MESSAGE_MAX}
          rows={2}
          placeholder="Xabaringizni yozing"
          aria-label="Ustozga xabar"
          className="min-h-11 flex-1 resize-none rounded-xl border border-hint/25 bg-section px-3 py-2 text-[15px]"
        />
        <button
          type="submit"
          disabled={!ready}
          aria-label="Yuborish"
          className="tap grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand text-white disabled:opacity-50"
        >
          <SendHorizontal size={20} />
        </button>
      </div>
    </form>
  );
}

/** Ustozga yozish (T-360, BR-X01): botdagi yozishma bilan bitta suhbat */
export function MessagesPage() {
  const { list, send } = useMessages();
  const user = useAuth((s) => s.user);
  const intro =
    user?.role === "PARENT"
      ? "Farzandingiz haqida savolingiz yoki xabaringizni yozing. Ustoz javobi shu yerga va botga keladi."
      : "Dars, guruh yoki toʻlov haqida savolingni yoz. Ustoz javobi shu yerga va botga keladi.";
  return (
    <div className="flex min-h-full flex-col gap-3">
      <h1 className="text-xl font-extrabold">Ustozga yozish</h1>
      {list.data?.length === 0 && <p className="text-sm text-hint">{intro}</p>}
      {list.isPending && <div className="skeleton h-24" aria-busy="true" />}
      {list.isError && !list.data && (
        <ErrorState message={list.error.message} onRetry={() => void list.refetch()} />
      )}
      {!!list.data?.length && <Messages list={list.data} />}
      {user?.staffView ? (
        <p className="mt-auto text-sm text-hint">Koʻrish rejimida xabar yuborilmaydi.</p>
      ) : (
        <Composer send={send} />
      )}
    </div>
  );
}
