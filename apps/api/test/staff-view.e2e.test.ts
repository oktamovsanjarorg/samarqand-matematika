import type { AuthResponse, ChildView, MyProfile, StudentQuickRow, ViewStudent } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
const quickIds: string[] = [];
const groupIds: string[] = [];
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.prisma.quickTest.deleteMany({ where: { id: { in: quickIds } } });
  await f.prisma.group.deleteMany({ where: { id: { in: groupIds } } });
  await f.cleanup();
});

const bearer = (a: AuthResponse) => ({ authorization: `Bearer ${a.token}` });
async function view(headers: Record<string, string>, body: object) {
  const res = await f.call("POST", "/auth/view", headers, body);
  expect(res.statusCode).toBe(200);
  return res.json() as AuthResponse;
}
async function assistant(permissions: ("STUDENTS" | "TESTS")[]) {
  const a = await f.student(false);
  await f.prisma.user.update({ where: { id: a.id }, data: { role: "ASSISTANT", permissions } });
  return a;
}
const profileId = async (userId: string) =>
  (await f.prisma.studentProfile.findUniqueOrThrow({ where: { userId } })).id;

describe("BR-A07, T-351: xodim ilovani boshqa rol ko'rinishida ochadi", () => {
  it("ruxsat yo'q: o'quvchi va ota-ona 403, mehmon 401, noto'g'ri ko'rinish 400", async () => {
    const s = await f.student();
    expect((await f.call("POST", "/auth/view", s.headers, { view: "PARENT" })).statusCode).toBe(403);
    await f.prisma.user.update({ where: { id: s.id }, data: { role: "PARENT" } });
    expect((await f.call("POST", "/auth/view", s.headers, { view: "STUDENT" })).statusCode).toBe(403);
    expect((await f.call("POST", "/auth/view", {}, { view: "STUDENT" })).statusCode).toBe(401);
    expect((await f.call("POST", "/auth/view", f.teacher, { view: "TEACHER" })).statusCode).toBe(400);
    const mixed = { view: "STUDENT", studentId: s.id };
    expect((await f.call("POST", "/auth/view", f.teacher, mixed)).statusCode).toBe(400);
  });

  it("o'quvchi ko'rinishi: onboarding'siz, to'liq kirish; admin yopiq; bazadagi rol o'zgarmaydi", async () => {
    const a = await view(f.teacher, { view: "STUDENT" });
    expect(a.user).toMatchObject({
      role: "STUDENT",
      permissions: [],
      staffView: { preview: false, pick: true },
    });
    expect(a.profile).toMatchObject({ needsOnboarding: false, access: { full: true } });
    expect((await f.call("GET", "/me/profile", bearer(a))).json() as MyProfile).toMatchObject({
      needsOnboarding: false,
    });
    expect((await f.call("GET", "/me/stats", bearer(a))).statusCode).toBe(200);
    expect((await f.call("GET", "/admin/dashboard", bearer(a))).statusCode).toBe(403);
    expect((await f.call("GET", "/me/children", bearer(a))).statusCode).toBe(403);
    // Asl token ishlashda davom etadi, rol bazada o'sha
    expect((await f.call("GET", "/admin/dashboard", f.teacher)).statusCode).toBe(200);
    const u = await f.prisma.user.findUniqueOrThrow({ where: { id: a.user.id } });
    expect(u.role).toBe("TEACHER");
    expect(await f.prisma.auditLog.count({ where: { actorId: u.id, action: "staff.view" } })).toBe(1);
  });

  it("ko'rinish ichidan boshqasiga o'tadi; muddat uzaymaydi", async () => {
    const a = await view(f.teacher, { view: "STUDENT" });
    const b = await view(bearer(a), { view: "PARENT" });
    expect(b.user.role).toBe("PARENT");
    const exp = (t: string) =>
      (JSON.parse(Buffer.from(t.split(".")[1] ?? "", "base64url").toString()) as { exp: number }).exp;
    expect(Math.abs(exp(b.token) - exp(a.token))).toBeLessThanOrEqual(1);
    expect((await f.call("GET", "/me/children", bearer(b))).json()).toEqual([]);
  });

  it("ustozning o'z farzandi ota-ona ko'rinishida chiqadi; begona o'quvchi 404", async () => {
    const [mine, other] = [await f.student(), await f.student()];
    const me = (await f.call("GET", "/me", f.teacher)).json() as { id: string };
    const studentId = await profileId(mine.id);
    await f.prisma.parentLink.create({
      data: { parentId: me.id, studentId, status: "APPROVED", phone: "998900000000" },
    });
    const h = bearer(await view(f.teacher, { view: "PARENT" }));
    expect(((await f.call("GET", "/me/children", h)).json() as ChildView[]).map((c) => c.studentId)).toEqual([
      studentId,
    ]);
    expect((await f.call("GET", `/me/children/${studentId}`, h)).statusCode).toBe(200);
    expect((await f.call("GET", `/me/children/${await profileId(other.id)}`, h)).statusCode).toBe(404);
  });

  it("tanlangan o'quvchi: faqat o'sha, to'lov yopiq; «Oʻquvchilar» huquqi yo'q yoki olinsa yopiladi", async () => {
    const [s, other] = [await f.student(), await f.student()];
    const id = await profileId(s.id);
    const a = await assistant(["STUDENTS"]);
    const v = await view(a.headers, { view: "PARENT", studentId: s.id });
    expect(v.user.staffView).toEqual({ preview: true, pick: true });
    // Ilova sahifani yangilaganda: tanlangan o'quvchi saqlanadi, jurnal takrorlanmaydi
    const h = bearer(await view(bearer(v), { view: "PARENT" }));
    expect(await f.prisma.auditLog.count({ where: { actorId: a.id, action: "staff.view" } })).toBe(1);
    expect((await f.call("GET", "/me/children", h)).json()).toMatchObject([
      { studentId: id, status: "APPROVED" },
    ]);
    for (const path of ["", "/progress"])
      expect((await f.call("GET", `/me/children/${id}${path}`, h)).statusCode).toBe(200);
    expect((await f.call("GET", `/me/children/${await profileId(other.id)}`, h)).statusCode).toBe(404);
    expect((await f.call("GET", `/me/children/${id}/billing`, h)).statusCode).toBe(404);

    await f.prisma.user.update({ where: { id: a.id }, data: { permissions: ["TESTS"] } });
    expect((await f.call("GET", `/me/children/${id}`, h)).statusCode).toBe(404);
    const body = { view: "PARENT", studentId: s.id };
    expect((await f.call("POST", "/auth/view", a.headers, body)).statusCode).toBe(403);
    // Xodimlikdan chiqarilsa ko'rinish ham tugaydi
    await f.prisma.user.update({ where: { id: a.id }, data: { role: "STUDENT", permissions: [] } });
    expect((await f.call("GET", "/me/children", h)).statusCode).toBe(403);
  });

  it("T-373: ota-ona ko'rinishida o'quvchi qidiradi; ruxsat yo'q: o'quvchi va «Oʻquvchilar» huquqisiz yordamchi 403", async () => {
    const s = await f.student();
    const name = `Korinish${[...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("")}`;
    await f.prisma.studentProfile.update({ where: { userId: s.id }, data: { fullName: `${name} Aliyev` } });
    const find = (h: Record<string, string>, q: string) =>
      f.call("GET", `/auth/view/students?q=${encodeURIComponent(q)}`, h);
    const h = bearer(await view(f.teacher, { view: "PARENT" }));
    const id = await profileId(s.id);
    expect((await find(h, name)).json() as ViewStudent[]).toEqual([
      { id: s.id, studentId: id, name: `${name} Aliyev`, group: null },
    ]);
    expect((await find(h, "a")).json()).toEqual([]);
    expect((await find({}, name)).statusCode).toBe(401);
    expect((await find(s.headers, name)).statusCode).toBe(403);
    const a = await assistant(["TESTS"]);
    expect((await find(a.headers, name)).statusCode).toBe(403);
    expect((await view(a.headers, { view: "PARENT" })).user.staffView).toEqual({
      preview: false,
      pick: false,
    });
  });

  it("T-373: tanlangan o'quvchi birinchi, ustozning o'z farzandi ham ro'yxatda qoladi", async () => {
    const [mine, other] = [await f.student(), await f.student()];
    const me = (await f.call("GET", "/me", f.teacher)).json() as { id: string };
    const own = await profileId(mine.id);
    await f.prisma.parentLink.create({
      data: { parentId: me.id, studentId: own, status: "APPROVED", phone: "998900000000" },
    });
    const h = bearer(await view(f.teacher, { view: "PARENT", studentId: other.id }));
    const ids = ((await f.call("GET", "/me/children", h)).json() as ChildView[]).map((c) => c.studentId);
    expect(ids[0]).toBe(await profileId(other.id));
    expect(ids).toContain(own);
    expect((await f.call("GET", `/me/children/${own}`, h)).statusCode).toBe(200);
  });

  it("BR-QT05: guruhga ochilgan test ham ko'rinadi; sinov urinishi o'ringa kirmaydi", async () => {
    const g = await f.prisma.group.create({ data: { name: "Korinish guruhi" } });
    groupIds.push(g.id);
    const a = await view(f.teacher, { view: "STUDENT" });
    const s = await f.student();
    const t = await f.prisma.quickTest.create({
      data: {
        title: "Korinish testi",
        questionCount: 1,
        sections: [{ title: "", from: 1, to: 1, type: "choice", options: 4, points: 1 }],
        answerKey: [{ t: "choice", v: ["a"] }],
        publishedAt: new Date(),
        groupIds: [g.id],
        attempts: {
          create: [
            { userId: a.user.id, submittedAt: new Date(), score: 1, maxScore: 1 },
            { userId: s.id, submittedAt: new Date(), score: 0, maxScore: 1 },
          ],
        },
      },
      include: { attempts: true },
    });
    quickIds.push(t.id);
    const list = (await f.call("GET", "/quick-tests", bearer(a))).json() as StudentQuickRow[];
    expect(list.map((x) => x.id)).toContain(t.id);
    const results = (await f.call("GET", `/admin/quick-tests/${t.id}/results`, f.teacher)).json() as {
      rows: { userId: string }[];
    };
    expect(results.rows.map((r) => r.userId)).toEqual([s.id]);
  });
});
