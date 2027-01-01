import { TRANSFER_FORMAT, transferCounts, transferFile, type TransferFile } from "@samarqand/shared";
import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { transferSheets } from "./transfer-book";
import { rebuiltTests, testParts } from "./transfer-book.fixture";
import type { XlsxCell } from "./xlsx";
import { dateSerial, fit, writeBook } from "./xlsx-book";

const at = "2026-12-01T20:00:00+00:00";
const person = { telegramId: null, firstName: "Ali", lastName: null, username: null, phone: null };
const account = {
  ...{ role: "STUDENT" as const, permissions: [] as string[], salaryUzs: null, isBlocked: false },
  ...{ blockedReason: null, lastSeenAt: null, registeredAt: at },
};
const student = (id: string, x: Partial<TransferFile["students"][number]> = {}) => ({
  ...{ id, ...person, ...account, fullName: id, accepted: true, access: "AUTO" as const },
  ...{ groupId: null, lastGroup: null, joinedAt: null, discountPct: null, discountUzs: null, createdAt: at },
  ...{ acceptedAt: null, acceptedBy: null, parentPhones: [], deletedAt: null },
  ...x,
});
const mark = (studentId: string, date: string, x: Partial<TransferFile["attendance"][number]> = {}) => ({
  ...{ studentId, groupId: "g1", date, status: "PRESENT" as const, homework: null, note: null },
  ...{ markedBy: null, deletedAt: null },
  ...x,
});
const group = (id: string, name: string, x: Partial<TransferFile["groups"][number]> = {}) => ({
  ...{ id, name, schedule: null, priceUzs: null, isActive: true, createdAt: at },
  ...{ billingMode: null, billingDay: null, termEndsAt: null, deletedAt: null },
  ...x,
});
const pay = (id: string, studentId: string, x: Partial<TransferFile["payments"][number]> = {}) => ({
  ...{ id, studentId, amount: 1, method: "CASH" as const, paidAt: at, startsAt: null, endsAt: null },
  ...{ status: "APPROVED" as const, note: null, plan: null, receipt: false, submittedBy: null },
  ...{ reviewedBy: null, reviewedAt: null, deletedAt: null },
  ...x,
});
const result = (id: string, x: Partial<TransferFile["results"][number]> = {}) => ({
  ...{
    id,
    testId: "t",
    studentId: "Vali",
    name: "vali",
    line: 3,
    phone: null,
    title: "Sinov",
    date: "2026-12-08",
    published: true,
  },
  ...{
    correct: 1,
    wrong: 2,
    blank: 1,
    percent: 25,
    questions: 4,
    score: 1.5,
    grade: "C",
    answers: "cwwb",
    deletedAt: null,
  },
  ...x,
});
const say = (id: string, x: Partial<TransferFile["messages"][number]> = {}) => ({
  ...{ id, userId: "p1", direction: "IN" as const, bot: false, authorId: null, text: id },
  ...{ delivered: true, handledAt: null, createdAt: at, deletedAt: null },
  ...x,
});
const file: TransferFile = {
  ...{ format: TRANSFER_FORMAT, exportedAt: at, planPriceUzs: 500_000 },
  groups: [
    group("g0", "Bahorgi", { priceUzs: 300_000, isActive: false }),
    group("g1", "1-guruh", { schedule: "Dushanba 14:00", billingMode: "CALENDAR", billingDay: 5 }),
    group("g2", "Ochgan", { isActive: false, deletedAt: at }),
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
    student("Notanish", { phone: "+79001234567", blockedReason: "Sabab", lastSeenAt: at }),
    student("Ochirilgan", {
      lastGroup: { id: "g2", name: "Ochgan" },
      deletedAt: "2026-12-20T05:00:00+00:00",
    }),
    student("Begona", { accepted: false }),
  ],
  parents: [
    {
      ...{
        ...{ ...person, ...account, role: "PARENT", lastSeenAt: at },
        id: "p1",
        studentId: "Vali",
        telegramId: "77",
        phone: "+998911234567",
        username: "ota",
      },
      ...{ status: "PENDING", createdAt: at, deletedAt: null, linkPhone: "+998911234567" },
      ...{ flags: ["same_phone"], reviewedBy: "Ustoz", reviewedAt: at, rejectReason: null },
    },
  ],
  others: [
    {
      ...{ ...person, ...account, id: "x1", firstName: "Yordamchi", createdAt: at },
      ...{ role: "ASSISTANT", permissions: ["CHATS", "CASH"], salaryUzs: 900_000 },
    },
  ],
  payments: [
    pay("t1", "Notanish", {
      amount: 500_000,
      method: "CARD",
      startsAt: at,
      endsAt: "2027-01-01T19:00:00+00:00",
      ...{ plan: "Oylik", receipt: true, submittedBy: "Ali", reviewedBy: "Ustoz", reviewedAt: at },
    }),
    pay("t2", "Vali"),
    pay("t3", "Vali", { amount: 7, status: "REJECTED", note: "Chek boshqa" }),
    pay("t4", "Vali", { amount: 9, deletedAt: at }),
    pay("t5", "Ochirilgan", { amount: 11, deletedAt: at }),
  ],
  subscriptions: [
    {
      ...{ id: "o1", studentId: "Vali", paymentId: "t2", plan: "Oylik", startsAt: at },
      ...{ endsAt: "2027-01-01T19:00:00+00:00", createdAt: at, deletedAt: null },
    },
  ],
  attendance: [
    mark("Vali", "2026-12-07", { status: "ABSENT", note: "Kasal", markedBy: "Yordamchi" }),
    mark("Anvar", "2026-12-09", { status: "LATE", homework: "PARTIAL" }),
    mark("Anvar", "2026-12-07", { homework: "DONE" }),
    mark("Arxiv", "2026-12-07", { groupId: "g0", homework: "NOT_DONE" }),
  ],
  results: [result("r1"), result("r2", { studentId: null, name: "Nomaʼlum", published: false })],
  messages: [
    say("m2", { direction: "OUT", authorId: "x1", createdAt: "2026-12-02T09:05:00+00:00" }),
    say("m1", { text: "a".repeat(40_000) }),
    say("m3", { direction: "OUT", bot: true, createdAt: "2026-12-03T09:05:00+00:00" }),
  ],
  aiMessages: [
    {
      ...{ id: "a1", chatId: "c", userId: "Vali", role: "USER", text: "2x = 4", photo: true },
      ...{ mode: "REVIEW", questionId: "q1", attemptId: "u1", chatCreatedAt: at },
      ...{ createdAt: at, deletedAt: null },
    },
  ],
  ...testParts,
  ...{ followUps: [], deliveries: [], plans: [] },
};

