import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import { PrismaClient } from "@samarqand/db";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { attendanceParentCard, weeklyParentCard } from "../src/notify/parent-cards";
import { NotifyService } from "../src/notify/notify.service";
import { richCard } from "../src/notify/rich-card";
import { createApp, fakeRich, loginAs, sentMessages, sentRich } from "./helpers";

const prisma = new PrismaClient();
let app: NestFastifyApplication;
const tgIds: bigint[] = [];

beforeAll(async () => {
  app = await createApp();
});

afterAll(async () => {
  fakeRich.accept = false;
  await prisma.user.deleteMany({ where: { telegramId: { in: tgIds } } });
  await prisma.$disconnect();
  await app.close();
});

describe("T-306 boy xabar kartochkasi", () => {
  it("haftalik test: sarlavha, ism va o'rin, jadvalda natija: natija qalin, foiz va o'rin bilan", () => {
    const rich = richCard(
      weeklyParentCard("Ali <b>", "Algebra", { score: 18, total: 25, place: 3, participants: 40 }),
    );
    expect(rich.blocks[0]).toEqual({ type: "heading", size: 3, text: "Haftalik test: Algebra" });
    // Matn HTML emas: ismdagi belgilar o'zgarmay boradi va xabarni buzmaydi
    expect(rich.blocks[1]).toEqual({
      type: "paragraph",
      text: [{ type: "bold", text: "Ali <b>" }, " · 3/40-oʻrin · 72%"],
    });
    const table = rich.blocks[2];
    expect(table?.type).toBe("table");
    const cells = table?.type === "table" ? table.cells : [];
    expect(cells[0]?.[1]?.text).toEqual({ type: "bold", text: "✅ 18/25 (72%)" });
  });

  it("R-12: davomat kartochkasida sarlavha javobning o'zi, ostida sana va guruh, jadvalda uy vazifasi va izoh", () => {
    const rich = richCard(
      attendanceParentCard({
        child: "Vali",
        status: "ABSENT",
        date: "07.12.2026",
        group: "Kechki",
        homework: null,
        note: "kasal",
        correction: false,
      }),
    );
    expect(rich.blocks[0]).toEqual({ type: "heading", size: 3, text: "Vali darsga kelmadi" });
    expect(rich.blocks[1]).toEqual({ type: "paragraph", text: "Dushanba, 7-dekabr, Kechki" });
    const table = rich.blocks[2];
    const rows = table?.type === "table" ? table.cells.map((r) => r.map((c) => c.text)) : [];
    expect(rows).toEqual([["Ustoz", "kasal"]]);
  });

  it("Telegram qabul qilsa faqat boy xabar ketadi; rad etsa o'sha matn oddiy xabar bo'lib ketadi", async () => {
    const u = await loginAs(app);
    tgIds.push(u.telegramId);
    const { id } = await prisma.user.findUniqueOrThrow({ where: { telegramId: u.telegramId } });
    const notify = app.get(NotifyService);
    const card = weeklyParentCard("Ali", "Algebra", null);
    const plain = () => sentMessages.filter((m) => m.chatId === u.telegramId);

    fakeRich.accept = true;
    expect(await notify.cardToUser(id, card, "matn")).toBe(true);
    expect(sentRich.filter((r) => r.chatId === u.telegramId)).toHaveLength(1);
    expect(plain()).toHaveLength(0);

    fakeRich.accept = false;
    expect(await notify.cardToUser(id, card, "matn")).toBe(true);
    expect(plain().map((m) => m.html)).toEqual(["matn"]);
  });
});
