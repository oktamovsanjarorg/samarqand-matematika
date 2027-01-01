import { httpsJson } from "./https-json";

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
  const headers = { authorization: `Bearer ${apiKey}`, accept: "application/json" };
  const from = { host: "api.deepseek.com", path: "/user/balance", method: "GET", family: 4, headers };
  return () =>
    httpsJson(from, timeoutMs).then(
      (r) => (r.status === 200 ? parseBalance(r.json) : null),
      () => null,
    );
}
