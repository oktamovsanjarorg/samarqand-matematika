import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import { PrismaClient } from "@samarqand/db";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { newStudentNote, parentRequestNote } from "../src/notify/messages";
import { noteHtml, noteRich } from "../src/notify/note";
import { NotifyService } from "../src/notify/notify.service";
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

const similar = [{ fullName: "Ali Valiyev", group: "Kechki", phone: null }];

describe("T-307 xodim xabarlari: bitta ta'rif, ikki ko'rinish", () => {
  it("boy xabar: sarlavha, ism, jadval, ro'yxat va pastda nima qilish kerak", () => {
    const rich = noteRich(newStudentNote("Ali <Vali>", "+998901234567", similar));
    expect(rich.blocks.map((b) => b.type)).toEqual([
      "heading",
      "paragraph",
      "table",
      "paragraph",
      "list",
      "footer",
    ]);
    expect(rich.blocks[1]).toEqual({ type: "paragraph", text: { type: "bold", text: "Ali <Vali>" } });
    expect(rich.blocks.at(-1)).toMatchObject({ type: "footer", text: expect.stringContaining("«🔗»") });
  });

  it("oddiy matn: o'sha faktlar, ism qochiriladi, belgi va qatorlar", () => {
    const html = noteHtml(
      parentRequestNote({ parent: "Ota", student: "Ali <b>", phone: "+998901", flags: ["same_phone"] }),
    );
    expect(html).toBe(
      [
        "<b>👨‍👩‍👦 Ota-ona soʻrovi</b>",
        "Ota-ona: <b>Ota</b>",
        "Farzand: <b>Ali &lt;b&gt;</b>",
        "Telefon: <b>+998901</b>",
        "⚠️ Raqami oʻquvchi raqami bilan bir xil",
        "",
        "<i>Raqamga qoʻngʻiroq qilib tekshiring, keyin tasdiqlang.</i>",
      ].join("\n"),
    );
  });

  it("toStaff: Telegram qabul qilsa boy xabar tugmalari bilan; rad etsa o'sha xabar matn bo'lib", async () => {
    const t = await loginAs(app, { owner: true });
    tgIds.push(t.telegramId);
    const notify = app.get(NotifyService);
    const note = newStudentNote("Ali", "+998901234567");
    const choices = [[{ text: "👤 Guruhsiz", data: "ng:x:-" }]];
    fakeRich.accept = true;
    await notify.toStaff(note, undefined, { choices });
    expect(sentRich.filter((r) => r.chatId === t.telegramId).at(-1)?.choices).toEqual(choices);
    expect(sentMessages.some((m) => m.chatId === t.telegramId)).toBe(false);
    fakeRich.accept = false;
    await notify.toStaff(note, undefined, { choices });
    const plain = sentMessages.filter((m) => m.chatId === t.telegramId);
    expect(plain.map((m) => m.html)).toEqual([noteHtml(note)]);
    expect(plain[0]?.choices).toEqual(choices);
  });
});
