import { MESSAGE_MAX } from "@samarqand/shared";
import { SendHorizontal } from "lucide-react";
import type { RefObject } from "react";
import type { useMessages } from "../../lib/messages";
import { COMPOSER_BAR, COMPOSER_INPUT, SEND_BUTTON } from "../PageScreen";

interface Props {
  send: ReturnType<typeof useMessages>["send"];
  text: string;
  setText: (v: string | ((old: string) => string)) => void;
  input: RefObject<HTMLTextAreaElement>;
}

/** Yozish maydoni ekran pastida turadi; xato bo'lsa matn qoladi */
export function Composer({ send, text, setText, input }: Props) {
  const ready = !!text.trim() && !send.isPending;
  return (
    <form
      className={`${COMPOSER_BAR} space-y-1`}
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        const sent = text;
        send.mutate(sent.trim(), { onSuccess: () => setText((v) => (v === sent ? "" : v)) });
      }}
    >
      {send.error && (
        <p className="text-sub text-danger" role="alert">
          {send.error.message}
        </p>
      )}
      <div className="flex items-end gap-2">
        <textarea
          ref={input}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MESSAGE_MAX}
          rows={1}
          placeholder="Xabar yozing"
          aria-label="Ustozga xabar"
          className={COMPOSER_INPUT}
        />
        <button type="submit" disabled={!ready} aria-label="Yuborish" className={SEND_BUTTON}>
          <SendHorizontal size={20} />
        </button>
      </div>
    </form>
  );
}
