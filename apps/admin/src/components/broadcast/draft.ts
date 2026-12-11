import { NAME_TAG } from "@samarqand/shared";

/** Yozilayotgan e'lon (T-363) */
export interface Draft {
  text: string;
  photo: string | null;
  appButton: boolean;
}

export const TEMPLATES: { title: string; text: string }[] = [
  {
    title: "Dars vaqti oʻzgardi",
    text: `Assalomu alaykum, ${NAME_TAG}!\n\n**Dars vaqti oʻzgardi.**\nKun: \nSoat: `,
  },
  {
    title: "Dars boʻlmaydi",
    text: `Assalomu alaykum, ${NAME_TAG}!\n\n**Ertaga dars boʻlmaydi.**\nKeyingi dars: `,
  },
  {
    title: "Yigʻilish",
    text: `Assalomu alaykum, ${NAME_TAG}!\n\n**Ota-onalar yigʻilishiga taklif qilamiz.**\nKun: \nSoat: \nManzil: `,
  },
  {
    title: "Bayram tabrigi",
    text: `Hurmatli ${NAME_TAG}!\n\nSizni bayram bilan tabriklaymiz!`,
  },
];

/** Tanlangan matn belgi bilan o'raladi; yana bosilsa belgi olinadi. Bo'shliqlar belgidan tashqarida qoladi */
export function wrap(text: string, from: number, to: number, mark: string) {
  const raw = text.slice(from, to);
  const inner = raw.trim();
  const a = from + (raw.length - raw.trimStart().length);
  const b = a + inner.length;
  const n = mark.length;
  if (inner && text.slice(a - n, a) === mark && text.slice(b, b + n) === mark)
    return { text: text.slice(0, a - n) + inner + text.slice(b + n), from: a - n, to: b - n };
  return { text: `${text.slice(0, a)}${mark}${inner}${mark}${text.slice(b)}`, from: a + n, to: b + n };
}
