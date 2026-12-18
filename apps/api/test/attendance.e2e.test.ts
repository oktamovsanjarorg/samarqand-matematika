import type { AttendanceMonth, AttendanceSheet } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AttendanceService } from "../src/groups/attendance.service";
import { plainDay } from "../src/notify/plain-date";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
const groupIds: string[] = [];
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.prisma.group.deleteMany({ where: { id: { in: groupIds } } });
  await f.cleanup();
});

async function parentOf(child: { id: string }, status: "APPROVED" | "PENDING" = "APPROVED") {
  const p = await f.student(false);
  await f.prisma.user.update({ where: { id: p.id }, data: { role: "PARENT" } });
  const profile = await f.prisma.studentProfile.findUniqueOrThrow({
    where: { userId: child.id },
    select: { id: true },
  });
  await f.prisma.parentLink.create({
    data: { parentId: p.id, studentId: profile.id, status, phone: "998900000000" },
  });
  return p;
}

async function groupWith(...students: { id: string }[]) {
  const id = (await f.call("POST", "/admin/groups", f.teacher, { name: "Davomat guruhi" })).json()
    .id as string;
  groupIds.push(id);
  // Qabul qilingan o'quvchilar: aks holda guruhga qo'shilganda "qabul qilindi" xabari ham boradi (T-244)
  await f.prisma.studentProfile.updateMany({
    where: { userId: { in: students.map((s) => s.id) } },
    data: { acceptedAt: new Date() },
  });
  await f.call("POST", `/admin/groups/${id}/students`, f.teacher, { userIds: students.map((s) => s.id) });
  return id;
}

const DATE = "2026-11-02";
type Mark = { userId: string; status: string; homework?: string | null; note?: string };
const put = (g: string, marks: Mark[], date = DATE) =>
  f.call("PUT", `/admin/groups/${g}/attendance`, f.teacher, { date, marks });
/** Toshkent bo'yicha bugun: xabar faqat bugun va kechaga boradi (T-242) */
const TODAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(new Date());
/** Ota-onaga sana oddiy tilda: "Shanba, 12-dekabr" */
const PLAIN = plainDay(TODAY);
/** Xabarlar fonda ketadi: tekshirishdan oldin navbat kutiladi */
const settle = () => f.app.get(AttendanceService).settled();
const putToday = async (g: string, marks: Mark[]) => {
  const res = await put(g, marks, TODAY);
  await settle();
  return res;
};

