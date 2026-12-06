import { spawnSync } from "node:child_process";
import { DOCX_TYPE, type QuestionImportResult } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FULL_ASSISTANT } from "./helpers";
import { weeklyFixture } from "./weekly-fixture";

/** Test uchun .docx: markdown dan pandoc bilan (formulalar Word tenglamasi bo'ladi) */
const docx = (md: string) => spawnSync("pandoc", ["-f", "markdown", "-t", "docx"], { input: md }).stdout;
const hasPandoc = spawnSync("pandoc", ["--version"]).status === 0;

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let topicId: string;
beforeAll(async () => {
  f = await weeklyFixture();
  const qs = await f.questions();
  topicId = (await f.prisma.question.findUniqueOrThrow({ where: { id: qs[0] ?? "" } })).topicId;
});
afterAll(() => f.cleanup());

const upload = (body: Buffer, dryRun: boolean, headers: Record<string, string> = f.teacher) =>
  f.app.inject({
    method: "POST",
    url: `/api/admin/topics/${topicId}/questions/import-word${dryRun ? "?dryRun=1" : ""}`,
    headers: { ...headers, "content-type": DOCX_TYPE },
    payload: body,
  });

const MD = `Kasrlar testi

1. $\\frac{1}{2}+\\frac{1}{4}$ ni hisoblang.

A) $\\frac{3}{4}$ B) $\\frac{2}{6}$ C) 1

Javob: A

2. $2x+3=7$ bo'lsa, $x$ ni toping.

Javob: 2
`;

describe.skipIf(!hasPandoc)("Word'dan savol import (T-026)", () => {
  it("oldindan ko'rish: formulalar LaTeX bo'lib keladi; saqlashda qoralama savollar", async () => {
    const file = docx(MD);
    const dry = (await upload(file, true)).json() as QuestionImportResult;
    expect(dry.errors).toEqual([]);
    expect(dry.ready.map((r) => r.type)).toEqual(["SINGLE", "NUMERIC"]);
    expect(dry.ready[0]?.text).toContain("\\frac{1}{2}");
    expect(dry.created).toBe(0);
    const saved = (await upload(file, false)).json() as QuestionImportResult;
    expect(saved.created).toBe(2);
  });

  it("savolsiz fayl va .docx bo'lmagan fayl 400", async () => {
    expect((await upload(docx("Shunchaki matn"), true)).statusCode).toBe(400);
    expect((await upload(Buffer.from("bu docx emas"), true)).statusCode).toBe(400);
  });
});

describe("Word importi: ruxsat yo'q (T-026)", () => {
  it("o'quvchi va CONTENT huquqisiz yordamchi 403, tokensiz 401", async () => {
    const pupil = await f.student();
    const helper = await f.student(false);
    await f.prisma.user.update({
      where: { id: helper.id },
      data: { ...FULL_ASSISTANT, permissions: FULL_ASSISTANT.permissions.filter((p) => p !== "CONTENT") },
    });
    const body = Buffer.from("x");
    expect((await upload(body, true, pupil.headers)).statusCode).toBe(403);
    expect((await upload(body, true, helper.headers)).statusCode).toBe(403);
    expect((await upload(body, true, {})).statusCode).toBe(401);
  });
});
