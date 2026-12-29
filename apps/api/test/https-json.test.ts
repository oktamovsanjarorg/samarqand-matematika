import {
  createServer,
  request as httpRequest,
  type IncomingMessage,
  type RequestOptions,
  type Server,
} from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { DeepSeekClient } from "../src/ai/deepseek-client";
import { HttpsTimeout, httpsJson } from "../src/ai/https-json";

/** Tarmoqsiz: so'rov lokal serverga boradi */
let port = 0;
vi.mock("node:https", () => ({
  request: (o: RequestOptions, cb: (res: IncomingMessage) => void) =>
    httpRequest({ ...o, host: "127.0.0.1", port }, cb),
}));

let server: Server;
beforeAll(async () => {
  server = createServer((req, res) => {
    res.writeHead(200);
    if (req.url === "/ok") return void res.end('{"javob":"oʻzbekcha"}');
    res.write(" ");
    if (req.url === "/cut") return void setTimeout(() => res.destroy(), 50);
    // Navbatda turgan server bo'sh qator yuborib turadi
    const t = setInterval(() => res.write("\n"), 20);
    res.on("close", () => clearInterval(t));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  port = (server.address() as AddressInfo).port;
});
afterAll(() => {
  server.closeAllConnections();
  server.close();
});

describe("AI so'rovi osilib qolmaydi (T-416)", () => {
  it("oddiy javob o'qiladi", async () => {
    expect(await httpsJson({ path: "/ok" }, 2000)).toEqual({ status: 200, json: { javob: "oʻzbekcha" } });
  });

  it("javob o'rtasida aloqa uzilsa xato qaytadi", async () => {
    await expect(httpsJson({ path: "/cut" }, 2000)).rejects.not.toBeInstanceOf(HttpsTimeout);
  });

  it("server bo'sh qator yuborib tursa ham umumiy chegarada to'xtaydi", async () => {
    await expect(httpsJson({ path: "/wait" }, 200)).rejects.toBeInstanceOf(HttpsTimeout);
  });

  it("kutish chegarasi tugasa qayta urinilmaydi", async () => {
    const transport = vi.fn(() => Promise.reject(new HttpsTimeout("vaqt")));
    const client = new DeepSeekClient(transport, "m");
    await expect(client.chat({ messages: [] })).rejects.toThrow("vaqt");
    expect(transport).toHaveBeenCalledTimes(1);
  });
});
