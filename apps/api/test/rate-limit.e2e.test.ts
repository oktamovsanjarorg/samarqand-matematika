import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "./helpers";

let app: NestFastifyApplication;
beforeAll(async () => {
  app = await createApp([], { authPerMinute: 10, perMinute: 100 });
});
afterAll(async () => app.close());

const login = (ip: string) =>
  app.inject({ method: "POST", url: "/api/auth/telegram", headers: { "x-real-ip": ip }, payload: {} });

describe("so'rovlar limiti", () => {
  it("limitdan oshsa 500 emas, 429 va tushunarli matn", async () => {
    for (let i = 0; i < 10; i++) expect((await login("10.0.0.1")).statusCode).toBe(400);
    const over = await login("10.0.0.1");
    expect(over.statusCode).toBe(429);
    expect(over.json().message).toBe("Juda koʻp soʻrov. Bir daqiqadan keyin qayta urinib koʻring.");
  });

  it("oddiy so'rovlar kirish limitini yemaydi", async () => {
    for (let i = 0; i < 15; i++)
      await app.inject({ method: "GET", url: "/api/me/profile", headers: { "x-real-ip": "10.0.0.2" } });
    expect((await login("10.0.0.2")).statusCode).toBe(400);
  });
});
