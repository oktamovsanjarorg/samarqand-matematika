import type { StudentAddResult } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
const ids: string[] = [];
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.prisma.user.deleteMany({ where: { id: { in: ids }, telegramId: null } });
  await f.cleanup();
});

const phone9 = () => `94${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`;
const add = async (body: object, h = f.teacher) => {
  const res = await f.call("POST", "/admin/students", h, body);
  if (res.statusCode === 201) ids.push(res.json<StudentAddResult>().id);
  return res;
};

describe("o'quvchini bittalab qo'shish (T-240, BR-S07)", () => {
  it("BR-S07: telefon bilan va telefonsiz; qabul qilingan, guruhda, Telegram'siz", async () => {
    const p = phone9();
    const g = (await f.call("POST", "/admin/groups", f.teacher, { name: `Bitta ${p}` })).json<{
      id: string;
    }>();
    const res = await add({
      fullName: "  Karimov   Aziz ",
      phone: `${p.slice(0, 2)} ${p.slice(2, 5)} ${p.slice(5)}`,
      groupId: g.id,
    });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ fullName: "Karimov Aziz", phone: `+998${p}` });
    const u = await f.prisma.user.findUniqueOrThrow({
      where: { id: res.json<StudentAddResult>().id },
      select: { telegramId: true, student: { select: { groupId: true, acceptedAt: true } } },
    });
    expect(u.telegramId).toBeNull();
    expect(u.student).toMatchObject({ groupId: g.id, acceptedAt: expect.any(Date) });
    const noPhone = await add({ fullName: "Ergasheva Lola" });
    expect(noPhone.json()).toMatchObject({ fullName: "Ergasheva Lola", phone: null });
    await f.prisma.group.delete({ where: { id: g.id } });
  });

  it("BR-S07: band telefon 409, noto'g'ri telefon va bitta so'zli ism 400, yo'q guruh 404", async () => {
    const p = phone9();
    expect((await add({ fullName: "Birinchi Odam", phone: p })).statusCode).toBe(201);
    const dup = await add({ fullName: "Ikkinchi Odam", phone: `+998${p}` });
    expect(dup.statusCode).toBe(409);
    expect(dup.json()).toMatchObject({
      code: "PHONE_TAKEN",
      message: expect.stringContaining("Birinchi Odam"),
    });
    expect((await add({ fullName: "Uchinchi Odam", phone: "12345" })).statusCode).toBe(400);
    expect((await add({ fullName: "Bittaism" })).statusCode).toBe(400);
    expect(
      (await add({ fullName: "Toʻrtinchi Odam", groupId: "cnotexist0000000000000000" })).statusCode,
    ).toBe(404);
  });

  it("ruxsat yo'q: o'quvchi va STUDENTS huquqisiz yordamchi 403, tokensiz 401", async () => {
    const s = await f.student(false);
    expect((await add({ fullName: "Begona Odam" }, s.headers)).statusCode).toBe(403);
    const a = await f.student(false);
    await f.prisma.user.update({
      where: { id: a.id },
      data: { role: "ASSISTANT", permissions: ["PAYMENTS"] },
    });
    expect((await add({ fullName: "Begona Odam" }, a.headers)).statusCode).toBe(403);
    expect((await add({ fullName: "Begona Odam" }, { authorization: "" })).statusCode).toBe(401);
  });

  it("BR-S07, T-247: aka-uka bitta raqam: ikkinchisi raqamni ota-ona raqami deb oladi", async () => {
    const p = phone9();
    expect((await add({ fullName: "Akasi Aliyev", phone: p })).statusCode).toBe(201);
    const res = await add({ fullName: "Ukasi Aliyev", parentPhone: p });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ fullName: "Ukasi Aliyev", phone: null });
    const kid = await f.prisma.studentProfile.findUniqueOrThrow({
      where: { userId: res.json<StudentAddResult>().id },
      select: { parentPhones: true },
    });
    expect(kid.parentPhones).toEqual([`+998${p}`]);
    expect((await add({ fullName: "Ikkala Raqam", phone: phone9(), parentPhone: phone9() })).statusCode).toBe(
      400,
    );
    expect((await add({ fullName: "Yomon Raqam", parentPhone: "123" })).statusCode).toBe(400);
  });
});
