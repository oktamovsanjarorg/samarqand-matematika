import type { MyProfile, ParentLinkResult, StudentBulkResult } from "@samarqand/shared";
import { internalKey } from "@samarqand/shared/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BOT_TOKEN, initData, sentMessages } from "./helpers";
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
const phone9 = () => `94${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`;
const share = (tg: bigint, phone: string) =>
  f.call("POST", "/internal/user-phone", KEY, {
    from: { id: Number(tg), first_name: "Ota" },
    contact: { phone_number: `998${phone}`, user_id: Number(tg) },
  });
const profile = async (h: Record<string, string>) =>
  (await f.call("GET", "/me/profile", h)).json() as MyProfile;
const answer = (h: Record<string, string>, body: object) => f.call("POST", "/me/phone-match", h, body);

/** Ustoz qo'lda kiritgan o'quvchi; parents berilsa ota-ona raqamlari ham yoziladi (T-224) */
async function manual(name: string, phone: string, parents: string[] = []) {
  const res = await f.call("POST", "/admin/students/bulk", f.teacher, { text: `${name}, ${phone}` });
  const id = (res.json() as StudentBulkResult).created[0]!.id;
  manualIds.push(id);
  await f.prisma.studentProfile.update({
    where: { userId: id },
    data: { parentPhones: parents.map((p) => `+998${p}`) },
  });
  return id;
}

