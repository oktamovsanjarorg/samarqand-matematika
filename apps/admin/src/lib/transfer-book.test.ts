import { TRANSFER_FORMAT, transferCounts, transferFile, type TransferFile } from "@samarqand/shared";
import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { transferSheets } from "./transfer-book";
import type { XlsxCell } from "./xlsx";
import { dateSerial, writeBook } from "./xlsx-book";

const at = "2026-12-01T20:00:00+00:00";
const person = { telegramId: null, firstName: "Ali", lastName: null, username: null, phone: null };
const student = (id: string, x: Partial<TransferFile["students"][number]> = {}) => ({
  ...{ id, ...person, isBlocked: false, fullName: id, accepted: true, access: "AUTO" as const },
  ...{ groupId: null, lastGroup: null, joinedAt: null, discountPct: null, discountUzs: null, createdAt: at },
  ...x,
});
const mark = (studentId: string, date: string, x: Partial<TransferFile["attendance"][number]> = {}) => ({
  ...{ studentId, groupId: "g1", date, status: "PRESENT" as const, homework: null, note: null },
  ...x,
});
const file: TransferFile = {
  ...{ format: TRANSFER_FORMAT, exportedAt: at, planPriceUzs: 500_000 },
  groups: [
    { id: "g0", name: "Bahorgi", schedule: null, priceUzs: 300_000, isActive: false, createdAt: at },
    { id: "g1", name: "1-guruh", schedule: "Dushanba 14:00", priceUzs: null, isActive: true, createdAt: at },
  ],
  students: [
    student("Vali", {
      groupId: "g1",
      joinedAt: at,
      telegramId: "99",
      phone: "+998901234567",
      access: "FREE",
    }),
    student("Anvar", { groupId: "g1", discountPct: 10, isBlocked: true, lastName: "Aliyev", username: "a" }),
    student("Arxiv", { groupId: "g0", access: "CLOSED", discountUzs: 50_000 }),
    student("Chiqqan", { lastGroup: { id: "yoq", name: "Yozgi & <guruh>" } }),
    student("Notanish", { phone: "+79001234567" }),
    student("Begona", { accepted: false }),
  ],
  parents: [
    { ...person, id: "p1", studentId: "Vali", telegramId: "77", phone: "+998911234567", username: "ota" },
  ],
  payments: [
    {
      ...{ id: "t1", studentId: "Notanish", amount: 500_000, method: "CARD", paidAt: at },
      ...{ startsAt: at, endsAt: "2027-01-01T19:00:00+00:00" },
    },
    { id: "t2", studentId: "Vali", amount: 1, method: "CASH", paidAt: at, startsAt: null, endsAt: null },
  ],
  attendance: [
    mark("Vali", "2026-12-07", { status: "ABSENT", note: "Kasal" }),
    mark("Anvar", "2026-12-09", { status: "LATE", homework: "PARTIAL" }),
    mark("Anvar", "2026-12-07", { homework: "DONE" }),
    mark("Arxiv", "2026-12-07", { groupId: "g0", homework: "NOT_DONE" }),
  ],
  results: [{ id: "r1", studentId: "Vali", title: "Sinov", date: "2026-12-08", correct: 1, questions: 4 }],
};

const sheets = transferSheets(file);
/** Varaqni ustun nomi bo'yicha o'qiydi: faylni qabul qiladigan dastur ham shunday o'qiydi */
function read(name: string): Record<string, XlsxCell>[] {
  const sheet = sheets.find((s) => s.name === name);
  if (!sheet) throw new Error(`${name} varagʻi yoʻq`);
  return sheet.rows.map((r) => Object.fromEntries(sheet.columns.map((c, x) => [c.title, r[x] ?? null])));
}
const back = <T extends string>(map: Record<string, T>, v: XlsxCell | undefined) => map[String(v)] ?? null;

function readStudent(r: Record<string, XlsxCell>) {
  const { id, telegramId, firstName, lastName, username, phone, groupId, joinedAt, createdAt } = r;
  return {
    ...{ id, telegramId, firstName, lastName, username, phone, groupId, joinedAt, createdAt },
    ...{ isBlocked: r.isBlocked === "ha", accepted: r.accepted === "ha", fullName: r["Ism-familiya"] },
    access: back({ Oddiy: "AUTO", Bepul: "FREE", Yopilgan: "CLOSED" }, r["Kirishi"]),
    lastGroup: r.lastGroupId ? { id: r.lastGroupId, name: r["Guruh"] } : null,
    ...{ discountPct: r["Chegirma, %"], discountUzs: r["Chegirma, soʻm"] },
  };
}

