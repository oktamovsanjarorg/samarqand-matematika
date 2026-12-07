import { describe, expect, it } from "vitest";
import { botApiTransport, rateLimited } from "../src/notify/telegram-transport";

describe("botApiTransport", () => {
  it("sendMessage'ga HTML va tugma bilan yuboradi", async () => {
    let seen: { url: string; body: Record<string, unknown> } | undefined;
    const fetchFn = (async (url: string, init: RequestInit) => {
      seen = { url, body: JSON.parse(String(init.body)) };
      return new Response("{}");
    }) as unknown as typeof fetch;
    const ok = await botApiTransport("1:T", fetchFn).send(42n, "<b>x</b>", {
      text: "Ochish",
      url: "https://a/b",
    });
    expect(ok).toBe(true);
    expect(seen?.url).toBe("https://api.telegram.org/bot1:T/sendMessage");
    expect(seen?.body).toMatchObject({
      chat_id: "42",
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: [[{ text: "Ochish", url: "https://a/b" }]] },
    });
  });

  it("T-306: sendRichMessage'ga bloklar va Mini App tugmasi; Telegram rad etsa false", async () => {
    let seen: { url: string; body: Record<string, unknown> } | undefined;
    let status = 200;
    const fetchFn = (async (url: string, init: RequestInit) => {
      seen = { url, body: JSON.parse(String(init.body)) };
      return new Response("{}", { status });
    }) as unknown as typeof fetch;
    const t = botApiTransport("1:T", fetchFn);
    const rich = { blocks: [{ type: "paragraph" as const, text: "x" }] };
    expect(await t.sendRich(7n, rich, { text: "Batafsil", url: "https://app/?child=1", webApp: true })).toBe(
      true,
    );
    expect(seen?.url).toBe("https://api.telegram.org/bot1:T/sendRichMessage");
    expect(seen?.body).toEqual({
      chat_id: "7",
      rich_message: rich,
      reply_markup: { inline_keyboard: [[{ text: "Batafsil", web_app: { url: "https://app/?child=1" } }]] },
    });
    status = 400;
    expect(await t.sendRich(7n, rich)).toBe(false);
  });

  it("T-093: webApp tugmasi Mini App'ni Telegram ichida ochadi (web_app)", async () => {
    let body: Record<string, unknown> | undefined;
    const fetchFn = (async (_: string, init: RequestInit) => {
      body = JSON.parse(String(init.body));
      return new Response("{}");
    }) as unknown as typeof fetch;
    await botApiTransport("1:T", fetchFn).send(1n, "x", {
      text: "Ochish",
      url: "https://app/weekly",
      webApp: true,
    });
    expect(body?.reply_markup).toEqual({
      inline_keyboard: [[{ text: "Ochish", web_app: { url: "https://app/weekly" } }]],
    });
  });

  it("T-196: tanlov tugmalari (callback_data) tepada, havola tugmasi pastda", async () => {
    let body: Record<string, unknown> | undefined;
    const fetchFn = (async (_: string, init: RequestInit) => {
      body = JSON.parse(String(init.body));
      return new Response("{}");
    }) as unknown as typeof fetch;
    const t = botApiTransport("1:T", fetchFn);
    await t.send(1n, "x", { text: "Panel", url: "https://a/s" }, [[{ text: "A", data: "ng:1:-" }]]);
    expect(body?.reply_markup).toEqual({
      inline_keyboard: [[{ text: "A", callback_data: "ng:1:-" }], [{ text: "Panel", url: "https://a/s" }]],
    });
    await t.send(1n, "x");
    expect(body).not.toHaveProperty("reply_markup");
  });

  it("xato yoki tarmoq uzilishida false qaytaradi, xato tashlamaydi", async () => {
    const bad = (async () => new Response("", { status: 500 })) as unknown as typeof fetch;
    expect(await botApiTransport("1:T", bad).send(1n, "x")).toBe(false);
    const down = (async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;
    expect(await botApiTransport("1:T", down).send(1n, "x")).toBe(false);
  });

  it("T-115: 429 bo'lsa Telegram aytgan vaqtni kutib qayta yuboradi (ko'pi bilan 2 marta)", async () => {
    let calls = 0;
    const fetchFn = (async () => {
      calls += 1;
      return calls === 1
        ? new Response(JSON.stringify({ ok: false, parameters: { retry_after: 2 } }), { status: 429 })
        : new Response("{}");
    }) as unknown as typeof fetch;
    const waits: number[] = [];
    const wait = async (ms: number) => {
      waits.push(ms);
    };
    expect(await botApiTransport("1:T", fetchFn, wait).send(1n, "x")).toBe(true);
    expect(waits).toEqual([2000]);

    const always = (async () => new Response("{}", { status: 429 })) as unknown as typeof fetch;
    waits.length = 0;
    expect(await botApiTransport("1:T", always, wait).send(1n, "x")).toBe(false);
    expect(waits).toEqual([1000, 1000]);
  });
});

