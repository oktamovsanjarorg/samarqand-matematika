import type { MockResult, MyProfile, Ranking, WeeklyResult } from "@samarqand/shared";
import type { QueryClient } from "@tanstack/react-query";
import type { ShareCardData } from "./share-card";

/** T-194: kartadagi ism (profil keshidan) */
const nameOf = (qc: QueryClient) => qc.getQueryData<MyProfile>(["profile"])?.fullName ?? "";

/** Haftalik natija kartasi: o'rin reyting keshidan (natija sahifasida RankingCard uni yuklaydi) */
export function weeklyCard(qc: QueryClient, r: WeeklyResult): ShareCardData {
  const rank = qc.getQueryData<Ranking>(["ranking", `/weekly/${r.weeklyTestId}/ranking`]);
  return {
    kicker: "Haftalik test",
    title: r.title,
    big: `${r.score}/${r.total}`,
    sub: rank?.me ? `${rank.me.place}-oʻrin · ${rank.participants} ishtirokchi` : "ball",
    name: nameOf(qc),
  };
}

export function mockCard(qc: QueryClient, r: MockResult): ShareCardData {
  return {
    kicker: "Mock imtihon",
    title: r.title,
    big: `${r.scaled}/${r.scaleMax}`,
    sub: r.grade ? `Daraja: ${r.grade}` : "ball",
    name: nameOf(qc),
  };
}

/** Tez va qog'ozdagi test kartasi: ball va o'rin tayyor holda keladi */
export function simpleCard(
  qc: QueryClient,
  c: Pick<ShareCardData, "kicker" | "title" | "big" | "sub">,
): ShareCardData {
  return { ...c, name: nameOf(qc) };
}
