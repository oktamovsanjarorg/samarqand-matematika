import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import { PrismaClient } from "@samarqand/db";
import type { AdminStudentRow } from "@samarqand/shared";
import { internalKey } from "@samarqand/shared/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BOT_TOKEN, createApp, loginAs } from "./helpers";

const prisma = new PrismaClient();
let app: NestFastifyApplication;
let teacher: Record<string, string>;
const tgIds: bigint[] = [];
const courseIds: string[] = [];
const planIds: string[] = [];

type Method = "GET" | "POST" | "PATCH";
const call = (method: Method, url: string, headers: Record<string, string>, payload?: object) =>
  app.inject({ method, url: `/api${url}`, headers, ...(payload ? { payload } : {}) });
const KEY = { "x-internal-key": internalKey(BOT_TOKEN) };

async function newStudent() {
  const s = await loginAs(app, { groupless: true });
  tgIds.push(s.telegramId);
  const me = (await call("GET", "/me", s.headers)).json() as { id: string };
  return { ...s, id: me.id, tg: Number(s.telegramId) };
}
const sharePhone = (tg: number, userId: number, phone = "998 90 123 45 67") =>
  call("POST", "/internal/user-phone", KEY, {
    from: { id: tg, first_name: "U" },
    contact: { phone_number: phone, user_id: userId },
  });

beforeAll(async () => {
  app = await createApp();
  const t = await loginAs(app, { groupless: true, owner: true });
  teacher = t.headers;
  tgIds.push(t.telegramId);
});

afterAll(async () => {
  const users = await prisma.user.findMany({ where: { telegramId: { in: tgIds } }, select: { id: true } });
  const ids = users.map((u) => u.id);
  await prisma.lesson.deleteMany({ where: { topic: { courseId: { in: courseIds } } } });
  await prisma.topic.deleteMany({ where: { courseId: { in: courseIds } } });
  await prisma.course.deleteMany({ where: { id: { in: courseIds } } });
  await prisma.auditLog.deleteMany({ where: { actorId: { in: ids } } });
  await prisma.user.deleteMany({ where: { telegramId: { in: tgIds } } });
  await prisma.plan.deleteMany({ where: { id: { in: planIds } } });
  await prisma.$disconnect();
  await app.close();
});

describe("Onboarding", () => {
  it("yangi o'quvchi: onboarding kerak, kirish yopiq", async () => {
    const s = await newStudent();
    const p = (await call("GET", "/me/profile", s.headers)).json();
    expect(p).toEqual({
      fullName: null,
      hasPhone: false,
      match: null,
      needsOnboarding: true,
      access: { full: false, accepted: false, parentApproved: false, paid: false, mode: "AUTO" },
      member: false,
      hasPractice: false,
    });
  });

  it("BR-S01: ism-familiya kamida ikki so'z, ortiqcha bo'shliq tozalanadi", async () => {
    const s = await newStudent();
    expect((await call("POST", "/me/name", s.headers, { fullName: "Ali" })).statusCode).toBe(400);
    expect((await call("POST", "/me/name", s.headers, { fullName: "Ali 123" })).statusCode).toBe(400);
    const res = await call("POST", "/me/name", s.headers, { fullName: "  Gʻulom   Oʻrinov " });
    expect(res.statusCode).toBe(200);
    expect(res.json().fullName).toBe("Gʻulom Oʻrinov");
    expect((await call("POST", "/me/name", teacher, { fullName: "A B" })).statusCode).toBe(403);
  });

  it("BR-S02: faqat o'z raqami saqlanadi, kalitsiz 401", async () => {
    const s = await newStudent();
    expect((await call("POST", "/internal/user-phone", {}, {})).statusCode).toBe(401);
    expect((await sharePhone(s.tg, s.tg + 1)).json().status).toBe("foreign");
    expect((await sharePhone(1, 1)).json().status).toBe("unknown");
    expect((await sharePhone(s.tg, s.tg)).json().status).toBe("saved");
    const user = await prisma.user.findUniqueOrThrow({ where: { id: s.id } });
    expect(user.phone).toBe("+998901234567");
    await call("POST", "/me/name", s.headers, { fullName: "Ali Valiyev" });
    expect((await call("GET", "/me/profile", s.headers)).json().needsOnboarding).toBe(false);
  });
});

