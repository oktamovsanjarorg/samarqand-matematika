import type { TransferFile } from "@samarqand/shared";
import { col, day, time, type Section } from "./transfer-format";
import type { BookSheet } from "./xlsx-book";

/** Faylga ataylab kirmaydiganlar: ustoz "nega yo'q" deb qidirmasin */
const LEFT_OUT =
  "Faylga kirmaydi: parol va kirish kodlari, karta raqami, rasmlarning oʻzi (ular alohida faylda, roʻyxati «Rasmlar» varagʻida), ilovaning ichki sozlamalari va amallar jurnali";

/** T-410: birinchi varaq: har varaqda nechta qator va qaysi kundan qaysi kungacha */
export function summarySheet(f: TransferFile, sections: Section[]): BookSheet {
  const rows = sections.map((s) => {
    const days = s.days.filter((d) => d !== null).sort();
    return [s.name, s.rows.length, days[0] ?? null, days.at(-1) ?? null, s.note ?? null];
  });
  const say = (text: string) => [null, null, null, null, text];
  return {
    name: "Umumiy",
    columns: [
      ...[col("Varaq"), col("Nechta qator", "int"), col("Birinchi sana", "date"), col("Oxirgi sana", "date")],
      col("Izoh", "long"),
    ],
    rows: [
      ...rows,
      say(
        `Fayl ${(day(f.exportedAt) ?? "").split("-").reverse().join(".")} soat ${time(f.exportedAt)} da olingan. Holati «Oʻchirilgan» yozuvlar ilovadan oʻchirilgan, ular hisobga qoʻshilmaydi`,
      ),
      say(LEFT_OUT),
    ],
  };
}
