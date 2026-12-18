import { OFFLINE_MESSAGE, httpErrorMessage, type AuthResponse, type Me } from "@samarqand/shared";
import { useAuth } from "../store/auth";
import { takeEarlyLogin } from "./early-login";
import { getInitData } from "./telegram";
import { endView, isReadOnlyToken, viewOf, viewToken } from "./view";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

async function parseError(res: Response): Promise<ApiError> {
  const body = (await res.json().catch(() => null)) as { message?: string; code?: string } | null;
  return new ApiError(res.status, httpErrorMessage(res.status, body?.message), body?.code);
}

/** T-150: tarmoq xatosi ("Failed to fetch") o'rniga o'zbekcha xabar; status 0 */
async function request(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    throw new ApiError(0, OFFLINE_MESSAGE);
  }
}

let inflight: Promise<AuthResponse> | null = null;

/**
 * Kirish: token saqlanadi. T-189: o'quvchi profili ham shu javobda keladi (bo'lsa).
 * T-191: bir vaqtdagi chaqiruvlar bitta so'rovni kutadi (keshdan chizilgan sahifa so'rovlari va kirish)
 */
export function loginFull(): Promise<AuthResponse> {
  inflight ??= doLogin().finally(() => {
    inflight = null;
  });
  return inflight;
}

/** T-351: xodim boshqa rol ko'rinishida; token o'tmasa (muddati tugagan, xodim emas) oddiy kirishga qaytiladi */
async function loginAsView(): Promise<AuthResponse | null> {
  const token = viewToken();
  const view = token && viewOf(token);
  if (!view) return null;
  // O'quvchi ko'zi bilan ko'rish (faqat o'qish): token o'sha qoladi, sessiya GET bilan tiklanadi
  const readOnly = isReadOnlyToken(token);
  const res = await request("/api/auth/view" + (readOnly ? "/current" : ""), {
    method: readOnly ? "GET" : "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    ...(readOnly ? {} : { body: JSON.stringify({ view }) }),
  });
  if (res.ok) return (await res.json()) as AuthResponse;
  if (res.status !== 401 && res.status !== 403) throw await parseError(res);
  endView();
  // Ko'rinish ilova ochiq turganda tugadi: boshidan ochiladi (xodim admin panelga o'tadi)
  if (useAuth.getState().user?.staffView) window.location.assign("/");
  return null;
}

async function doLogin(): Promise<AuthResponse> {
  const asView = await loginAsView();
  if (asView) {
    useAuth.getState().setSession(asView.token, asView.user);
    return asView;
  }
  const initData = getInitData();
  if (!initData) throw new ApiError(401, "Ilovani Telegram ichida oching");
  const res =
    (await takeEarlyLogin(initData)) ??
    (await request("/api/auth/telegram", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ initData }),
    }));
  if (!res.ok) throw await parseError(res);
  const auth = (await res.json()) as AuthResponse;
  useAuth.getState().setSession(auth.token, auth.user);
  return auth;
}

export async function login(): Promise<Me> {
  return (await loginFull()).user;
}

/**
 * t1218: kirish (JWT) hali kelmagan bo'lsa so'rov initData bilan darhol ketadi (`tma`, Telegram tavsiyasi):
 * ochilishda bir aylanish tejaladi. Xodim ko'rinishida (T-351) va initData yo'q bo'lsa kirish kutiladi.
 */
async function credentials(retried: boolean): Promise<string | null> {
  const token = useAuth.getState().token;
  if (token) return `Bearer ${token}`;
  const initData = getInitData();
  if (initData && !viewToken() && !retried) return `tma ${initData}`;
  // T-191: sahifa keshdan chizilib so'rov kirishdan oldin ketsa, 401 kutmasdan kirish tugashini kutadi
  if (!retried) await login();
  const after = useAuth.getState().token;
  return after ? `Bearer ${after}` : null;
}

/** Token bilan so'rov; token eskirgan (yoki initData yetmagan) bo'lsa bir marta qayta kirib takrorlanadi */
export async function api<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
  const auth = await credentials(retried);
  const res = await request(`/api${path}`, {
    ...init,
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(auth ? { Authorization: auth } : {}),
      ...init.headers,
    },
  });
  if (res.status === 401 && !retried) {
    await login();
    return api<T>(path, init, true);
  }
  if (!res.ok) throw await parseError(res);
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

export const post = <T>(path: string, body?: object) =>
  api<T>(path, { method: "POST", ...(body ? { body: JSON.stringify(body) } : {}) });

export const put = <T>(path: string, body: object) =>
  api<T>(path, { method: "PUT", body: JSON.stringify(body) });

/** Himoyalangan fayl (rasm) — blob */
export async function apiBlob(path: string): Promise<Blob> {
  const token = useAuth.getState().token;
  const res = await request(`/api${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) throw await parseError(res);
  return res.blob();
}
