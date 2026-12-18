import type { BotInvite } from "@samarqand/shared";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { ShareLink } from "../ShareLink";

const SHARE_TEXT = "Samarqand matematika: darslar, testlar va natijalar. Botga kiring va /start bosing";

export const inviteQuery = queryOptions({
  queryKey: ["invite"],
  queryFn: () => api.get<BotInvite>("/admin/dashboard/invite"),
  staleTime: Infinity,
});

/** O'quvchilarni taklif qilish (T-143): bot havolasi, nusxa olish va Telegramʼda ulashish */
export function InviteCard() {
  const q = useQuery(inviteQuery);
  const link = q.data?.link;
  if (!link) return null;
  return (
    <section
      className="space-y-3 bg-section px-4 py-3.5 md:rounded-block"
      aria-label="Oʻquvchilarni taklif qilish"
      data-testid="invite"
    >
      <div>
        <h2 className="font-bold">Oʻquvchilarni taklif qilish</h2>
        <p className="text-sm text-hint">
          Havolani oʻquvchilarga yuboring: botda /start bosgach, ular «Oʻquvchilar» roʻyxatida paydo boʻladi
        </p>
      </div>
      <ShareLink link={link} text={SHARE_TEXT} testId="invite-link" />
    </section>
  );
}
