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
    let tries = 0;
    const down = (async () => {
      tries += 1;
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;
    const waits: number[] = [];
    const wait = async (ms: number) => void waits.push(ms);
    expect(await botApiTransport("1:T", down, wait).send(1n, "x")).toBe(false);
    // Ulanish xatosida 2 marta qayta urinadi (1 s, 3 s), keyin taslim bo'ladi
    expect(tries).toBe(3);
    expect(waits).toEqual([1000, 3000]);
  });

  it("tarmoq bir zum uzilsa xabar yo'qolmaydi; timeout'da qayta yuborilmaydi (ikki marta bormasin)", async () => {
    let calls = 0;
    const flaky = (async () => {
      calls += 1;
      if (calls === 1) throw new TypeError("fetch failed");
      return new Response("{}");
    }) as unknown as typeof fetch;
    const wait = async () => {};
    expect(await botApiTransport("1:T", flaky, wait).send(1n, "x")).toBe(true);
    expect(calls).toBe(2);
    calls = 0;
    expect(await botApiTransport("1:T", flaky, wait).setMenu(1n, null)).toBe(true);
    expect(calls).toBe(2);

    let slow = 0;
    const timeout = (async () => {
      slow += 1;
      throw new DOMException("timed out", "TimeoutError");
    }) as unknown as typeof fetch;
    expect(await botApiTransport("1:T", timeout, wait).send(1n, "x")).toBe(false);
    expect(slow).toBe(1);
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

describe("e'lon xabari (T-362)", () => {
  const ok = (result: object) => new Response(JSON.stringify({ ok: true, result }));
  it("rasm multipart ketadi, keyingisi fileId bilan; messageId qaytadi; o'chirish shu id bilan", async () => {
    const seen: { url: string; body: unknown }[] = [];
    const fetchFn = (async (url: string, init: RequestInit) => {
      seen.push({ url: url.split("/").at(-1) ?? "", body: init.body });
      return ok({ message_id: 7, photo: [{ file_id: "kichik" }, { file_id: "katta" }] });
    }) as unknown as typeof fetch;
    const t = botApiTransport("1:T", fetchFn);
    const button = { text: "Ochish", url: "https://app/", webApp: true };
    const photo = { bytes: Buffer.alloc(5), type: "image/png" };
    expect(await t.post(1n, { html: "<b>x</b>", photo, button })).toEqual({ messageId: 7, fileId: "katta" });
    const form = seen[0]?.body as FormData;
    expect([form.get("chat_id"), form.get("caption")]).toEqual(["1", "<b>x</b>"]);
    expect(JSON.parse(String(form.get("reply_markup")))).toEqual({
      inline_keyboard: [[{ text: "Ochish", web_app: { url: "https://app/" } }]],
    });
    await t.post(2n, { html: "x", photo: { fileId: "katta" } });
    expect(JSON.parse(String(seen[1]?.body))).toMatchObject({ chat_id: "2", photo: "katta", caption: "x" });
    expect(await t.remove(2n, 7)).toBe(true);
    expect(seen.map((s) => s.url)).toEqual(["sendPhoto", "sendPhoto", "deleteMessage"]);
    expect(JSON.parse(String(seen[2]?.body))).toEqual({ chat_id: "2", message_id: 7 });
  });
  it("429 da kutib qayta yuboradi, bloklagan odamda null", async () => {
    const answers = [
      new Response(JSON.stringify({ parameters: { retry_after: 3 } }), { status: 429 }),
      ok({ message_id: 9 }),
      new Response("{}", { status: 403 }),
    ];
    const waits: number[] = [];
    const fetchFn = (async () => answers.shift()) as unknown as typeof fetch;
    const t = botApiTransport("1:T", fetchFn, async (ms) => void waits.push(ms));
    expect(await t.post(1n, { html: "x" })).toEqual({ messageId: 9, fileId: null });
    expect(waits).toEqual([3000]);
    expect(await t.post(1n, { html: "x" })).toBeNull();
  });
});

describe("menyu tugmasi (T-370)", () => {
  it("xodimga panel, boshqaga umumiy tugma; https bo'lmagan manzil yuborilmaydi", async () => {
    const bodies: unknown[] = [];
    const fetchFn = (async (url: string, init: RequestInit) => {
      expect(url).toMatch(/setChatMenuButton$/);
      bodies.push(JSON.parse(String(init.body)));
      return new Response("{}");
    }) as unknown as typeof fetch;
    const t = botApiTransport("1:T", fetchFn);
    expect(await t.setMenu(5n, { text: "Panel", url: "https://a.uz/admin/login" })).toBe(true);
    expect(await t.setMenu(5n, null)).toBe(true);
    expect(await t.setMenu(5n, { text: "Panel", url: "http://127.0.0.1/admin/login" })).toBe(false);
    expect(bodies).toEqual([
      {
        chat_id: "5",
        menu_button: { type: "web_app", text: "Panel", web_app: { url: "https://a.uz/admin/login" } },
      },
      { chat_id: "5", menu_button: { type: "default" } },
    ]);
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
      post: async (id: bigint) => (sent.push(id), null),
      remove: async (id: bigint) => (sent.push(id), true),
      setMenu: async (id: bigint) => (sent.push(id), true),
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
