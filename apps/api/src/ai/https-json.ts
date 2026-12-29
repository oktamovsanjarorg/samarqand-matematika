import { request, type RequestOptions } from "node:https";

const parseJson = (raw: string): unknown => {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
};

/** Kutish chegarasi tugadi (T-416): qayta urinilsa foydalanuvchi yana shuncha kutadi */
export class HttpsTimeout extends Error {}

/**
 * HTTPS so'rov, javobi JSON. T-416: chegara butun so'rovga (server navbatda bo'sh qator yuborib tursa ham),
 * javob o'rtasida aloqa uzilsa xato qaytadi: avval bunday so'rov hech qachon tugamasdi.
 */
export function httpsJson(
  options: RequestOptions,
  timeoutMs: number,
  data?: string,
): Promise<{ status: number; json: unknown }> {
  const signal = AbortSignal.timeout(timeoutMs);
  return new Promise((resolve, reject) => {
    const fail = (e: Error) => reject(signal.aborted ? new HttpsTimeout("javob kutish vaqti tugadi") : e);
    const req = request({ ...options, signal }, (res) => {
      let raw = "";
      res.setEncoding("utf8");
      res.on("data", (c: string) => (raw += c));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, json: parseJson(raw) }));
      res.on("error", fail);
    });
    req.on("error", fail);
    req.end(data);
  });
}
