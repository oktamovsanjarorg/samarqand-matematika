import "reflect-metadata";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Type } from "@nestjs/common";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { Test } from "@nestjs/testing";
import { signInitData } from "@samarqand/shared/server";
import { AGENT_MODEL, type AgentModel } from "../src/ai/agent-model";
import { AppModule } from "../src/app.module";
import {
  TELEGRAM_TRANSPORT,
  type ChoiceButton,
  type LinkButton,
  type TelegramTransport,
} from "../src/notify/telegram-transport";
import type { RichMessage } from "../src/notify/rich-card";
import { loadEnv } from "../src/config/env";
import { configureApp } from "../src/setup";
import { PrismaService } from "../src/prisma/prisma.service";
import { STAFF_PERMISSIONS, type DraftVerdict, type SolutionVerdict } from "@samarqand/shared";
import {
  AI_PROVIDER,
  type DraftCheckInput,
  type SolutionCheckInput,
  type TutorInput,
} from "../src/ai/ai-provider";

export const BOT_TOKEN = "123456:E2E_TEST_TOKEN";
/** T-198: avvalgi testlardagi yordamchi: hamma bo'lim berilgan */
export const FULL_ASSISTANT = { role: "ASSISTANT" as const, permissions: [...STAFF_PERMISSIONS] };
export const TEST_MEDIA_DIR = join(tmpdir(), "samarqand-test-media");
export const OWNER = "e2e_owner";

export const TEST_BOT_USERNAME = "samarqand_test_bot";
/** Testlar Telegram'ga chiqmaydi: yuborilgan xabarlar shu ro'yxatga yoziladi */
export const sentMessages: {
  chatId: bigint;
  html: string;
  button?: LinkButton;
  /** T-196: tanlov tugmalari (callback_data) */
  choices?: ChoiceButton[][];
  /** T-304: vidjet bilan ketgan (html: vidjet ostidagi izoh) */
  widget?: true;
}[] = [];
/** T-304: bot yuborgan vidjetlar (kartochka HTML'i va izohi) */
export const sentWidgets: { chatId: bigint; html: string; caption: string; button?: LinkButton }[] = [];
/** T-306: bot yuborgan boy xabarlar (Telegram qabul qilgan-qilmagani farqsiz yoziladi) */
export const sentRich: {
  chatId: bigint;
  rich: RichMessage;
  button?: LinkButton;
  choices?: ChoiceButton[][];
}[] = [];
/**
 * T-306: soxta Telegram boy xabarni qabul qiladimi. Standart false: eski testlar oddiy matnni tekshiradi
 * (Telegram rad etgandagi yo'l); boy xabar testi buni true qiladi
 */
export const fakeRich = { accept: false };
/** T-309: bot yuborgan fayllar */
export const sentDocuments: { chatId: bigint; name: string; bytes: number; caption: string }[] = [];
/** T-418: o'sha fayllarning mazmuni, tartibi sentDocuments bilan bir xil */
export const sentBodies: Buffer[] = [];
/** T-194: bot yuborgan rasmlar */
export const sentPhotos: { chatId: bigint; bytes: number; caption: string }[] = [];
/** T-362: e'lon xabarlari (messageId tartib raqami) va qaytarib olinganlari */
export const sentPosts: { chatId: bigint; messageId: number; photo: "upload" | "file" | null }[] = [];
export const removedPosts: { chatId: bigint; messageId: number }[] = [];
/** T-370: chatdagi menyu tugmasi; url null: umumiy tugma */
export const menus: { chatId: bigint; url: string | null }[] = [];
const fakeTransport: TelegramTransport = {
  post: async (chatId, m) => {
    const messageId = sentPosts.length + 1;
    const photo = !m.photo ? null : "fileId" in m.photo ? "file" : "upload";
    sentPosts.push({ chatId, messageId, photo });
    sentMessages.push({ chatId, html: m.html, ...(m.button ? { button: m.button } : {}) });
    return { messageId, fileId: photo ? "F1" : null };
  },
  remove: async (chatId, messageId) => {
    removedPosts.push({ chatId, messageId });
    return true;
  },
  send: async (chatId, html, button, choices) => {
    sentMessages.push({ chatId, html, ...(button ? { button } : {}), ...(choices ? { choices } : {}) });
    return true;
  },
  sendRich: async (chatId, rich, button, choices) => {
    sentRich.push({ chatId, rich, ...(button ? { button } : {}), ...(choices ? { choices } : {}) });
    return fakeRich.accept;
  },
  sendWidget: async (chatId, w) => {
    sentWidgets.push({ chatId, ...w });
    // Foydalanuvchi ko'radigan matn: izoh; eski testlar xabarni shu ro'yxatdan qidiradi
    sentMessages.push({ chatId, html: w.caption, ...(w.button ? { button: w.button } : {}), widget: true });
    return true;
  },
  sendDocument: async (chatId, file, caption) => {
    // Diskdagi fayl (T-418) yuborilgach o'chadi: mazmuni shu yerda olinadi
    const body = "path" in file ? readFileSync(file.path) : file.bytes;
    sentDocuments.push({ chatId, name: file.name, bytes: body.length, caption });
    sentBodies.push(body);
    return true;
  },
  sendPhoto: async (chatId, jpeg, caption) => {
    sentPhotos.push({ chatId, bytes: jpeg.length, caption });
    return true;
  },
  setMenu: async (chatId, app) => {
    menus.push({ chatId, url: app?.url ?? null });
    return true;
  },
  botUsername: async () => TEST_BOT_USERNAME,
};

