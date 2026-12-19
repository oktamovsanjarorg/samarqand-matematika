import { ERROR_CODES, GROUPLESS_MESSAGES_PER_DAY, type MyProfile } from "@samarqand/shared";
import { internalKey } from "@samarqand/shared/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BOT_TOKEN } from "./helpers";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
const groupIds: string[] = [];
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.prisma.studentProfile.updateMany({ where: { groupId: { in: groupIds } }, data: { groupId: null } });
  await f.prisma.group.deleteMany({ where: { id: { in: groupIds } } });
  await f.cleanup();
});

const KEY = { "x-internal-key": internalKey(BOT_TOKEN) };
type Headers = Record<string, string>;

/** O'quvchi uchun ochilgan, lekin guruhsizga yopiq endpoint'lar (prod kodidan: oldin hammasi 200 edi) */
const CLOSED: [string, string][] = [
  ["GET", "/me/school"],
  ["GET", "/me/stats"],
  ["GET", "/me/mistakes"],
  ["GET", "/me/progress"],
  ["GET", "/me/offline-results"],
  ["GET", "/me/recommendations"],
  ["GET", "/me/parent-invite"],
  ["GET", "/billing"],
  ["GET", "/courses"],
  ["GET", "/weekly"],
  ["GET", "/weekly-ranking"],
  ["GET", "/mocks"],
  ["GET", "/quick-tests"],
  ["GET", "/tutor/chats"],
  ["POST", "/tutor/chats"],
  ["POST", "/billing/payments"],
  ["POST", "/me/share-card"],
  ["POST", "/topics/x/attempts"],
  ["POST", "/weekly/x/attempts"],
  ["POST", "/mocks/x/attempts"],
  ["POST", "/quick-tests/x/start"],
  ["POST", "/tutor/chats/x/messages"],
  ["GET", "/lessons/x"],
];
/** Guruhsizga ochiq qolganlar: ro'yxatdan o'tish, profil, ustozga yozish */
const OPEN: [string, string][] = [
  ["GET", "/me"],
  ["GET", "/me/profile"],
  ["GET", "/me/messages"],
];

const code = (r: { json: () => unknown }) => (r.json() as { code?: string }).code;
const statusOf = async (h: Headers, [m, u]: [string, string]) =>
  (await f.call(m as "GET" | "POST", u, h, m === "POST" ? {} : undefined)).statusCode;

describe("t1218: guruhsiz o'quvchiga qat'iy cheklov (server darajasida)", () => {
  it("guruhsiz: yopiq endpoint'lar 403 NOT_MEMBER, ochiqlari ishlaydi", async () => {
    const s = await f.student(true, true);
    for (const r of CLOSED) {
      const res = await f.call(r[0] as "GET" | "POST", r[1], s.headers, r[0] === "POST" ? {} : undefined);
      expect([r[1], res.statusCode, code(res)]).toEqual([r[1], 403, ERROR_CODES.NOT_MEMBER]);
    }
    for (const r of OPEN) expect([r[1], await statusOf(s.headers, r)]).toEqual([r[1], 200]);
    const profile = (await f.call("GET", "/me/profile", s.headers)).json() as MyProfile;
    expect(profile).toMatchObject({ member: false, hasPractice: false });
  });

  it("bepul rejim ham, qabul qilinish ham yetmaydi: faqat qabul + FAOL guruh", async () => {
    const s = await f.student(true, true);
    const sees = async () => (await f.call("GET", "/me/stats", s.headers)).statusCode;
    expect(await sees()).toBe(403); // FREE rejim, guruhsiz
    await f.prisma.studentProfile.update({ where: { userId: s.id }, data: { acceptedAt: new Date() } });
    expect(await sees()).toBe(403); // qabul qilingan, guruhsiz
    const g = await f.prisma.group.create({ data: { name: `Aʼzolik ${Date.now()}`, isActive: false } });
    groupIds.push(g.id);
    await f.prisma.studentProfile.update({ where: { userId: s.id }, data: { groupId: g.id } });
    expect(await sees()).toBe(403); // nofaol guruh
    await f.prisma.group.update({ where: { id: g.id }, data: { isActive: true } });
    expect(await sees()).toBe(200); // guruhga qo'shilgach hammasi ochiladi
    expect(((await f.call("GET", "/me/profile", s.headers)).json() as MyProfile).member).toBe(true);
    await f.prisma.studentProfile.update({ where: { userId: s.id }, data: { acceptedAt: null } });
    expect(await sees()).toBe(403); // guruhda, lekin qabul qilinmagan
  });

  it("guruhdagi o'quvchida eski cheklovlar (BR-A04) o'zgarmaydi: LOCKED, NOT_MEMBER emas", async () => {
    const s = await f.student(false);
    expect((await f.call("GET", "/me/stats", s.headers)).statusCode).toBe(200);
    expect((await f.call("GET", "/me/profile", s.headers)).json()).toMatchObject({ member: true });
  });

  it("xodim (o'quvchi ko'rinishida ham) va ota-ona cheklanmaydi", async () => {
    const asStudent = await f.call("POST", "/auth/view", f.teacher, { view: "STUDENT" });
    const token = (asStudent.json() as { token: string }).token;
    expect((await f.call("GET", "/me/stats", { authorization: `Bearer ${token}` })).statusCode).toBe(200);
    const p = await f.student(false, true);
    await f.prisma.user.update({ where: { id: p.id }, data: { role: "PARENT" } });
    expect((await f.call("GET", "/me/children", p.headers)).statusCode).toBe(200);
  });

  it("guruhsizga ota-ona havolasi berilmaydi (ustozga so'rov yog'ilmasin)", async () => {
    const lone = await f.student(true, true);
    const from = { id: Number(lone.telegramId), first_name: "G" };
    expect((await f.call("POST", "/internal/parent-code", KEY, { from })).json()).toEqual({ code: null });
    const member = await f.student();
    const own = { id: Number(member.telegramId), first_name: "A" };
    const got = (await f.call("POST", "/internal/parent-code", KEY, { from: own })).json() as {
      code: string | null;
    };
    expect(got.code).toMatch(/^[0-9A-F]{8}$/);
  });

  it("bot /start: guruhsizga member=false (ilova tugmasi o'rniga 'kuting' matni)", async () => {
    const lone = await f.student(true, true);
    const seen = await f.call("POST", "/internal/user-seen", KEY, {
      from: { id: Number(lone.telegramId), first_name: "G" },
    });
    expect(seen.json()).toMatchObject({ role: "STUDENT", member: false });
  });
});