const sheets = transferSheets(file);
/** Varaqni ustun nomi bo'yicha o'qiydi: faylni qabul qiladigan dastur ham shunday o'qiydi */
function read(name: string): Record<string, XlsxCell>[] {
  const sheet = sheets.find((s) => s.name === name);
  if (!sheet) throw new Error(`${name} varagʻi yoʻq`);
  return sheet.rows.map((r) => Object.fromEntries(sheet.columns.map((c, x) => [c.title, r[x] ?? null])));
}
const back = <T extends string>(map: Record<string, T>, v: XlsxCell | undefined) => map[String(v)] ?? null;

const list = (v: XlsxCell | undefined) => (v ? String(v).split(",") : []);
const readAccount = (r: Record<string, XlsxCell>) => ({
  ...{ role: r.role, permissions: list(r.permissions), salaryUzs: r.salaryUzs, registeredAt: r.registeredAt },
  ...{ isBlocked: r.isBlocked === "ha", blockedReason: r.blockedReason, lastSeenAt: r.lastSeenAt },
});

function readStudent(r: Record<string, XlsxCell>) {
  const { id, telegramId, firstName, lastName, username, phone, groupId, joinedAt, createdAt } = r;
  return {
    ...{ id, telegramId, firstName, lastName, username, phone, groupId, joinedAt, createdAt },
    ...{ accepted: r.accepted === "ha", fullName: r["Ism-familiya"] },
    access: back({ Oddiy: "AUTO", Bepul: "FREE", Yopilgan: "CLOSED" }, r["Kirishi"]),
    lastGroup: r.lastGroupId ? { id: r.lastGroupId, name: r["Guruh"] } : null,
    ...{ discountPct: r["Chegirma, %"], discountUzs: r["Chegirma, soʻm"], deletedAt: r.deletedAt },
    ...{ ...readAccount(r), acceptedAt: r.acceptedAt, acceptedBy: r.acceptedBy, parentPhones: [] },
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
      ...{ billingMode: r.billingMode, billingDay: r.billingDay, termEndsAt: r.termEndsAt },
      deletedAt: r.deletedAt,
    })),
    students: [...read("Oʻquvchilar"), ...read("Qoʻshimcha")]
      .filter((r) => r["Holati"] !== "Yordamchi")
      .map(readStudent),
    parents: read("Ota-onalar").map((r) => ({ ...r, ...readAccount(r), flags: list(r.flags) })),
    payments: read("Toʻlovlar").map((r) => ({
      ...{ ...r, note: r["Izoh"], receipt: r["Chek"] === "rasm" },
      ...{ submittedBy: r["Chekni yuborgan"], reviewedBy: r["Qabul qilgan"] },
      ...{ amount: r["Summa, soʻm"], method: back({ Naqd: "CASH", Karta: "CARD" }, r["Turi"]) },
    })),
    attendance: read("Davomat").map((r) => ({
      ...{ studentId: r.studentId, groupId: r.groupId, date: r["Sana"], note: r["Izoh"] },
      ...{ markedBy: r["Belgilagan"], deletedAt: r.deletedAt },
      ...{ status: back(status, r["Davomat"]), homework: back(homework, r["Uy vazifasi"]) },
    })),
    results: read("Test natijalari").map((r) => ({
      ...{ testId: r.testId, name: r.name, answers: r.answers, deletedAt: r.deletedAt },
      ...{ published: r.published === "ha", wrong: r["Notoʻgʻri"], blank: r["Javobsiz"] },
      ...{ line: r.line, phone: r.phone, percent: r.percent },
      ...{ score: r["Ball"], grade: r["Daraja"] },
      ...{ id: r.id, studentId: r.studentId, title: r["Test"], date: r["Sana"] },
      ...{ correct: r["Toʻgʻri javob"], questions: r["Savollar soni"] },
    })),
    subscriptions: read("Obunalar").map((r) => ({ ...r, plan: r["Tarif"] })),
    messages: read("Yozishmalar").map((r) => ({
      ...{ ...r, bot: r.bot === "ha", text: r["Matn"], delivered: r["Yetib bordi"] === "ha" },
    })),
    aiMessages: read("AI suhbatlar").map((r) => ({ ...r, text: r["Matn"], photo: r["Rasm"] === "rasm" })),
    others: read("Qoʻshimcha")
      .filter((r) => r["Holati"] === "Yordamchi")
      .map((r) => ({ ...r, ...readAccount(r) })),
    ...rebuiltTests(read),
    ...{ followUps: [], deliveries: [], plans: [] },
  });
}
const sorted = (f: TransferFile) =>
  Object.fromEntries(
    Object.entries(f).map(([k, v]) => [k, Array.isArray(v) ? v.map((x) => JSON.stringify(x)).sort() : v]),
  );