describe("Admin: o'quvchilar", () => {
  it("o'quvchi ro'yxatga kira olmaydi (403)", async () => {
    const s = await newStudent();
    expect((await call("GET", "/admin/students", s.headers)).statusCode).toBe(403);
    expect((await call("POST", `/admin/students/${s.id}/accept`, s.headers)).statusCode).toBe(403);
    expect(
      (await call("PATCH", `/admin/students/${s.id}`, s.headers, { accessMode: "FREE" })).statusCode,
    ).toBe(403);
  });

  it("BR-S03: yangilar ro'yxati, qabul qilish; keyin ismni o'quvchi ham, ustoz ham tuzatadi (BR-S01, T-379)", async () => {
    const s = await newStudent();
    await call("POST", "/me/name", s.headers, { fullName: "Bahrom Qodirov" });
    const fresh = (await call("GET", "/admin/students?filter=new&q=bahrom", teacher)).json();
    expect(fresh.map((r: { id: string }) => r.id)).toContain(s.id);

    const accepted = (await call("POST", `/admin/students/${s.id}/accept`, teacher)).json();
    expect(accepted.acceptedAt).not.toBeNull();
    const after = (await call("GET", "/admin/students?filter=new", teacher)).json();
    expect(after.map((r: { id: string }) => r.id)).not.toContain(s.id);

    const res = await call("POST", "/me/name", s.headers, { fullName: "Bahrom Qodirovich" });
    expect(res.statusCode).toBe(200);
    expect(res.json().fullName).toBe("Bahrom Qodirovich");
    const self = await prisma.auditLog.findMany({ where: { entityId: s.id, action: "student.self_rename" } });
    expect(self).toHaveLength(1);
    // Xuddi shu ism qayta yuborilsa hech narsa yozilmaydi
    await call("POST", "/me/name", s.headers, { fullName: "Bahrom Qodirovich" });
    expect(await prisma.auditLog.count({ where: { entityId: s.id, action: "student.self_rename" } })).toBe(1);
    const renamed = await call("PATCH", `/admin/students/${s.id}`, teacher, { fullName: "Bahrom Qodiriy" });
    expect(renamed.json().fullName).toBe("Bahrom Qodiriy");
    const logs = await prisma.auditLog.findMany({ where: { entityId: s.id } });
    expect(JSON.stringify(logs)).not.toContain("Qodiriy");
  });

  it("T-110: to'lamaganlar filtri — qabul qilingan, AUTO, faol obunasiz; qatorda obuna muddati", async () => {
    const [noSub, free, paid, expired, fresh] = [
      await newStudent(),
      await newStudent(),
      await newStudent(),
      await newStudent(),
      await newStudent(),
    ];
    // t1218: qarzdor ro'yxati faqat faol guruhdagilar; guruhsiz qabul qilingan ("fresh" kabi) to'lov qilmaydi
    const group = await prisma.group.create({ data: { name: `T110 ${Date.now()}` } });
    for (const s of [noSub, free, paid, expired])
      await call("POST", `/admin/students/${s.id}/accept`, teacher, { groupId: group.id });
    const lone = await newStudent();
    await call("POST", `/admin/students/${lone.id}/accept`, teacher);
    await call("PATCH", `/admin/students/${free.id}`, teacher, { accessMode: "FREE" });
    const plan = await prisma.plan.create({
      data: { name: `T110 ${Date.now()}`, priceUzs: 1, durationDays: 30 },
    });
    planIds.push(plan.id);
    const at = (days: number) => new Date(Date.now() + days * 86_400_000);
    await prisma.subscription.createMany({
      data: [
        { userId: paid.id, planId: plan.id, startsAt: at(-1), endsAt: at(29) },
        { userId: expired.id, planId: plan.id, startsAt: at(-31), endsAt: at(-1) },
      ],
    });

    const ids = async (filter: string) =>
      ((await call("GET", `/admin/students?filter=${filter}`, teacher)).json() as AdminStudentRow[]).filter(
        (r) => [noSub, free, paid, expired, fresh, lone].some((s) => s.id === r.id),
      );
    expect((await ids("unpaid")).map((r) => r.id).sort()).toEqual([noSub.id, expired.id].sort());
    const all = await ids("all");
    expect(all.find((r) => r.id === paid.id)?.paidUntil).not.toBeNull();
    expect(all.find((r) => r.id === expired.id)?.paidUntil).toBeNull();
    // Noma'lum filtr "hammasi" deb olinadi
    expect((await ids("nimadir")).length).toBe(6);
    await prisma.studentProfile.updateMany({ where: { groupId: group.id }, data: { groupId: null } });
    await prisma.group.delete({ where: { id: group.id } });
  });

  it("T-127: tugayotganlar — 7 kun ichida tugaydi, uzaytirilmagan, AUTO; bosh sahifada soni", async () => {
    const [soon, renewed, later, free] = [
      await newStudent(),
      await newStudent(),
      await newStudent(),
      await newStudent(),
    ];
    const group = await prisma.group.create({ data: { name: `T127 ${Date.now()}` } });
    for (const s of [soon, renewed, later, free])
      await call("POST", `/admin/students/${s.id}/accept`, teacher, { groupId: group.id });
    await call("PATCH", `/admin/students/${free.id}`, teacher, { accessMode: "FREE" });
    const count = async () =>
      ((await call("GET", "/admin/dashboard", teacher)).json() as { stats: { expiringSoon: number } }).stats
        .expiringSoon;
    const before = await count();
    const plan = await prisma.plan.create({
      data: { name: `T127 ${Date.now()}`, priceUzs: 1, durationDays: 30 },
    });
    planIds.push(plan.id);
    const at = (days: number) => new Date(Date.now() + days * 86_400_000);
    await prisma.subscription.createMany({
      data: [
        { userId: soon.id, planId: plan.id, startsAt: at(-27), endsAt: at(3) },
        { userId: renewed.id, planId: plan.id, startsAt: at(-27), endsAt: at(3) },
        { userId: renewed.id, planId: plan.id, startsAt: at(3), endsAt: at(33) },
        { userId: later.id, planId: plan.id, startsAt: at(-10), endsAt: at(20) },
        { userId: free.id, planId: plan.id, startsAt: at(-27), endsAt: at(3) },
      ],
    });
    const ids = (
      (await call("GET", "/admin/students?filter=expiring", teacher)).json() as AdminStudentRow[]
    ).map((r) => r.id);
    expect(ids).toContain(soon.id);
    for (const s of [renewed, later, free]) expect(ids).not.toContain(s.id);
    // Bosh sahifadagi son ham, ro'yxat ham faqat guruhdagilar: guruhsiz "soon" sanalmaydi
    expect(await count()).toBe(before + 1);
    await prisma.studentProfile.update({ where: { userId: soon.id }, data: { groupId: null } });
    expect(await count()).toBe(before);
    const none = (
      (await call("GET", "/admin/students?filter=expiring", teacher)).json() as AdminStudentRow[]
    ).map((r) => r.id);
    expect(none).not.toContain(soon.id);
    await prisma.studentProfile.updateMany({ where: { groupId: group.id }, data: { groupId: null } });
    await prisma.group.delete({ where: { id: group.id } });
  });

  it("T-123: qatorda faqat tasdiqlangan ota-onalar telefoni", async () => {
    const s = await newStudent();
    await call("POST", `/admin/students/${s.id}/accept`, teacher);
    const { id: studentId } = await prisma.studentProfile.findUniqueOrThrow({
      where: { userId: s.id },
      select: { id: true },
    });
    const [ok, wait] = [await newStudent(), await newStudent()];
    await prisma.parentLink.createMany({
      data: [
        { parentId: ok.id, studentId, status: "APPROVED", phone: "+998901110123" },
        { parentId: wait.id, studentId, status: "PENDING", phone: "+998901110124" },
      ],
    });
    const row = (await call("GET", `/admin/students/${s.id}`, teacher)).json() as {
      student: AdminStudentRow;
    };
    expect(row.student.parentPhones).toEqual(["+998901110123"]);
  });

  it("mavjud boʻlmagan oʻquvchi 404", async () => {
    expect((await call("POST", "/admin/students/yoq/accept", teacher)).statusCode).toBe(404);
  });
});

