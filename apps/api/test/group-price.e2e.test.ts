import type { AdminGroupDetail } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FULL_ASSISTANT } from "./helpers";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let groupId: string;
beforeAll(async () => {
  f = await weeklyFixture();
  groupId = (await f.prisma.group.create({ data: { name: `Narx guruhi ${Date.now()}` } })).id;
});
afterAll(async () => {
  await f.prisma.group.delete({ where: { id: groupId } });
  await f.cleanup();
});

const price = (body: object, h: Record<string, string> = f.teacher) =>
  f.call("PUT", `/admin/groups/${groupId}/price`, h, body);

describe("guruh oylik narxi (T-291, BR-B05)", () => {
  it("ustoz narx qo'yadi va olib tashlaydi; ro'yxat va guruhda ko'rinadi; auditda", async () => {
    const set = await price({ priceUzs: 350_000 });
    expect(set.statusCode).toBe(200);
    expect((set.json() as AdminGroupDetail).priceUzs).toBe(350_000);
    const list = (await f.call("GET", "/admin/groups", f.teacher)).json() as AdminGroupDetail[];
    expect(list.find((g) => g.id === groupId)?.priceUzs).toBe(350_000);
    expect(((await price({ priceUzs: null })).json() as AdminGroupDetail).priceUzs).toBeNull();
    expect(await f.prisma.auditLog.count({ where: { action: "group.price", entityId: groupId } })).toBe(2);
    expect((await price({ priceUzs: 500 })).statusCode).toBe(400);
    expect((await f.call("PUT", "/admin/groups/yoq/price", f.teacher, { priceUzs: 1000 })).statusCode).toBe(
      404,
    );
  });

  it("ruxsat yo'q: guruh narxini yordamchi (hamma huquq bilan ham) va o'quvchi o'zgartira olmaydi", async () => {
    const helper = await f.student(false);
    await f.prisma.user.update({ where: { id: helper.id }, data: FULL_ASSISTANT });
    const pupil = await f.student();
    expect((await price({ priceUzs: 1000 }, helper.headers)).statusCode).toBe(403);
    expect((await price({ priceUzs: 1000 }, pupil.headers)).statusCode).toBe(403);
    expect((await price({ priceUzs: 1000 }, {})).statusCode).toBe(401);
  });
});
