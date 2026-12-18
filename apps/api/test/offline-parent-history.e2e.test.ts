import type { AdminOfflineTestDetail } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
const testIds: string[] = [];
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.prisma.offlineTest.deleteMany({ where: { id: { in: testIds } } });
  await f.cleanup();
});

describe("R-12: offline natija xabari ota-onaga", () => {
  it("birinchi qator natija, tugma natija sahifasini ochadi; oldingi oy natijasi va o'rni yoziladi", async () => {
    const tag = [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");
    const student = await f.student();
    const parent = await f.student(false);
    await f.prisma.user.update({ where: { id: parent.id }, data: { role: "PARENT" } });
    await f.prisma.studentProfile.update({
      where: { userId: student.id },
      data: { fullName: `Natija ${tag}` },
    });
    const profile = await f.prisma.studentProfile.findUniqueOrThrow({ where: { userId: student.id } });
    await f.prisma.parentLink.create({
      data: { parentId: parent.id, studentId: profile.id, status: "APPROVED", phone: "998900000072" },
    });
    const upload = async (title: string, date: string, csv: string) => {
      const t = (
        await f.call("POST", "/admin/offline-tests", f.teacher, {
          title,
          date,
          csv,
          sections: [],
          groupIds: [],
        })
      ).json() as AdminOfflineTestDetail;
      testIds.push(t.id);
      return t;
    };

    // Noyabr: ikki kishi, bizning o'quvchi 1 ball bilan ikkinchi
    const nov = await upload(
      `Noyabr ${tag}`,
      "2026-11-20",
      `Ism;Q1;Q2\nNatija ${tag};1;0\nBoshqa ${tag};1;1\n`,
    );
    expect((await f.call("POST", `/admin/offline-tests/${nov.id}/publish`, f.teacher)).statusCode).toBe(200);
    const dec = await upload(`Dekabr ${tag}`, "2026-12-05", `Ism;Q1;Q2\nNatija ${tag};1;1\n`);
    const res = await f.call("POST", `/admin/offline-tests/${dec.id}/publish`, f.teacher);
    expect(res.json()).toMatchObject({ parents: 1 });

    const msg = f.messagesTo(parent.telegramId).at(-1) ?? "";
    expect(msg.split("\n")[0]).toMatch(new RegExp(`^<b>Dekabr ${tag}: \\S+</b>$`));
    expect(msg).toContain(`<b>Natija ${tag}</b> 1 kishidan 1-oʻrinni oldi`);
    expect(msg).toMatch(/\nNoyabrda \S+, 2-oʻrin edi\.$/);
    expect(f.buttonsTo(parent.telegramId).at(-1)).toMatchObject({ text: "Natijani ochish", webApp: true });
  });
});
