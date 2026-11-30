import { internalKey } from "@samarqand/shared/server";
import { describe, expect, it } from "vitest";
import { createInternalApi, profileOf } from "./internal-api";

describe("createInternalApi", () => {
  it("ichki kalit va profil bilan so'rov yuboradi", async () => {
    let seen: { url: string; init: RequestInit } | undefined;
    const fetchFn = (async (url: string, init: RequestInit) => {
      seen = { url, init };
      return new Response(JSON.stringify({ url: "https://x/admin/login#t=abc" }));
    }) as unknown as typeof fetch;
    const api = createInternalApi({ baseUrl: "http://api/api/", botToken: "1:T", fetchFn });
    const res = await api.adminLoginLink({ id: 5, first_name: "U" });
    expect(res.url).toContain("#t=");
    expect(seen?.url).toBe("http://api/api/internal/admin-login-link");
    expect((seen?.init.headers as Record<string, string>)["x-internal-key"]).toBe(internalKey("1:T"));
  });

  it("raqamni o'z endpoint'iga yuboradi", async () => {
    let url = "";
    const fetchFn = (async (u: string) => {
      url = u;
      return new Response(JSON.stringify({ status: "saved" }));
    }) as unknown as typeof fetch;
    const api = createInternalApi({ baseUrl: "http://api", botToken: "1:T", fetchFn });
    const res = await api.userPhone({
      from: { id: 5, first_name: "U" },
      contact: { phone_number: "998", user_id: 5 },
    });
    expect(res.status).toBe("saved");
    expect(url).toBe("http://api/internal/user-phone");
  });

  it("API xato qaytarsa, xato tashlaydi", async () => {
    const fetchFn = (async () => new Response("", { status: 500 })) as unknown as typeof fetch;
    const api = createInternalApi({ baseUrl: "http://api", botToken: "1:T", fetchFn });
    await expect(api.adminLoginLink({ id: 5, first_name: "U" })).rejects.toThrow(/500/);
  });
});

describe("profileOf", () => {
  it("ortiqcha maydonlarni (is_bot va h.k.) tashlab yuboradi", () => {
    const from = { id: 1, first_name: "A", is_bot: false, language_code: "uz" };
    expect(profileOf(from)).toEqual({ id: 1, first_name: "A", last_name: undefined, username: undefined });
  });
});

describe("staffInvite (T-155)", () => {
  it("kod va profilni ichki kalit bilan yuboradi, holatni qaytaradi", async () => {
    const calls: { url: string; body: string; key: string | null }[] = [];
    const fetchFn = (async (url: string, init: RequestInit) => {
      calls.push({ url, body: String(init.body), key: new Headers(init.headers).get("x-internal-key") });
      return new Response(JSON.stringify({ status: "ok" }), { status: 200 });
    }) as unknown as typeof fetch;
    const api = createInternalApi({ baseUrl: "http://api/api/", botToken: "1:abc", fetchFn });
    const code = "A".repeat(22);
    expect(await api.staffInvite({ id: 5, first_name: "Y" }, code)).toEqual({ status: "ok" });
    expect(calls[0]?.url).toBe("http://api/api/internal/staff-invite");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ from: { id: 5, first_name: "Y" }, code });
    expect(calls[0]?.key).toBeTruthy();
  });
});

describe("studentPick (T-196)", () => {
  it("tanlovni o'z endpoint'iga yuboradi, natijani qaytaradi", async () => {
    let seen = { url: "", body: "" };
    const fetchFn = (async (url: string, init: RequestInit) => {
      seen = { url, body: String(init.body) };
      return new Response(JSON.stringify({ status: "done", name: "A B", group: null }));
    }) as unknown as typeof fetch;
    const api = createInternalApi({ baseUrl: "http://api/api", botToken: "1:T", fetchFn });
    const body = { from: { id: 5, first_name: "U" }, studentId: "c1", groupId: null };
    expect(await api.studentPick(body)).toEqual({ status: "done", name: "A B", group: null });
    expect(seen.url).toBe("http://api/api/internal/student-pick");
    expect(JSON.parse(seen.body)).toEqual(body);
  });
});

describe("pendingStudents (T-197)", () => {
  it("profilni o'z endpoint'iga yuboradi", async () => {
    let seen = { url: "", body: "" };
    const fetchFn = (async (url: string, init: RequestInit) => {
      seen = { url, body: String(init.body) };
      return new Response(JSON.stringify({ status: "ok", sent: 2, total: 2 }));
    }) as unknown as typeof fetch;
    const api = createInternalApi({ baseUrl: "http://api/api", botToken: "1:T", fetchFn });
    expect(await api.pendingStudents({ id: 5, first_name: "U" })).toEqual({
      status: "ok",
      sent: 2,
      total: 2,
    });
    expect(seen.url).toBe("http://api/api/internal/pending-students");
    expect(JSON.parse(seen.body)).toEqual({ from: { id: 5, first_name: "U" } });
  });
});
