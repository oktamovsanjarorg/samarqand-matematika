import type { MatchStudent, PhoneMatch, PhoneMatchAnswer } from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UserRound } from "lucide-react";
import { post } from "../../lib/api";

import { ParentHint } from "./ParentHint";

const choice =
  "tap flex w-full items-center gap-3 rounded-xl border border-hint/20 bg-section px-4 py-3 text-left disabled:opacity-50";

function Who({ s }: { s: MatchStudent }) {
  return (
    <span className="block">
      <b>{s.name}</b>
      {s.group && <span className="text-sm text-hint"> · {s.group}</span>}
    </span>
  );
}

/**
 * T-224 (BR-S11): raqam ustoz ro'yxatidagi yozuvga mos keldi. Avtomatik birlashtirilmaydi:
 * o'quvchi "men shuman" deydi, boshqa odam yangi o'quvchi sifatida davom etadi. Ota-ona faqat havola bilan (T-372).
 */
export function MatchStep({ match }: { match: PhoneMatch }) {
  const qc = useQueryClient();
  const send = useMutation({
    mutationFn: (body: PhoneMatchAnswer) => post("/me/phone-match", body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["profile"] }),
  });
  return (
    <div className="space-y-3">
      <p className="text-[15px] font-semibold">Bu raqam ustoz roʻyxatida bor. Siz kimsiz?</p>
      {match.self.map((s) => (
        <button
          key={s.id}
          type="button"
          className={choice}
          disabled={send.isPending}
          onClick={() => send.mutate({ answer: "self", id: s.id })}
        >
          <UserRound size={20} className="shrink-0 text-brand" />
          <span>
            <span className="block text-sm text-hint">Men shu oʻquvchiman</span>
            <Who s={s} />
          </span>
        </button>
      ))}
      <button
        type="button"
        className="tap w-full py-2 text-sm font-semibold text-hint"
        disabled={send.isPending}
        onClick={() => send.mutate({ answer: "none" })}
      >
        Hech biri emas, men yangi oʻquvchiman
      </button>
      <ParentHint />
      {send.error && <p className="text-sm text-danger">{send.error.message}</p>}
    </div>
  );
}
