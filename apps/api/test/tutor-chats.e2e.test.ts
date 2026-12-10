import type { MyTutorChatRow, TutorChatView } from "@samarqand/shared";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { freeContext } from "../src/tutor/tutor-context";
import { testAi } from "./helpers";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
const testIds: string[] = [];
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.prisma.quickTest.deleteMany({ where: { id: { in: testIds } } });
  await f.cleanup();
});
beforeEach(() => {
  testAi.tutorCalls.length = 0;
  testAi.reply = () => "Qani, boshladik";
});

type Headers = Record<string, string>;
const open = async (h: Headers, fresh?: boolean) =>
  (await f.call("POST", "/tutor/chats", h, { mode: "FREE", fresh })).json() as TutorChatView;
const say = (h: Headers, id: string, text: string) =>
  f.call("POST", `/tutor/chats/${id}/messages`, h, { text });

/** O'quvchi boshlagan, topshirmagan tez test */
async function running(userId: string, startedAt: Date, deadlineAt: Date | null) {
  const t = await f.prisma.quickTest.create({
    data: {
      title: "T-353",
      questionCount: 5,
      sections: [],
      publishedAt: startedAt,
      attempts: { create: { userId, startedAt, deadlineAt } },
    },
    select: { id: true, attempts: { select: { id: true } } },
  });
  testIds.push(t.id);
  return t.attempts[0]?.id ?? "";
}
const inHours = (h: number) => new Date(Date.now() + h * 3600_000);

describe("AI yordamchi: tez test himoyasi va suhbatlar (T-353)", () => {
  it("BR-T01: tez test yechilayotganda yordamchi o'chiq, topshirilgach ochiladi", async () => {
    const s = await f.student();
    const chat = await open(s.headers);
    const attempt = await running(s.id, inHours(0), inHours(1));
    const r = await say(s.headers, chat.id, "Kasrlarni qanday qo'shamiz?");
    expect(r.statusCode).toBe(403);
    expect(r.json()).toMatchObject({ code: "AI_BLOCKED" });
    expect(testAi.tutorCalls).toHaveLength(0);

    await f.prisma.quickAttempt.update({ where: { id: attempt }, data: { submittedAt: new Date() } });
    expect((await say(s.headers, chat.id, "Kasrlarni qanday qo'shamiz?")).statusCode).toBe(200);
  });

  it("BR-T01: muddati o'tgan yoki bir kundan oldin tashlab ketilgan test yordamchini yopib qo'ymaydi", async () => {
    const s = await f.student();
    const chat = await open(s.headers);
    await running(s.id, inHours(-3), inHours(-1));
    await running(s.id, inHours(-25), null);
    expect((await say(s.headers, chat.id, "Salom")).statusCode).toBe(200);
    await running(s.id, inHours(-2), null);
    expect((await say(s.headers, chat.id, "Salom")).statusCode).toBe(403);
  });

  it("yangi suhbat ochiladi, bo'shi ko'paymaydi, eskisi ro'yxatda qoladi; boshqaga ko'rinmaydi, ota-onaga 403", async () => {
    const s = await f.student();
    const first = await open(s.headers);
    expect((await open(s.headers, true)).id).toBe(first.id);
    await say(s.headers, first.id, "Logarifm nima?");
    const second = await open(s.headers, true);
    expect(second.id).not.toBe(first.id);
    expect(second.messages).toEqual([]);
    expect((await open(s.headers)).id).toBe(second.id);

    const list = async (h: Headers) => (await f.call("GET", "/tutor/chats", h)).json() as MyTutorChatRow[];
    expect((await list(s.headers)).map((c) => [c.id, c.title])).toEqual([[first.id, "Logarifm nima?"]]);
    const other = await f.student();
    expect(await list(other.headers)).toEqual([]);
    await f.prisma.user.update({ where: { id: other.id }, data: { role: "PARENT" } });
    expect((await f.call("GET", "/tutor/chats", other.headers)).statusCode).toBe(403);
  });

  it("BR-R01: kuchsiz mavzular yordamchi kontekstiga tushadi", () => {
    expect(freeContext([])).not.toContain("qiynalayotgan");
    expect(freeContext([{ topicTitle: "Kasrlar", percent: 40 }])).toContain("Kasrlar (40% to'g'ri)");
  });
});
