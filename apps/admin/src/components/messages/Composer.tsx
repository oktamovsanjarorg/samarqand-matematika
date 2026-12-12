import { MESSAGE_MAX } from "@samarqand/shared";
import { Send } from "lucide-react";
import { useLocalDraft } from "../../lib/draft";
import { useThreadActions } from "../../lib/messages";

/** Javob maydoni: Enter yuboradi, Shift+Enter yangi qator. Yuborilmagan matn shu suhbatda saqlanadi */
export function Composer({ userId }: { userId: string }) {
  const draft = useLocalDraft(`xabar:${userId}`, "");
  const { reply } = useThreadActions(userId);
  const send = () => {
    const text = draft.value.trim();
    if (!text || reply.isPending) return;
    // Yuborilayotganda yozilgan yangi matn o'chib ketmasin
    reply.mutate(text, { onSuccess: () => draft.set((v) => (v.trim() === text ? "" : v)) });
  };
  return (
    <form
      className="shrink-0 space-y-1 border-t border-hint/15 bg-section px-2 py-2 sm:px-4"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      {reply.error && (
        <p role="alert" className="text-sm text-danger">
          {reply.error.message}
        </p>
      )}
      <div className="flex items-end gap-2">
        <textarea
          aria-label="Javob matni"
          placeholder="Xabar yozing…"
          rows={Math.min(6, Math.max(1, draft.value.split("\n").length))}
          maxLength={MESSAGE_MAX}
          value={draft.value}
          onChange={(e) => draft.set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            // Telefonda Enter yangi qator: yuborish tugma bilan
            if (window.matchMedia("(pointer: coarse)").matches) return;
            e.preventDefault();
            send();
          }}
          className="max-h-40 min-h-11 flex-1 resize-none rounded-2xl bg-hint/10 px-4 py-2.5 outline-none placeholder:text-hint"
        />
        <button
          type="submit"
          aria-label="Yuborish"
          disabled={!draft.value.trim() || reply.isPending}
          className="tap grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand text-white disabled:opacity-40"
        >
          <Send size={19} aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