describe("T-409, T-410 maʼlumotlar Excel'i (BR-E01)", () => {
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
      ["Ochirilgan", "Ochgan", "Oʻchirilgan"],
    ]);
    const phones = read("Oʻquvchilar").flatMap((r) => r["Telefon"] ?? []);
    expect(phones).toEqual(["+998 90 123 45 67", "+79001234567"]);
    const counts = transferCounts(file);
    expect([counts.students, counts.finished]).toEqual([rows.length, 3]);
    expect(read("Qoʻshimcha").map((r) => [r["Ism-familiya"], r["Holati"]])).toEqual([
      ["Begona", "Qabul qilinmagan"],
      ["Yordamchi", "Yordamchi"],
    ]);
    expect(read("Guruhlar").map((r) => [r["Guruh"], r["Holati"], r["Oʻqiyapti"], r["Tugatgan"]])).toEqual([
      ["1-guruh", "Faol", 2, 0],
      ["Bahorgi", "Arxivda", 0, 1],
      ["Ochgan", "Oʻchirilgan", 0, 0],
    ]);
  });

  it("BR-E01: rad etilgan va oʻchirilgan toʻlov belgilanadi va jamiga qoʻshilmaydi", () => {
    const list = read("Toʻlovlar").map((r) => [r["Oʻquvchi"], r["Summa, soʻm"], r["Holati"], r["Izoh"]]);
    expect(list).toEqual([
      ["Vali", 1, "Tasdiqlangan", null],
      ["Vali", 7, "Rad etilgan", "Chek boshqa"],
      ["Vali", 9, "Oʻchirilgan", null],
      ["Ochirilgan", 11, "Oʻchirilgan", null],
      ["Notanish", 500_000, "Tasdiqlangan", null],
    ]);
    const total = read("Oʻquvchilar").map((r) => [r["Ism-familiya"], r["Jami toʻlagan, soʻm"]]);
    expect(Object.fromEntries(total)).toMatchObject({ Vali: 1, Ochirilgan: 11, Notanish: 500_000 });
  });

  it("BR-E01: «Umumiy» birinchi varaq: har varaqda nechta qator, qaysi kundan qaysi kungacha", () => {
    expect(sheets.map((s) => s.name)).toEqual([
      ...["Umumiy", "Guruhlar", "Oʻquvchilar", "Ota-onalar", "Davomat", "Toʻlovlar", "Test natijalari"],
      ...["Obunalar", "Yozishmalar", "AI suhbatlar", "Eʼlonlar", "Rejadagi eʼlonlar", "Darslar", "Ish haqi"],
      ...["Qogʻoz testlar", "Testga kelmaganlar", "Testlar", "Onlayn testlar", "Onlayn javoblar", "Savollar"],
      ...["Imtihon shablonlari", "Sozlamalar", "Rasmlar", "Qoʻshimcha", "_shakl"],
    ]);
    const rows = read("Umumiy");
    for (const s of sheets.slice(1, -1))
      expect(rows.find((r) => r["Varaq"] === s.name)?.["Nechta qator"]).toBe(s.rows.length);
    expect(rows.find((r) => r["Varaq"] === "Davomat")).toMatchObject({
      ...{ "Nechta qator": 4, "Birinchi sana": "2026-12-07", "Oxirgi sana": "2026-12-09" },
      Izoh: "Ilova davomatni 07.12.2026 dan yozib boshlagan, undan oldingisi ilovada yoʻq",
    });
  });

  it("yozishma: kimdan, kimga, Toshkent vaqti; bitta suhbat vaqt tartibida", () => {
    const rows = read("Yozishmalar").map((r) => [r["Kimdan"], r["Kimga"], r["Sana"], r["Vaqt"]]);
    expect(rows).toEqual([
      ["Ali", "Ustoz", "2026-12-02", "01:00"],
      ["Yordamchi", "Ali", "2026-12-02", "14:05"],
      ["Bot (avtomatik)", "Ali", "2026-12-03", "14:05"],
    ]);
  });

  it("yozishmada ota-ona kimning ota-onasi ekani yoziladi, uzun matn qatori baland", () => {
    expect(new Set(read("Yozishmalar").map((r) => r["Kimligi"]))).toEqual(new Set(["Ota-ona (Vali)"]));
    const xml = strFromU8(unzipSync(writeBook(sheets))["xl/worksheets/sheet9.xml"] ?? new Uint8Array());
    expect(xml).toContain('<row r="2" ht="409" customHeight="1">');
    expect(xml).toContain('<row r="3">');
  });

  it("katakka sigʻmagan matn 32 767 belgida kesiladi va belgilanadi", () => {
    const cut = fit("a".repeat(40_000));
    expect(cut).toHaveLength(32_767);
    expect(cut.endsWith("[matn uzun, davomi kesildi]")).toBe(true);
    expect(fit(`${"a".repeat(32_738)}${"😀".repeat(20)}`)).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
    const xml = strFromU8(unzipSync(writeBook(sheets))["xl/worksheets/sheet9.xml"] ?? new Uint8Array());
    expect(Math.max(...[...xml.matchAll(/<t [^>]*>([^<]*)</g)].map((m) => m[1]?.length ?? 0))).toBe(32_767);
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
    expect(hidden.map((m) => m[1])).toEqual(["_shakl"]);
    sheets.forEach((s, i) => {
      const sheet = xml(`xl/worksheets/sheet${i + 1}.xml`);
      expect(sheet).toContain('ySplit="1" topLeftCell="A2"');
      expect(sheet).toContain('<autoFilter ref="A1:');
      expect(sheet.match(/ hidden="1"/g)?.length ?? 0).toBe(s.columns.filter((c) => c.hidden).length);
      const firstHidden = s.columns.findIndex((c) => c.hidden);
      if (firstHidden >= 0) expect(s.columns.slice(firstHidden).every((c) => c.hidden)).toBe(true);
    });
    expect(dateSerial("2026-12-07")).toBe(46_363);
    expect(xml("xl/worksheets/sheet5.xml")).toContain('<c r="C2" s="4"><v>46363</v></c>');
    expect(xml("xl/worksheets/sheet3.xml")).toContain("Yozgi &amp; &lt;guruh&gt;");
  });
});
