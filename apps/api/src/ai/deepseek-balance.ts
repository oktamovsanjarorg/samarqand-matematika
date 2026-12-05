import { request } from "node:https";

/** DeepSeek hisobidagi qoldiq (T-268), dollarda. Javob tushunilmasa yoki tarmoq xatosi bo'lsa null */
export type BalanceFetch = () => Promise<number | null>;

interface BalanceJson {
  balance_infos?: { currency?: string; total_balance?: string }[];
}

/** `GET /user/balance`: USD qatori, bo'lmasa birinchisi */
export function parseBalance(json: unknown): number | null {
  const infos = (json as BalanceJson | null)?.balance_infos ?? [];
  const row = infos.find((i) => i.currency === "USD") ?? infos[0];
  const n = Number(row?.total_balance);
  return row && Number.isFinite(n) ? n : null;
}

export function deepseekBalance(apiKey: string, timeoutMs = 15_000): BalanceFetch {
  return () =>
    new Promise((resolve) => {
      const req = request(
        {
          host: "api.deepseek.com",
          path: "/user/balance",
          method: "GET",
          family: 4,
          timeout: timeoutMs,
          headers: { authorization: `Bearer ${apiKey}`, accept: "application/json" },
        },
        (res) => {
          let raw = "";
          res.on("data", (c: Buffer) => (raw += c.toString()));
          res.on("end", () => {
            try {
              resolve(res.statusCode === 200 ? parseBalance(JSON.parse(raw)) : null);
            } catch {
              resolve(null);
            }
          });
        },
      );
      req.on("timeout", () => req.destroy(new Error("timeout")));
      req.on("error", () => resolve(null));
      req.end();
    });
}
