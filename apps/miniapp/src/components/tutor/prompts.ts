import type { StartTutorInput } from "@samarqand/shared";

type Mode = StartTutorInput["mode"];

/** Javobdan keyin bir bosishda davom etish */
export const FOLLOW_UPS: Record<Mode, string[]> = {
  PRACTICE: ["Soddaroq tushuntir", "Keyingi ishorani ber"],
  REVIEW: ["Soddaroq tushuntir", "Shunga oʻxshash mashq ber"],
  FREE: ["Soddaroq tushuntir", "Misol keltir", "Shunga oʻxshash mashq ber"],
};

const COMMON = ["Kvadrat tenglama qanday yechiladi?", "Foizga doir mashq ber", "Logarifm nima?"];
const MAX_WEAK = 2;

/** Bo'sh suhbatdagi takliflar: avval o'quvchining kuchsiz mavzulari (BR-R01), bo'lmasa umumiy savollar */
export function starters(weakTopics: string[]): string[] {
  if (!weakTopics.length) return COMMON;
  return weakTopics.slice(0, MAX_WEAK).flatMap((t) => [`${t}: mavzuni tushuntir`, `${t}: mashq ber`]);
}
