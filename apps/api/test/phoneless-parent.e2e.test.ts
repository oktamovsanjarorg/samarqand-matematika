import type { ParentInvite, ParentLinkResult } from "@samarqand/shared";
import { internalKey } from "@samarqand/shared/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BOT_TOKEN, initData } from "./helpers";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
const manualIds: string[] = [];
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.prisma.user.deleteMany({ where: { id: { in: manualIds }, telegramId: null } });
  await f.cleanup();
});

const KEY = { "x-internal-key": internalKey(BOT_TOKEN) };
const phone9 = () => `95${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`;

/** Ota-ona ilovani ochadi (Telegram initData bilan) */
async function open(tg: number) {
  const res = await f.app.inject({
    method: "POST",
    url: "/api/auth/telegram",
    payload: { initData: initData({ id: tg, first_name: "Ota-ona" }) },
  });
  return { authorization: `Bearer ${(res.json() as { token: string }).token}` };
}

async function phoneless(name: string) {
  const { id } = (await f.call("POST", "/admin/students", f.teacher, { fullName: name })).json() as {
    id: string;
  };
  manualIds.push(id);
  return id;
}

describe("T-282 telefoni yo'q o'quvchining ota-onasi", () => {
  it("BR-S11: ustoz yozgan ota-ona raqami bilan havola orqali darhol ulanadi va farzandini ko'radi", async () => {
    const id = await phoneless("Telefonsiz Dilnoza");
    const mom = phone9();
    expect(
      (await f.call("PUT", `/admin/students/${id}/phones`, f.teacher, { phone: null, parentPhones: [mom] }))
        .statusCode,
    ).toBe(204);
    const { code } = (
      await f.call("GET", `/admin/students/${id}/parent-invite`, f.teacher)
    ).json() as ParentInvite;
    const tg = Number(f.teacherTg) + 41;
    f.tgIds.push(BigInt(tg));
    const link = await f.call("POST", "/internal/parent-link", KEY, {
      code,
      from: { id: tg, first_name: "Ona" },
      contact: { phone_number: `998${mom}`, user_id: tg },
    });
    expect(link.json() as ParentLinkResult).toEqual({
      status: "approved",
      studentName: "Telefonsiz Dilnoza",
    });

    const parent = { headers: await open(tg) };
    const kids = (await f.call("GET", "/me/children", parent.headers)).json() as {
      studentId: string;
      name: string;
    }[];
    expect(kids).toEqual([expect.objectContaining({ name: "Telefonsiz Dilnoza" })]);
    const one = await f.call("GET", `/me/children/${kids[0]!.studentId}`, parent.headers);
    expect(one.statusCode).toBe(200);
  });

  it("BR-S11: yozilmagan raqam bilan havola: so'rov ustoz tasdig'iga tushadi, tasdiqlangach farzandini ko'radi", async () => {
    const id = await phoneless("Telefonsiz Jamshid");
    const { code } = (
      await f.call("GET", `/admin/students/${id}/parent-invite`, f.teacher)
    ).json() as ParentInvite;
    const tg = Number(f.teacherTg) + 42;
    f.tgIds.push(BigInt(tg));
    const link = await f.call("POST", "/internal/parent-link", KEY, {
      code,
      from: { id: tg, first_name: "Ota" },
      contact: { phone_number: `998${phone9()}`, user_id: tg },
    });
    expect((link.json() as ParentLinkResult).status).toBe("created");
    const pending = await f.prisma.parentLink.findFirstOrThrow({ where: { student: { userId: id } } });
    expect(
      (await f.call("POST", `/admin/parent-links/${pending.id}/approve`, f.teacher)).statusCode,
    ).toBeLessThan(300);
    const parent = { headers: await open(tg) };
    const kids = (await f.call("GET", "/me/children", parent.headers)).json() as { name: string }[];
    expect(kids).toEqual([expect.objectContaining({ name: "Telefonsiz Jamshid" })]);
  });
});
