import type { StartTutorInput } from "@samarqand/shared";

type Mode = StartTutorInput["mode"];

/** Javobdan keyin bir bosishda davom etish */
export const FOLLOW_UPS: Record<Mode, string[]> = {
  PRACTICE: ["Soddaroq tushuntir", "Keyingi ishorani ber"],
  REVIEW: ["Soddaroq tushuntir", "Shunga oʻxshash mashq ber"],
  FREE: ["Soddaroq tushuntir", "Misol keltir", "Shunga oʻxshash mashq ber"],
};

/** Bo'sh suhbatdagi taklif qatori: bosilsa `text` darhol yuboriladi */
export interface Starter {
  kind: "lesson" | "practice" | "explain";
  title: string;
  sub: string;
  text: string;
}

/** O'quvchining eng kuchsiz mavzusi (BR-R01) bo'lsa shundan, bo'lmasa umumiy takliflar */
export function starters(weakTopics: string[]): Starter[] {
  const weak = weakTopics[0];
  if (!weak)
    return [
      { kind: "practice", title: "Mashq berish", sub: "Masalan: foizga doir", text: "Foizga doir mashq ber" },
      {
        kind: "explain",
        title: "Qoidani tushuntirish",
        sub: "Masalan: diskriminant nima?",
        text: "Diskriminant nima?",
      },
    ];
  return [
    {
      kind: "practice",
      title: `${weak}: mashq berish`,
      sub: "Eng zaif mavzuingiz",
      text: `${weak}: mashq ber`,
    },
    {
      kind: "explain",
      title: "Qoidani tushuntirish",
      sub: weak,
      text: `${weak}: mavzuni tushuntir`,
    },
  ];
}

/** R-09: darsdan kelingan bo'lsa, o'sha dars haqidagi savol birinchi taklif bo'ladi */
export const lessonStarter = (text: string): Starter => ({
  kind: "lesson",
  title: text,
  sub: "Hozir oʻqigan darsingiz",
  text,
});