describe("davomat (T-055, BR-G02, BR-G03)", () => {
  it("BR-G03: har belgi o'quvchiga va tasdiqlangan ota-onaga, vazifa va izoh bilan; o'zgarsa Tuzatish", async () => {
    const [a, b, c] = [await f.student(), await f.student(), await f.student()];
    await f.prisma.studentProfile.update({ where: { userId: a.id }, data: { fullName: "Davomat Anvar" } });
    const g = await groupWith(a, b, c);
    const [pa, pb, pc] = [await parentOf(a), await parentOf(b), await parentOf(c)];
    const pending = await parentOf(a, "PENDING");

    const res = await putToday(g, [
      { userId: a.id, status: "ABSENT", note: "Kasal" },
      { userId: b.id, status: "LATE", homework: "PARTIAL", note: "10 daqiqa" },
      { userId: c.id, status: "PRESENT", homework: "DONE" },
    ]);
    expect(res.statusCode).toBe(200);
    const sheet = res.json() as AttendanceSheet;
    expect(sheet.rows.find((r) => r.userId === b.id)).toMatchObject({ status: "LATE", note: "10 daqiqa" });
    expect(f.messagesTo(pa.telegramId)).toEqual([
      `<b>Davomat Anvar darsga kelmadi</b>\n${PLAIN}, Davomat guruhi\nUstoz: Kasal`,
    ]);
    expect(f.messagesTo(a.telegramId)).toEqual([
      `<b>Darsga kelmadingiz</b>\n${PLAIN}, Davomat guruhi\nUstoz: Kasal`,
    ]);
    // R-12: har xabarda bitta tugma, o'sha ma'lumot sahifasiga
    const sa = await f.prisma.studentProfile.findUniqueOrThrow({ where: { userId: a.id } });
    expect(f.buttonsTo(pa.telegramId).at(-1)).toMatchObject({
      text: "Davomatini koʻrish",
      url: `https://miniapp.test/?child=${sa.id}&tab=davomat`,
    });
    expect(f.buttonsTo(a.telegramId).at(-1)).toMatchObject({ text: "Ustozga yozish" });
    expect(f.buttonsTo(c.telegramId).at(-1)).toMatchObject({
      text: "Davomatni koʻrish",
      url: "https://miniapp.test/results?tab=davomat",
    });
    expect(f.messagesTo(pb.telegramId)).toEqual([
      expect.stringContaining(
        `darsga kechikdi</b>\n${PLAIN}, Davomat guruhi\nUy vazifasi: chala\nUstoz: 10 daqiqa`,
      ),
    ]);
    expect(f.messagesTo(b.telegramId)).toEqual([expect.stringContaining("<b>Darsga kechikdingiz</b>")]);
    expect(f.messagesTo(pc.telegramId)).toEqual([
      expect.stringContaining("darsga keldi</b>\n" + `${PLAIN}, Davomat guruhi\nUy vazifasi: qilgan`),
    ]);
    expect(f.messagesTo(c.telegramId)).toEqual([expect.stringContaining("<b>Darsga keldingiz</b>")]);
    expect(f.messagesTo(pending.telegramId)).toEqual([]);

    // Qayta saqlash: hech narsa o'zgarmasa (izohsiz ham) xabar takrorlanmaydi
    await putToday(g, [{ userId: a.id, status: "ABSENT" }]);
    expect(f.messagesTo(pa.telegramId)).toHaveLength(1);
    expect(f.messagesTo(a.telegramId)).toHaveLength(1);
    // Holat tuzatilsa ikkalasiga "Tuzatish"
    await putToday(g, [{ userId: a.id, status: "PRESENT" }]);
    expect(f.messagesTo(pa.telegramId)[1]).toContain("✏️ Tuzatish: <b>Davomat Anvar darsga keldi</b>");
    expect(f.messagesTo(a.telegramId)[1]).toContain("✏️ Tuzatish: <b>Darsga keldingiz</b>");
    // Faqat uy vazifasi o'zgarsa ham "Tuzatish"
    await putToday(g, [{ userId: c.id, status: "PRESENT", homework: "NOT_DONE" }]);
    expect(f.messagesTo(pc.telegramId)[1]).toMatch(/^✏️ Tuzatish: .*\nUy vazifasi: qilmagan$/s);
    expect(f.messagesTo(c.telegramId)).toHaveLength(2);
    const got = (
      await f.call("GET", `/admin/groups/${g}/attendance?date=${TODAY}`, f.teacher)
    ).json() as AttendanceSheet;
    expect(got.rows.map((r) => r.status).sort()).toEqual(["LATE", "PRESENT", "PRESENT"]);
    // Izohsiz qayta belgilash izohni o'chirmaydi va xabar yubormaydi
    await putToday(g, [{ userId: b.id, status: "LATE" }]);
    const again = (
      await f.call("GET", `/admin/groups/${g}/attendance?date=${TODAY}`, f.teacher)
    ).json() as AttendanceSheet;
    expect(again.rows.find((r) => r.userId === b.id)?.note).toBe("10 daqiqa");
    expect(f.messagesTo(pb.telegramId)).toHaveLength(1);
  });

  it("BR-G03, T-242: eski kun jim saqlanadi; ketma-ket saqlashda xabar ikki marta ketmaydi", async () => {
    const [a, b] = [await f.student(), await f.student()];
    const g = await groupWith(a, b);
    const pa = await parentOf(a);
    // Eski kunni to'ldirish (kechadan oldingi): belgi saqlanadi, hech kimga xabar yo'q
    const old = await put(g, [{ userId: a.id, status: "ABSENT", note: "Eski" }], DATE);
    await settle();
    expect((old.json() as AttendanceSheet).rows.find((r) => r.userId === a.id)?.status).toBe("ABSENT");
    expect(f.messagesTo(a.telegramId)).toEqual([]);
    expect(f.messagesTo(pa.telegramId)).toEqual([]);
    // Bugun: saqlashlar xabarlarni kutmaydi; navbat har belgini bir marta, oxirgi holat bilan yuboradi
    await Promise.all([
      put(g, [{ userId: a.id, status: "PRESENT" }], TODAY),
      put(g, [{ userId: b.id, status: "PRESENT" }], TODAY),
    ]);
    await put(g, [{ userId: a.id, status: "LATE" }], TODAY);
    await settle();
    const toParent = f.messagesTo(pa.telegramId);
    expect(toParent[0]).toMatch(/^<b>/);
    expect(toParent.at(-1)).toContain("darsga kechikdi</b>");
    expect(new Set(toParent).size).toBe(toParent.length);
    expect(f.messagesTo(b.telegramId)).toHaveLength(1);
  });

  it("BR-G02, T-223: sababli holati yo'q (400), sababi kelmadi izohida", async () => {
    const a = await f.student();
    const g = await groupWith(a);
    expect((await put(g, [{ userId: a.id, status: "EXCUSED" }])).statusCode).toBe(400);
    const ok = await put(g, [{ userId: a.id, status: "ABSENT", note: "Sababli: toʻy" }]);
    expect((ok.json() as AttendanceSheet).rows[0]).toMatchObject({ status: "ABSENT", note: "Sababli: toʻy" });
  });

  it("BR-G02, T-219: kelganga uy vazifasi va izoh; kelmaganda vazifa o'chadi, izoh qoladi; kelmaganga vazifa 400", async () => {
    const [a, b] = [await f.student(), await f.student()];
    const g = await groupWith(a, b);
    const row = (sheet: AttendanceSheet, id: string) => sheet.rows.find((r) => r.userId === id);

    const first = await put(g, [
      { userId: a.id, status: "PRESENT", homework: "PARTIAL", note: "2-misol qoldi" },
      { userId: b.id, status: "ABSENT", note: "Kasal" },
    ]);
    expect(first.statusCode).toBe(200);
    expect(row(first.json(), a.id)).toMatchObject({
      status: "PRESENT",
      homework: "PARTIAL",
      note: "2-misol qoldi",
    });
    expect(row(first.json(), b.id)).toMatchObject({ status: "ABSENT", homework: null, note: "Kasal" });

    // Faqat holat yuborilsa vazifa va izoh saqlanadi
    const late = (await put(g, [{ userId: a.id, status: "LATE" }])).json() as AttendanceSheet;
    expect(row(late, a.id)).toMatchObject({ status: "LATE", homework: "PARTIAL", note: "2-misol qoldi" });
    // Kelmadi: uy vazifasi o'chadi, izoh qoladi
    const absent = (await put(g, [{ userId: a.id, status: "ABSENT" }])).json() as AttendanceSheet;
    expect(row(absent, a.id)).toMatchObject({ status: "ABSENT", homework: null, note: "2-misol qoldi" });

    expect((await put(g, [{ userId: b.id, status: "ABSENT", homework: "DONE" }])).statusCode).toBe(400);
    expect((await put(g, [{ userId: b.id, status: "PRESENT", homework: "YOQ" }])).statusCode).toBe(400);
  });

  it("BR-G02: guruhda bo'lmagan o'quvchi, kelajak sanasi va noto'g'ri sana 400; o'quvchiga 403", async () => {
    const [a, other] = [await f.student(), await f.student()];
    const g = await groupWith(a);
    expect((await put(g, [{ userId: other.id, status: "ABSENT" }])).statusCode).toBe(400);
    expect((await put(g, [{ userId: a.id, status: "ABSENT" }], "2099-01-01")).statusCode).toBe(400);
    expect((await f.call("GET", `/admin/groups/${g}/attendance?date=bugun`, f.teacher)).statusCode).toBe(400);
    const empty = (
      await f.call("GET", `/admin/groups/${g}/attendance?date=${DATE}`, f.teacher)
    ).json() as AttendanceSheet;
    expect(empty.rows).toEqual([expect.objectContaining({ userId: a.id, status: null })]);
    expect(
      (await f.call("PUT", `/admin/groups/${g}/attendance`, a.headers, { date: DATE, marks: [] })).statusCode,
    ).toBe(403);
    expect((await f.call("GET", `/admin/groups/${g}/attendance?date=${DATE}`, a.headers)).statusCode).toBe(
      403,
    );
  });
});