describe("Kirish rejimi", () => {
  it("BR-A04, BR-S03: FREE pullik darsni ochadi, CLOSED va AUTO (to'lovsiz) yopadi", async () => {
    const s = await newStudent();
    const c = (await call("POST", "/admin/courses", teacher, { title: "Kirish", isPublished: true })).json();
    courseIds.push(c.id);
    const t = (await call("POST", `/admin/courses/${c.id}/topics`, teacher, { title: "M" })).json();
    const l = (
      await call("POST", `/admin/topics/${t.id}/lessons`, teacher, { title: "D", isPublished: true })
    ).json();
    const open = async () => (await call("GET", `/lessons/${l.id}`, s.headers)).statusCode;

    // t1218: qabul qilingan, lekin guruhsiz o'quvchi bepul rejimda ham yopiq (NOT_MEMBER)
    await call("POST", `/admin/students/${s.id}/accept`, teacher);
    await call("PATCH", `/admin/students/${s.id}`, teacher, { accessMode: "FREE" });
    expect(await open()).toBe(403);
    await call("PATCH", `/admin/students/${s.id}`, teacher, { accessMode: "AUTO" });
    const group = await prisma.group.create({ data: { name: `Kirish ${Date.now()}` } });
    await prisma.studentProfile.updateMany({ where: { userId: s.id }, data: { groupId: group.id } });
    expect(await open()).toBe(403);
    await call("PATCH", `/admin/students/${s.id}`, teacher, { accessMode: "FREE" });
    expect(await open()).toBe(200);
    expect((await call("GET", "/me/profile", s.headers)).json().access).toEqual({
      full: true,
      accepted: true,
      parentApproved: false,
      paid: false,
      mode: "FREE",
    });
    await call("PATCH", `/admin/students/${s.id}`, teacher, { accessMode: "CLOSED" });
    expect(await open()).toBe(403);
    expect((await call("PATCH", `/admin/students/${s.id}`, teacher, {})).statusCode).toBe(400);
    await prisma.studentProfile.updateMany({ where: { groupId: group.id }, data: { groupId: null } });
    await prisma.group.delete({ where: { id: group.id } });
  });
});

describe("o'quvchi qidiruvi (T-246)", () => {
  it("so'zlar tartibi va apostrof yozilishi farq qilmaydi; raqam telefon bo'yicha", async () => {
    const s = await newStudent();
    await prisma.studentProfile.upsert({
      where: { userId: s.id },
      update: { fullName: "Qidiruvov Gʻulomjon" },
      create: { userId: s.id, fullName: "Qidiruvov Gʻulomjon" },
    });
    await prisma.user.update({ where: { id: s.id }, data: { phone: "+998935550199" } });
    const find = async (q: string) =>
      (
        (
          await call("GET", `/admin/students?filter=all&q=${encodeURIComponent(q)}`, teacher)
        ).json() as AdminStudentRow[]
      ).map((r) => r.id);
    expect(await find("Gʻulomjon Qidiruvov")).toContain(s.id);
    expect(await find("g'ulomjon qidiruv")).toContain(s.id);
    expect(await find("G‘ulomjon")).toContain(s.id);
    expect(await find("93 555 01 99")).toContain(s.id);
    expect(await find("Qidiruvov Boshqa")).not.toContain(s.id);
  });
});
