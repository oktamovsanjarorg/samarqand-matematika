/**
 * T-221: botdan kelgan o'quvchining ismi ustoz qo'lda kiritgan yozuvga o'xshashmi (BR-S10).
 * Faqat taklif uchun: birlashtirishni ustoz tugma bilan tasdiqlaydi.
 */

const CYRILLIC: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "yo",
  ж: "j",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "h",
  ц: "s",
  ч: "ch",
  ш: "sh",
  щ: "sh",
  ъ: "",
  ы: "i",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
  ў: "o",
  қ: "k",
  ғ: "g",
  ҳ: "h",
};

/** Bir xil eshitiladigan yozilishlar bitta shaklga: Xasan/Hasan/Khasan, Qodir/Kodir, Djamshid/Jamshid */
const SOUNDS: [RegExp, string][] = [
  [/kh/g, "h"],
  [/x/g, "h"],
  [/q/g, "k"],
  [/dj/g, "j"],
  [/w/g, "v"],
  [/iy/g, "i"],
  [/^ye/, "e"],
  [/(.)\1+/g, "$1"],
];

/** So'zning solishtirish shakli: kichik harf, lotin, apostrofsiz, tovush bo'yicha soddalashgan */
export function nameWord(word: string): string {
  let s = [...word.toLowerCase()].map((ch) => CYRILLIC[ch] ?? ch).join("");
  s = s.replace(/[^a-z]/g, "");
  for (const [re, to] of SOUNDS) s = s.replace(re, to);
  return s;
}

const words = (name: string) =>
  name
    .split(/[\s-]+/)
    .map(nameWord)
    .filter((w) => w.length >= 2);

function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row.push(Math.min((prev[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + cost));
    }
    prev = row;
  }
  return prev[b.length] ?? 0;
}

/** Ikki so'z o'xshashligi 0..1. Biri ikkinchisining boshi bo'lsa (Sardor/Sardorbek) ham o'xshash */
export function wordSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  const ratio = 1 - editDistance(a, b) / Math.max(a.length, b.length);
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  const prefix = short.length >= 4 && long.startsWith(short) ? 0.85 : 0;
  return Math.max(ratio, prefix);
}

/** Har so'z kamida shuncha o'xshash bo'lishi kerak */
const WORD_MIN = 0.7;
/** Butun ism shundan past bo'lsa taklif qilinmaydi */
export const NAME_MATCH_MIN = 0.8;

/**
 * Ism o'xshashligi 0..1. So'z tartibi ahamiyatsiz (Ism Familiya / Familiya Ism), ortiqcha so'z
 * (otasining ismi, "o'g'li") e'tiborsiz. Qisqa ismning har so'zi uzunidagi alohida so'zga mos
 * kelishi kerak; ikki so'zdan kam bo'lsa 0.
 */
export function nameSimilarity(a: string, b: string): number {
  const [x, y] = [words(a), words(b)];
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  if (short.length < 2) return 0;
  const free = [...long];
  let sum = 0;
  for (const w of short) {
    let best = -1;
    let score = 0;
    free.forEach((v, i) => {
      const s = wordSimilarity(w, v);
      if (s > score) [best, score] = [i, s];
    });
    if (best < 0 || score < WORD_MIN) return 0;
    free.splice(best, 1);
    sum += score;
  }
  return sum / short.length;
}

/** O'xshashlari kamayish tartibida, ko'pi bilan limit ta */
export function similarNames<T extends { fullName: string }>(name: string, pool: T[], limit = 3): T[] {
  return pool
    .map((item) => ({ item, score: nameSimilarity(name, item.fullName) }))
    .filter((m) => m.score >= NAME_MATCH_MIN)
    .sort((p, q) => q.score - p.score)
    .slice(0, limit)
    .map((m) => m.item);
}
