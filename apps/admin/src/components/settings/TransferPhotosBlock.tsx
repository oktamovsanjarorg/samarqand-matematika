import { formatSum, type TransferPhotos } from "@samarqand/shared";
import { Block } from "@samarqand/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Images } from "lucide-react";
import { useState } from "react";
import { api, ApiError } from "../../lib/api";
import { tashkentToday } from "../../lib/groups";
import { notify } from "../../lib/notice";
import { saveFile } from "../../lib/send-file";
import { Button, ErrorState } from "../ui";

const KEY = ["transfer-photos"];
const PATH = "/admin/transfer/photos";
const load = () => api.get<TransferPhotos>(PATH);
const megabytes = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024 / 1024))} MB`;

/** Bitta qism: bot yuboradi; bot yubora olmasa (bloklangan) brauzerga yuklanadi. true: botdan ketdi */
async function sendPart({ at }: TransferPhotos, n: number): Promise<boolean> {
  try {
    await api.post(`${PATH}/${n}`, { at, to: "chat" });
    return true;
  } catch (e) {
    if (!(e instanceof ApiError) || e.code !== "BOT_BLOCKED") throw e;
    saveFile(await api.file(`${PATH}/${n}`, { at, to: "file" }), `rasmlar-${tashkentToday()}-${n}.zip`);
    return false;
  }
}

const summary = ({ count, bytes, missing }: TransferPhotos) => {
  if (!count) return "Hali rasm yoʻq.";
  const lost = missing ? ` Shundan ${formatSum(missing)} tasining fayli saqlanmagan.` : "";
  return `AI suhbat, eʼlon va chek rasmlari: ${formatSum(count)} ta, ${megabytes(bytes)}.${lost}`;
};
const arrival = (parts: number) =>
  `Botdagi chatingizga ${parts > 1 ? `${parts} ta fayl boʻlib` : "bitta fayl boʻlib"} keladi.`;

/** Hamma qism ketma-ket: bir vaqtda serverda bitta fayl yasaladi */
function useSendPhotos() {
  const qc = useQueryClient();
  const [step, setStep] = useState("");
  const send = useMutation({
    mutationFn: async () => {
      // Sahifa ochiq turganda rasm qo'shilgan bo'lishi mumkin: ro'yxat bosilgan paytda yangilanadi
      const fresh = await load();
      qc.setQueryData(KEY, fresh);
      let byBot = true;
      for (let n = 1; n <= fresh.parts; n++) {
        setStep(fresh.parts > 1 ? `Yuborilmoqda: ${n} / ${fresh.parts}` : "Yuborilmoqda");
        byBot = (await sendPart(fresh, n)) && byBot;
      }
      return byBot;
    },
    onSuccess: (byBot) =>
      notify(
        byBot
          ? { text: "📩 Rasmlar Telegram'ingizga yuborildi", tone: "success" }
          : { text: "Bot yubora olmadi, rasmlar shu qurilmaga yuklandi", tone: "danger" },
      ),
  });
  return { send, step };
}

/** T-418 (BR-E02): rasmlar Excel'ga sig'maydi, alohida fayllarda keladi; katta bo'lsa bir nechtaga bo'linadi */
export function TransferPhotosBlock() {
  const plan = useQuery({ queryKey: KEY, queryFn: load });
  const { send, step } = useSendPhotos();
  if (plan.error) return <ErrorState message={plan.error.message} onRetry={() => plan.refetch()} />;
  return (
    <Block title="Rasmlar" testId="transfer-photos">
      <div className="space-y-3">
        <p>{plan.data ? summary(plan.data) : "Rasmlar sanalmoqda…"}</p>
        {!!plan.data?.count && (
          <>
            <Button onClick={() => send.mutate()} busy={send.isPending} className="w-full">
              {!send.isPending && <Images size={18} aria-hidden="true" />}
              Rasmlarni yuklab olish
            </Button>
            <p role="status" className="text-sub text-hint">
              {send.isPending ? step : arrival(plan.data.parts)}
            </p>
          </>
        )}
        {send.error && (
          <p role="alert" className="text-sm text-danger">
            {send.error.message}
          </p>
        )}
      </div>
    </Block>
  );
}