/** Excel'dan qayta yig'ilgan ma'lumot */
function rebuilt() {
  const shape = Object.fromEntries(read("_shakl").map((r) => [String(r.kalit), r.qiymat ?? null]));
  const status = { Keldi: "PRESENT", Kechikdi: "LATE", Kelmadi: "ABSENT" };
  const homework = { Bajarilgan: "DONE", "Chala bajarilgan": "PARTIAL", Bajarilmagan: "NOT_DONE" };
  return transferFile.parse({
    ...shape,
    groups: read("Guruhlar").map((r) => ({
      ...{ id: r.id, name: r["Guruh"], schedule: r["Dars vaqti"], createdAt: r.createdAt },
      priceUzs: r.narx_manbai === "tarif" ? null : r["Oylik narxi, soʻm"],
      isActive: r["Holati"] === "Faol",
    })),
    students: [...read("Oʻquvchilar"), ...read("Qoʻshimcha")].map(readStudent),
    parents: read("Ota-onalar"),
    payments: read("Toʻlovlar").map((r) => ({
      ...r,
      ...{ amount: r["Summa, soʻm"], method: back({ Naqd: "CASH", Karta: "CARD" }, r["Turi"]) },
    })),
    attendance: read("Davomat").map((r) => ({
      ...{ studentId: r.studentId, groupId: r.groupId, date: r["Sana"], note: r["Izoh"] },
      ...{ status: back(status, r["Davomat"]), homework: back(homework, r["Uy vazifasi"]) },
    })),
    results: read("Test natijalari").map((r) => ({
      ...{ id: r.id, studentId: r.studentId, title: r["Test"], date: r["Sana"] },
      ...{ correct: r["Toʻgʻri javob"], questions: r["Savollar soni"] },
    })),
  });
}
const sorted = (f: TransferFile) =>
  Object.fromEntries(
    Object.entries(f).map(([k, v]) => [k, Array.isArray(v) ? v.map((x) => JSON.stringify(x)).sort() : v]),
  );

describe("T-409 maʼlumotlar Excel'i (BR-E01)", () => {
  it("BR-E01: hech narsa yoʻqolmaydi: varaqlardan aynan shu maʼlumot qayta yigʻiladi", () => {
    expect(sorted(rebuilt())).toEqual(sorted(transferFile.parse(file)));
  });

  it("BR-E01: arxiv va tugatganlar holati va oxirgi guruhi bilan, sonlar sahifadagidek", () => {
    const rows = read("Oʻquvchilar").map((r) => [r["Ism-familiya"], r["Guruh"], r["Holati"]]);
    expect(rows).toEqual([
      ["Anvar", "1-guruh", "Oʻqiyapti"],
      ["Vali", "1-guruh", "Oʻqiyapti"],
      ["Arxiv", "Bahorgi", "Guruh arxivda"],
      ["Notanish", "Saqlanmagan", "Tugatgan"],
      ["Chiqqan", "Yozgi & <guruh>", "Tugatgan"],
    ]);
    const phones = read("Oʻquvchilar").flatMap((r) => r["Telefon"] ?? []);
    expect(phones).toEqual(["+998 90 123 45 67", "+79001234567"]);
    const counts = transferCounts(file);
    expect([counts.students, counts.finished]).toEqual([rows.length, 3]);
    expect(read("Qoʻshimcha").map((r) => r["Holati"])).toEqual(["Qabul qilinmagan"]);
    expect(read("Guruhlar").map((r) => [r["Guruh"], r["Holati"], r["Oʻqiyapti"], r["Tugatgan"]])).toEqual([
      ["1-guruh", "Faol", 2, 0],
      ["Bahorgi", "Arxivda", 0, 1],
    ]);
  });

  it("davomat guruh, oʻquvchi, sana tartibida; kun Toshkent boʻyicha", () => {
    expect(read("Davomat").map((r) => [r["Guruh"], r["Oʻquvchi"], r["Sana"], r["Davomat"]])).toEqual([
      ["1-guruh", "Anvar", "2026-12-07", "Keldi"],
      ["1-guruh", "Anvar", "2026-12-09", "Kechikdi"],
      ["1-guruh", "Vali", "2026-12-07", "Kelmadi"],
      ["Bahorgi", "Arxiv", "2026-12-07", "Keldi"],
    ]);
    expect(read("Toʻlovlar")[0]?.["Toʻlangan kun"]).toBe("2026-12-02");
  });

  it("texnik ustun va varaqlar yashirin, tepa qator qotirilgan, filtr bor, sana haqiqiy sana", () => {
    const zip = unzipSync(writeBook(sheets));
    const xml = (path: string) => strFromU8(zip[path] ?? new Uint8Array());
    const hidden = [...xml("xl/workbook.xml").matchAll(/<sheet name="([^"]+)"[^>]* state="hidden"/g)];
    expect(hidden.map((m) => m[1])).toEqual(["Qoʻshimcha", "_shakl"]);
    sheets.forEach((s, i) => {
      const sheet = xml(`xl/worksheets/sheet${i + 1}.xml`);
      expect(sheet).toContain('ySplit="1" topLeftCell="A2"');
      expect(sheet).toContain('<autoFilter ref="A1:');
      expect(sheet.match(/ hidden="1"/g)?.length ?? 0).toBe(s.columns.filter((c) => c.hidden).length);
      const firstHidden = s.columns.findIndex((c) => c.hidden);
      if (firstHidden >= 0) expect(s.columns.slice(firstHidden).every((c) => c.hidden)).toBe(true);
    });
    expect(dateSerial("2026-12-07")).toBe(46_363);
    expect(xml("xl/worksheets/sheet4.xml")).toContain('<c r="C2" s="4"><v>46363</v></c>');
    expect(xml("xl/worksheets/sheet2.xml")).toContain("Yozgi &amp; &lt;guruh&gt;");
  });
});
