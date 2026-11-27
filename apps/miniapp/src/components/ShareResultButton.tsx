import { useMutation } from "@tanstack/react-query";
import { Share2 } from "lucide-react";
import { api } from "../lib/api";
import { renderShareCard, type ShareCardData } from "../lib/share-card";

/**
 * T-194: natijani rasm qilib ulashish. Bot rasmni o'quvchining o'z chatiga yuboradi: Telegram ichida
 * yuklab olish va Web Share ishlamaydi, chatdan esa istalgan joyga yuborsa bo'ladi.
 * `card` bosilganda yig'iladi: reyting va ism shu paytdagi holatdan olinadi.
 */
export function ShareResultButton({ card }: { card: () => ShareCardData }) {
  const send = useMutation({
    mutationFn: async () => {
      const jpeg = await renderShareCard(card());
      await api("/me/share-card", { method: "POST", body: jpeg, headers: { "Content-Type": "image/jpeg" } });
    },
  });
  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => send.mutate()}
        disabled={send.isPending}
        className="tap flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand font-semibold text-white disabled:opacity-60"
      >
        <Share2 size={18} aria-hidden /> {send.isPending ? "Yuborilmoqda…" : "Natijani ulashish"}
      </button>
      {send.isSuccess && (
        <p className="text-center text-sm text-success" role="status">
          Rasm botga yuborildi. Chatdan doʻstlaringizga ulashing.
        </p>
      )}
      {send.isError && (
        <p className="text-center text-sm text-danger" role="alert">
          {send.error.message}
        </p>
      )}
    </div>
  );
}