describe("oylik davomat (T-108)", () => {
  it("o'quvchi × kun jadvali, jami sonlar; guruhdan chiqqan ham ko'rinadi; boshqa oy kirmaydi", async () => {
    const [a, b] = [await f.student(), await f.student()];
    await f.prisma.studentProfile.update({ where: { userId: a.id }, data: { fullName: "Oylik Aziz" } });
    const g = await groupWith(a, b);
    await put(g, [
      { userId: a.id, status: "PRESENT" },
      { userId: b.id, status: "ABSENT" },
    ]);
    await put(g, [{ userId: a.id, status: "LATE" }], "2026-11-05");
    await put(g, [{ userId: a.id, status: "ABSENT" }], "2026-10-30");
    await f.call("DELETE", `/admin/groups/${g}/students/${b.id}`, f.teacher);

    const res = await f.call("GET", `/admin/groups/${g}/attendance/month?month=2026-11`, f.teacher);
    expect(res.statusCode).toBe(200);
    const m = res.json() as AttendanceMonth;
    expect(m.dates).toEqual(["2026-11-02", "2026-11-05"]);
    expect(m.rows.map((r) => [r.userId, r.left])).toEqual([
      [a.id, false],
      [b.id, true],
    ]);
    expect(m.rows[0]).toMatchObject({
      name: "Oylik Aziz",
      marks: { "2026-11-02": "PRESENT", "2026-11-05": "LATE" },
      counts: { PRESENT: 1, ABSENT: 0, LATE: 1 },
    });
    expect(m.rows[1]?.counts.ABSENT).toBe(1);
  });

  it("48-band: boshqa guruhga ko'chgan o'quvchining avvalgi belgilari yangi guruh jadvalida ham bor", async () => {
    const a = await f.student();
    const old = await groupWith(a);
    await put(old, [{ userId: a.id, status: "PRESENT" }], "2026-11-03");
    await put(old, [{ userId: a.id, status: "ABSENT" }], "2026-11-04");
    const fresh = await groupWith(a);
    await put(fresh, [{ userId: a.id, status: "LATE" }], "2026-11-06");

    const m = (
      await f.call("GET", `/admin/groups/${fresh}/attendance/month?month=2026-11`, f.teacher)
    ).json() as AttendanceMonth;
    expect(m.dates).toEqual(["2026-11-03", "2026-11-04", "2026-11-06"]);
    expect(m.rows).toHaveLength(1);
    expect(m.rows[0]).toMatchObject({
      left: false,
      marks: { "2026-11-03": "PRESENT", "2026-11-04": "ABSENT", "2026-11-06": "LATE" },
      elsewhere: { "2026-11-03": "Davomat guruhi", "2026-11-04": "Davomat guruhi" },
      counts: { PRESENT: 1, ABSENT: 1, LATE: 1 },
    });
    // Eski guruh jurnali o'zgarmaydi: o'quvchi u yerda "guruhdan chiqqan"
    const before = (
      await f.call("GET", `/admin/groups/${old}/attendance/month?month=2026-11`, f.teacher)
    ).json() as AttendanceMonth;
    expect(before.rows[0]).toMatchObject({
      left: true,
      marks: { "2026-11-03": "PRESENT", "2026-11-04": "ABSENT" },
    });
    expect(before.dates).toEqual(["2026-11-03", "2026-11-04"]);
  });

  it("noto'g'ri oy 400, yo'q guruh 404, o'quvchiga 403, tokensiz 401", async () => {
    const g = await groupWith();
    const url = (q: string, id = g) => `/admin/groups/${id}/attendance/month?month=${q}`;
    expect((await f.call("GET", url("2026-13"), f.teacher)).statusCode).toBe(400);
    expect((await f.call("GET", url("2026-11", "yoq"), f.teacher)).statusCode).toBe(404);
    const s = await f.student();
    expect((await f.call("GET", url("2026-11"), s.headers)).statusCode).toBe(403);
    expect((await f.call("GET", url("2026-11"), {})).statusCode).toBe(401);
  });
});