describe("bot nomi (T-143)", () => {
  it("getMe bir marta so'raladi; xato yoki noto'g'ri javobda null va keyin qayta so'raladi", async () => {
    const urls: string[] = [];
    let reply = new Response("", { status: 502 });
    const fetchFn = (async (url: string) => {
      urls.push(url);
      return reply;
    }) as unknown as typeof fetch;
    const t = botApiTransport("1:T", fetchFn);
    expect(await t.botUsername()).toBeNull();
    reply = new Response(JSON.stringify({ ok: true, result: { username: "bad name<" } }));
    expect(await t.botUsername()).toBeNull();
    reply = new Response(JSON.stringify({ ok: true, result: { username: "samarqand_bot" } }));
    expect(await t.botUsername()).toBe("samarqand_bot");
    expect(await rateLimited(t, 10).botUsername()).toBe("samarqand_bot");
    expect(urls).toEqual(Array(3).fill("https://api.telegram.org/bot1:T/getMe"));
  });
});

describe("sendPhoto (T-194)", () => {
  it("multipart: chat, izoh (HTML) va JPEG; 403 jim false", async () => {
    let body: FormData | undefined;
    let status = 200;
    const fetchFn = (async (_url: string, init?: RequestInit) => {
      body = init?.body as FormData;
      return new Response("{}", { status });
    }) as unknown as typeof fetch;
    const t = botApiTransport("1:T", fetchFn);
    expect(await t.sendPhoto(42n, Buffer.from([0xff, 0xd8, 0xff]), "<b>Natija</b>")).toBe(true);
    expect(body?.get("chat_id")).toBe("42");
    expect(body?.get("parse_mode")).toBe("HTML");
    expect(((body?.get("photo") as Blob | null) ?? new Blob()).size).toBe(3);
    status = 403;
    expect(await t.sendPhoto(42n, Buffer.alloc(3), "x")).toBe(false);
  });
});

describe("rateLimited (T-115)", () => {
  it("ommaviy yuborishda xabarlar orasida oraliq saqlanadi", async () => {
    const sent: bigint[] = [];
    const inner = {
      send: async (id: bigint) => (sent.push(id), true),
      sendPhoto: async (id: bigint) => (sent.push(id), true),
      sendDocument: async (id: bigint) => (sent.push(id), true),
      sendWidget: async (id: bigint) => (sent.push(id), true),
      sendRich: async (id: bigint) => (sent.push(id), true),
      botUsername: async () => null,
    };
    const waits: number[] = [];
    const t = rateLimited(inner, 10, { now: () => 0, wait: async (ms) => void waits.push(ms) });
    await Promise.all([1n, 2n, 3n].map((id) => t.send(id, "x")));
    await t.sendPhoto(4n, Buffer.alloc(1), "r");
    expect(sent).toEqual([1n, 2n, 3n, 4n]);
    expect(waits).toEqual([100, 200, 300]);
  });
});
