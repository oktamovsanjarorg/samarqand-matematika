import type { AuthResponse } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.cleanup();
});

const bearer = (a: AuthResponse) => ({ authorization: `Bearer ${a.token}` });
const open = (headers: Record<string, string>, studentId: string) =>
  f.call("POST", "/auth/view", headers, { view: "STUDENT", studentId });
const exp = (t: string) =>
  (JSON.parse(Buffer.from(t.split(".")[1] ?? "", "base64url").toString()) as { exp: number }).exp;

describe("BR-A07: ega oʻquvchi ilovasini aynan oʻquvchidek, faqat oʻqish rejimida koʻradi", () => {
  it("ruxsat yoʻq: oʻquvchi, yordamchi (hamma huquq bilan ham), kalitsiz; yoʻq oʻquvchi 404", async () => {
    const [s, other, a] = [await f.student(), await f.student(), await f.student()];
    await f.prisma.user.update({
      where: { id: a.id },
      data: { role: "ASSISTANT", permissions: ["STUDENTS", "TESTS", "PAYMENTS"] },
    });
    expect((await open(other.headers, s.id)).statusCode).toBe(403);
    expect((await open(a.headers, s.id)).statusCode).toBe(403);
    expect((await open({}, s.id)).statusCode).toBe(401);
    expect((await open(f.teacher, "yoq-oquvchi")).statusCode).toBe(404);
    expect((await open(f.teacher, a.id)).statusCode).toBe(404);
    expect((await f.call("GET", "/auth/view/current", f.teacher)).statusCode).toBe(403);
    expect(await f.prisma.auditLog.count({ where: { action: "staff.view_student", entityId: s.id } })).toBe(
      0,
    );
  });

  it("ega ochadi: oʻquvchining oʻz javoblari, audit yozuvi, token ≤ 30 daqiqa", async () => {
    const s = await f.student();
    await f.prisma.studentProfile.update({ where: { userId: s.id }, data: { fullName: "Korinish Sinov" } });
    const res = await open(f.teacher, s.id);
    expect(res.statusCode).toBe(200);
    const a = res.json() as AuthResponse;
    expect(a.user).toMatchObject({
      id: s.id,
      role: "STUDENT",
      permissions: [],
      staffView: { readOnly: true, studentName: "Korinish Sinov" },
    });
    expect(exp(a.token) - Math.floor(Date.now() / 1000)).toBeLessThanOrEqual(30 * 60);
    // Alohida xulosa emas: oʻquvchining oʻz tokeni bilan olingan javobning aynan oʻzi
    for (const path of ["/me", "/me/profile", "/me/stats", "/me/children"]) {
      const own = await f.call("GET", path, s.headers);
      const seen = await f.call("GET", path, bearer(a));
      expect(seen.statusCode, path).toBe(own.statusCode);
      expect(seen.json(), path).toEqual(own.json());
    }
    const log = await f.prisma.auditLog.findMany({ where: { action: "staff.view_student", entityId: s.id } });
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({
      entity: "User",
      actorId: (await f.call("GET", "/me", f.teacher)).json().id,
    });
    expect(log[0]?.createdAt.getTime()).toBeGreaterThan(Date.now() - 60_000);
    // Sahifa yangilansa sessiya tiklanadi, jurnal takrorlanmaydi
    const cur = await f.call("GET", "/auth/view/current", bearer(a));
    expect(cur.statusCode).toBe(200);
    expect((cur.json() as AuthResponse).token).toBe(a.token);
    expect(await f.prisma.auditLog.count({ where: { action: "staff.view_student", entityId: s.id } })).toBe(
      1,
    );
    // Admin endpointlari yopiq; asl token ishlashda davom etadi
    expect((await f.call("GET", "/admin/dashboard", bearer(a))).statusCode).toBe(403);
    expect((await f.call("GET", "/admin/dashboard", f.teacher)).statusCode).toBe(200);
  });

  it("yozuvchi amallar serverda bloklanadi (403): xabar, ism, test, oʻchirish; hech narsa yozilmaydi", async () => {
    const s = await f.student();
    const a = (await open(f.teacher, s.id)).json() as AuthResponse;
    const before = await f.prisma.studentProfile.findUniqueOrThrow({ where: { userId: s.id } });
    const attempts = [
      ["POST", "/me/messages", { text: "salom" }],
      ["POST", "/me/name", { fullName: "Boshqa Ism" }],
      ["POST", "/topics/x/attempts", {}],
      ["POST", "/attempts/x/submit", {}],
      ["POST", "/weekly-attempts/x/submit", {}],
      ["POST", "/quick-attempts/x/submit", {}],
      ["POST", "/tutor/chats", { mode: "FREE" }],
      ["POST", "/auth/view", { view: "PARENT" }],
      ["DELETE", "/weekly-attempts/x/photos/y", undefined],
    ] as const;
    for (const [method, url, body] of attempts) {
      const res = await f.call(method, url, bearer(a), body);
      expect(res.statusCode, `${method} ${url}`).toBe(403);
    }
    expect(await f.prisma.directMessage.count({ where: { userId: s.id } })).toBe(0);
    const after = await f.prisma.studentProfile.findUniqueOrThrow({ where: { userId: s.id } });
    expect(after.fullName).toBe(before.fullName);
    expect(await f.prisma.topicAttempt.count({ where: { userId: s.id } })).toBe(0);
    // O'quvchiga hech narsa ketmaydi
    expect(f.messagesTo(s.telegramId)).toEqual([]);
  });

  it("ega roli olinsa yoki oʻquvchi oʻchsa token darhol kuchini yoʻqotadi", async () => {
    const [s, t2] = [await f.student(), await f.student()];
    await f.prisma.user.update({ where: { id: t2.id }, data: { role: "TEACHER" } });
    const a = (await open(t2.headers, s.id)).json() as AuthResponse;
    expect((await f.call("GET", "/me/stats", bearer(a))).statusCode).toBe(200);
    await f.prisma.user.update({
      where: { id: t2.id },
      data: { role: "ASSISTANT", permissions: ["STUDENTS"] },
    });
    expect((await f.call("GET", "/me/stats", bearer(a))).statusCode).toBe(403);
    await f.prisma.user.update({ where: { id: t2.id }, data: { role: "TEACHER" } });
    await f.prisma.user.update({ where: { id: s.id }, data: { role: "PARENT" } });
    expect((await f.call("GET", "/me/stats", bearer(a))).statusCode).toBe(401);
  });
});