describe("t1218: ustozga halaqit bermaslik", () => {
  it(`guruhsiz sutkada ${GROUPLESS_MESSAGES_PER_DAY} ta xabar; ustozga bot xabari bitta`, async () => {
    const s = await f.student(true, true);
    const before = f.messagesTo(f.teacherTg).length;
    for (let i = 0; i < GROUPLESS_MESSAGES_PER_DAY; i++) {
      const res = await f.call("POST", "/me/messages", s.headers, { text: `Savol ${i}` });
      expect(res.statusCode).toBe(200);
    }
    expect(f.messagesTo(f.teacherTg).length - before).toBe(1);
    const extra = await f.call("POST", "/me/messages", s.headers, { text: "Yana" });
    expect(extra.statusCode).toBe(429);
    const viaBot = await f.call("POST", "/internal/message", KEY, {
      from: { id: Number(s.telegramId), first_name: "G" },
      text: "Botdan",
    });
    expect(viaBot.json()).toEqual({ status: "limit" });
    expect(f.messagesTo(f.teacherTg).length - before).toBe(1);
  });

  it("guruhdagi o'quvchi uchun soatlik chegara o'zgarmagan (20/soat)", async () => {
    const s = await f.student();
    for (let i = 0; i < GROUPLESS_MESSAGES_PER_DAY + 1; i++)
      expect((await f.call("POST", "/me/messages", s.headers, { text: `Savol ${i}` })).statusCode).toBe(200);
  });

  it("bepul dars e'loni va guruhsizlarga bormaydi", async () => {
    const lone = await f.student(true, true);
    const member = await f.student(true);
    const course = (
      await f.call("POST", "/admin/courses", f.teacher, { title: `Aʼzolik ${Date.now()}`, isPublished: true })
    ).json() as { id: string };
    const topic = (
      await f.call("POST", `/admin/courses/${course.id}/topics`, f.teacher, { title: "Mavzu" })
    ).json() as { id: string };
    const lesson = (
      await f.call("POST", `/admin/topics/${topic.id}/lessons`, f.teacher, {
        title: "Bepul dars",
        isFree: true,
        isPublished: true,
      })
    ).json() as { id: string };
    expect((await f.call("POST", `/admin/lessons/${lesson.id}/announce`, f.teacher)).statusCode).toBe(200);
    expect(f.messagesTo(member.telegramId).some((m) => m.includes("Bepul dars"))).toBe(true);
    expect(f.messagesTo(lone.telegramId)).toEqual([]);
    await f.prisma.lesson.deleteMany({ where: { id: lesson.id } });
    await f.prisma.topic.deleteMany({ where: { id: topic.id } });
    await f.prisma.course.deleteMany({ where: { id: course.id } });
  });
});
