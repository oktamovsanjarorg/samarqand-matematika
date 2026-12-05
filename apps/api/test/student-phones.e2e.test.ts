import type { AdminStudentRow } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.cleanup();
});

const rand = () => String(Math.floor(Math.random() * 1e7)).padStart(7, "0");
const put = (id: string, body: object, h = f.teacher) =>
  f.call("PUT", `/admin/students/${id}/phones`, h, body);
const row = async (id: string) =>
  (
    f.call("GET", `/admin/students/${id}`, f.teacher).then((r) => r.json()) as Promise<{
      student: AdminStudentRow;
    }>
  ).then((c) => c.student);

describe("T-280 o'quvchi va ota-ona telefonlari", () => {
  it("ustoz o'quvchi raqamini va ikki ota-ona raqamini yozadi, o'zgartiradi, o'chiradi", async () => {
    const s = await f.student();
    const own = `+99877${rand()}`;
    const p1 = `90 ${rand()}`;
    expect((await put(s.id, { phone: own, parentPhones: [p1, ""] })).statusCode).toBe(204);
    let r = await row(s.id);
    expect(r.phone).toBe(own);
    expect(r.notedParentPhones).toEqual([`+99890${p1.slice(3)}`]);
    expect((await put(s.id, { phone: null, parentPhones: [] })).statusCode).toBe(204);
    r = await row(s.id);
    expect(r).toMatchObject({ phone: null, notedParentPhones: [] });
    const audit = await f.prisma.auditLog.findFirst({ where: { action: "student.phones", entityId: s.id } });
    expect(audit?.data).toMatchObject({ phone: true });
  });

  it("boshqa o'quvchining raqami 409; noto'g'ri raqam va ota-ona = o'quvchi raqami 400", async () => {
    const a = await f.student();
    const b = await f.student();
    const phone = `99877${rand()}`;
    await put(a.id, { phone, parentPhones: [] });
    const taken = await put(b.id, { phone, parentPhones: [] });
    expect(taken.statusCode).toBe(409);
    expect(taken.json().message).toContain("boshqa oʻquvchida");
    expect((await put(b.id, { phone: "12345", parentPhones: [] })).statusCode).toBe(400);
    expect((await put(b.id, { phone: `99877${rand()}`, parentPhones: ["1"] })).statusCode).toBe(400);
    const same = `99877${rand()}`;
    expect((await put(b.id, { phone: same, parentPhones: [same] })).statusCode).toBe(400);
    expect((await put(b.id, { phone: null, parentPhones: ["1", "2", "3"] })).statusCode).toBe(400);
  });

  it("ruxsat yo'q: o'quvchi 403, PAYMENTS huquqli yordamchi 403, STUDENTS huquqli yordamchi mumkin", async () => {
    const s = await f.student();
    expect((await put(s.id, { phone: null, parentPhones: [] }, s.headers)).statusCode).toBe(403);
    const payer = await f.student(false);
    await f.prisma.user.update({
      where: { id: payer.id },
      data: { role: "ASSISTANT", permissions: ["PAYMENTS"] },
    });
    expect((await put(s.id, { phone: null, parentPhones: [] }, payer.headers)).statusCode).toBe(403);
    const helper = await f.student(false);
    await f.prisma.user.update({
      where: { id: helper.id },
      data: { role: "ASSISTANT", permissions: ["STUDENTS"] },
    });
    expect(
      (await put(s.id, { phone: null, parentPhones: [`99891${rand()}`] }, helper.headers)).statusCode,
    ).toBe(204);
  });
});
