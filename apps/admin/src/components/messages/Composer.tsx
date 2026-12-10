import { MESSAGE_MAX } from "@samarqand/shared";
import { Send } from "lucide-react";
import { useLocalDraft } from "../../lib/draft";
import { useThreadActions } from "../../lib/messages";
import { Button } from "../ui";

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
      className="space-y-1 border-t border-hint/15 p-3"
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
          placeholder="Javob yozing"
          rows={2}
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
          className="min-h-11 flex-1 resize-none rounded-xl border border-hint/25 bg-section px-3 py-2"
        />
        <Button type="submit" aria-label="Yuborish" busy={reply.isPending} disabled={!draft.value.trim()}>
          <Send size={16} aria-hidden="true" />
        </Button>
      </div>
    </form>
  );
}