describe("raqam ro'yxatdagi yozuvga mos (T-224, BR-S11)", () => {
  it("BR-S11, T-277: o'quvchi raqami mos: 'men shuman' desa ustozga ko'rinadi, ustoz tasdiqlagach birlashadi", async () => {
    const p = phone9();
    const id = await manual("Ozod Tanlovchi", p);
    const s = await f.student(false);
    expect((await share(s.telegramId, p)).json()).toEqual({ status: "match" });
    const me = await profile(s.headers);
    expect(me.needsOnboarding).toBe(true);
    expect(me.match?.self).toEqual([{ id, name: "Ozod Tanlovchi", group: null }]);
    expect((await answer(s.headers, { answer: "self", id: "boshqa" })).statusCode).toBe(404);
    expect((await answer(s.headers, { answer: "self", id })).json()).toEqual({ role: "STUDENT" });
    // T-277: darhol birlashmaydi; ilova qayta so'ramaydi, yozuv joyida
    expect(await profile(s.headers)).toMatchObject({ needsOnboarding: false, match: null });
    expect(await f.prisma.user.count({ where: { id } })).toBe(1);
    const similar = (await f.call("GET", `/admin/students/${s.id}/similar`, f.teacher)).json() as {
      id: string;
      claimed?: boolean;
    }[];
    expect(similar[0]).toMatchObject({ id, claimed: true });
    expect(
      (await f.call("POST", `/admin/students/${s.id}/merge`, f.teacher, { manualId: id })).statusCode,
    ).toBe(200);
    const after = await profile(s.headers);
    expect(after).toMatchObject({ fullName: "Ozod Tanlovchi", needsOnboarding: false, match: null });
    const p2 = await f.prisma.studentProfile.findUniqueOrThrow({ where: { userId: s.id } });
    expect(p2.claimedManualId).toBeNull();
  });

  it("BR-S11: ota-ona raqami mos: 'ota-onasiman' desa ota-ona bo'ladi va darhol tasdiqlanadi", async () => {
    const [kid, mom] = [phone9(), phone9()];
    const childId = await manual("Bola Royxatdagi", kid, [mom]);
    const parent = await f.student(false);
    expect((await share(parent.telegramId, mom)).json()).toEqual({ status: "match" });
    const me = await profile(parent.headers);
    expect(me.match).toEqual({ self: [], children: [{ id: childId, name: "Bola Royxatdagi", group: null }] });

    const before = sentMessages.length;
    expect((await answer(parent.headers, { answer: "parent" })).json()).toEqual({ role: "PARENT" });
    const u = await f.prisma.user.findUniqueOrThrow({ where: { id: parent.id }, select: { role: true } });
    expect(u.role).toBe("PARENT");
    const link = await f.prisma.parentLink.findFirstOrThrow({ where: { parentId: parent.id } });
    expect(link).toMatchObject({ status: "APPROVED", phone: `+998${mom}`, flags: [] });
    const staff = sentMessages.slice(before).find((m) => m.html.includes("roʻyxatdagi raqam"));
    expect(staff?.html).toContain("<b>Bola Royxatdagi</b>");
    // Qayta kirganda ota-ona sifatida: onboarding yo'q
    const again = await f.call(
      "POST",
      "/auth/telegram",
      {},
      {
        initData: initData({ id: Number(parent.telegramId), first_name: "Ota" }),
      },
    );
    expect(again.json()).toMatchObject({ user: { role: "PARENT" }, profile: { needsOnboarding: false } });
  });

  it("BR-S11: o'quvchi raqami bilan kiritilgan bolaga 'ota-onasiman': ustoz tasdig'i kutiladi", async () => {
    const p = phone9();
    await manual("Raqami Ota", p);
    const s = await f.student(false);
    await share(s.telegramId, p);
    expect((await answer(s.headers, { answer: "parent" })).json()).toEqual({ role: "PARENT" });
    const link = await f.prisma.parentLink.findFirstOrThrow({ where: { parentId: s.id } });
    expect(link).toMatchObject({ status: "PENDING", flags: ["same_phone"] });
  });

  it("BR-S11: ism oldin kiritilgan bo'lsa ham javob kutilmaguncha onboarding (T-225)", async () => {
    const p = phone9();
    await manual("Oldin Ismli", p);
    const s = await f.student(false);
    await f.call("POST", "/me/name", s.headers, { fullName: "Oldin Kiritgan" });
    await share(s.telegramId, p);
    expect(await profile(s.headers)).toMatchObject({ needsOnboarding: true, fullName: "Oldin Kiritgan" });
    await answer(s.headers, { answer: "none" });
    expect((await profile(s.headers)).needsOnboarding).toBe(false);
  });

  it("BR-S11: 'hech biri emasman': qayta so'ralmaydi, ism kiritilgach ustozga yangi o'quvchi xabari", async () => {
    const p = phone9();
    await manual("Boshqa Odam", p);
    const s = await f.student(false);
    await share(s.telegramId, p);
    expect((await answer(s.headers, { answer: "none" })).json()).toEqual({ role: "STUDENT" });
    expect(await profile(s.headers)).toMatchObject({ match: null, needsOnboarding: true, fullName: null });
    const before = sentMessages.length;
    await f.call("POST", "/me/name", s.headers, { fullName: "Yangi Oquvchi" });
    expect(sentMessages.slice(before).some((m) => m.html.includes("<b>Yangi Oquvchi</b>"))).toBe(true);
    expect((await profile(s.headers)).needsOnboarding).toBe(false);
  });

  it("BR-S11: /ota havolasi bilan kelgan ota-ona raqami ro'yxatda bo'lsa darhol tasdiqlanadi", async () => {
    const mom = phone9();
    const s = await f.student(false);
    await f.prisma.studentProfile.update({
      where: { userId: s.id },
      data: { fullName: "Havola Bola", parentPhones: [`+998${mom}`] },
    });
    const { code } = (
      await f.call("POST", "/internal/parent-code", KEY, {
        from: { id: Number(s.telegramId), first_name: "B" },
      })
    ).json() as { code: string };
    const tg = Number(s.telegramId) + 7;
    f.tgIds.push(BigInt(tg));
    const res = await f.call("POST", "/internal/parent-link", KEY, {
      code,
      from: { id: tg, first_name: "Ona" },
      contact: { phone_number: `998${mom}`, user_id: tg },
    });
    expect(res.json() as ParentLinkResult).toEqual({ status: "approved", studentName: "Havola Bola" });
  });

  it("ruxsat yo'q: xodim va kirmagan foydalanuvchi javob bera olmaydi", async () => {
    expect((await answer(f.teacher, { answer: "none" })).statusCode).toBe(403);
    expect((await f.call("POST", "/me/phone-match", {}, { answer: "none" })).statusCode).toBe(401);
    const s = await f.student(false);
    expect((await answer(s.headers, { answer: "parent" })).statusCode).toBe(404);
    expect((await answer(s.headers, { answer: "x" })).statusCode).toBe(400);
  });
});