/** Testdagi AI: hukmni test o'zi beradi (savol matni bo'yicha), chaqiruvlar yoziladi, tarmoq yo'q */
export const testAi = {
  name: "test",
  respond: (_input: SolutionCheckInput): SolutionVerdict | null => null,
  calls: [] as SolutionCheckInput[],
  checkSolution(input: SolutionCheckInput): Promise<SolutionVerdict | null> {
    this.calls.push(input);
    return Promise.resolve(this.respond(input));
  },
  /** T-404: qoralama tahlili */
  draft: (_input: DraftCheckInput): DraftVerdict | null => null,
  draftCalls: [] as DraftCheckInput[],
  checkDraft(input: DraftCheckInput): Promise<DraftVerdict | null> {
    this.draftCalls.push(input);
    return Promise.resolve(this.draft(input));
  },
  reply: (_input: TutorInput): string | null => "Qaysi formulani bilasan?",
  tutorCalls: [] as TutorInput[],
  tutor(input: TutorInput): Promise<string | null> {
    this.tutorCalls.push(input);
    return Promise.resolve(this.reply(input));
  },
};

/** Testdagi admin agenti modeli (T-156): javoblarni test navbatga qo'yadi, chaqiruvlar yoziladi */
type AgentSend = AgentModel["send"];
export const testAgent = {
  script: [] as Awaited<ReturnType<AgentSend>>[],
  calls: [] as Parameters<AgentSend>[0][],
  /** T-163: provayder xatosi (masalan, { status: 402 }) */
  fail: null as { status: number } | null,
  send(params: Parameters<AgentSend>[0]): ReturnType<AgentSend> {
    // Keyingi chaqiruv o'zgartirsa ham shu paytdagi holat qolsin
    this.calls.push(structuredClone(params));
    if (this.fail) return Promise.reject(Object.assign(new Error("provayder xatosi"), this.fail));
    return Promise.resolve(
      this.script.shift() ?? {
        content: [{ type: "text", text: "Tayyor", citations: null }],
        stop_reason: "end_turn",
      },
    );
  },
};

export async function createApp(
  extraControllers: Type[] = [],
  limits: Parameters<typeof configureApp>[1] = { rateLimit: false },
) {
  const env = loadEnv({
    ...process.env,
    BOT_TOKEN,
    JWT_SECRET: "e2e-secret-e2e-secret",
    OWNER_USERNAMES: OWNER,
    OWNER_TELEGRAM_IDS: `${OWNER_ID}, 8000000002`,
    ALERT_TELEGRAM_IDS: String(ALERT_ID),
    // Cheklar vaqtinchalik papkaga: test repoga fayl yozmaydi
    MEDIA_DIR: TEST_MEDIA_DIR,
    // Rejalashtiruvchi testlarda o'zi ishlamaydi: tick() to'g'ridan-to'g'ri chaqiriladi
    WEEKLY_TICK_SEC: "0",
    MINIAPP_URL: "https://miniapp.test",
  });
  const mod = await Test.createTestingModule({
    imports: [AppModule.forRoot(env)],
    controllers: extraControllers,
  })
    .overrideProvider(TELEGRAM_TRANSPORT)
    .useValue(fakeTransport)
    .overrideProvider(AI_PROVIDER)
    .useValue(testAi)
    .overrideProvider(AGENT_MODEL)
    .useValue(testAgent)
    .compile();
  const app = mod.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
  await configureApp(app, limits);
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return app;
}

export function initData(user: object, botToken = BOT_TOKEN) {
  const authDate = String(Math.floor(Date.now() / 1000));
  return signInitData({ auth_date: authDate, user: JSON.stringify(user) }, botToken);
}

/** Har test uchun noyob Telegram ID: testlar bir-birining yozuvlariga tegmaydi */
/** Ega ID si: tasodifiy tgId oralig'idan tashqarida */
export const OWNER_ID = 8_000_000_001;
/** T-190: dasturchi (ogohlantirishlar) */
export const ALERT_ID = 8_000_000_099;
export const tgId = () => 9_000_000_000 + Math.floor(Math.random() * 1_000_000_000);

const MEMBER_GROUP = "E2E a'zolik guruhi";

/** t1218: o'quvchi ustoz tomonidan qabul qilingan va faol guruhda (isMember): barcha o'quvchi endpoint'lari ochiq */
export async function makeMember(app: NestFastifyApplication, userId: string) {
  const prisma = app.get(PrismaService);
  const group =
    (await prisma.group.findFirst({ where: { name: MEMBER_GROUP, isActive: true } })) ??
    (await prisma.group.create({ data: { name: MEMBER_GROUP } }));
  await prisma.studentProfile.upsert({
    where: { userId },
    update: { acceptedAt: new Date(), groupId: group.id },
    create: { userId, acceptedAt: new Date(), groupId: group.id },
  });
}

/**
 * Telegram orqali kirib, Authorization sarlavhasini qaytaradi. owner: true bo'lsa TEACHER (OWNER_USERNAMES).
 * Standart o'quvchi guruhda (t1218: guruhsiz o'quvchi yopiq); groupless: true: yangi, qabul qilinmagan hisob
 */
export async function loginAs(
  app: NestFastifyApplication,
  opts: { owner?: boolean; groupless?: boolean } = {},
) {
  const id = tgId();
  const user = {
    id,
    first_name: opts.owner ? "Ustoz" : "Oquvchi",
    ...(opts.owner ? { username: OWNER } : {}),
  };
  const res = await app.inject({
    method: "POST",
    url: "/api/auth/telegram",
    payload: { initData: initData(user) },
  });
  const { token, user: me } = res.json() as { token: string; user: { id: string } };
  if (!opts.owner && !opts.groupless) await makeMember(app, me.id);
  return { telegramId: BigInt(id), headers: { authorization: `Bearer ${token}` } };
}
