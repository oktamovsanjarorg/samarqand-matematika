import { OFFLINE_MESSAGE, httpErrorMessage, type AuthResponse } from "@samarqand/shared";
import { clearSession, loadSession } from "./session";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

/** Sessiya tugasa (401) ilova kirish sahifasiga qaytadi */
let onUnauthorized: () => void = () => undefined;
export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn;
};

async function raw(path: string, init: RequestInit = {}): Promise<Response> {
  const token = loadSession()?.token;
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  }).catch(() => {
    // T-151: "Failed to fetch" o'rniga o'zbekcha
    throw new ApiError(0, OFFLINE_MESSAGE);
  });
  if (!res.ok) {
    if (res.status === 401 && token) {
      clearSession();
      onUnauthorized();
    }
    const body = (await res.json().catch(() => null)) as { message?: string; code?: string } | null;
    throw new ApiError(res.status, httpErrorMessage(res.status, body?.message), body?.code);
  }
  return res;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await raw(path, init);
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

const send = (method: string) => (path: string, body?: object) =>
  request<unknown>(path, { method, ...(body ? { body: JSON.stringify(body) } : {}) });

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: object) => send("POST")(path, body) as Promise<T>,
  patch: <T>(path: string, body: object) => send("PATCH")(path, body) as Promise<T>,
  put: <T>(path: string, body: object) => send("PUT")(path, body) as Promise<T>,
  del: <T = void>(path: string) => send("DELETE")(path) as Promise<T>,
  /** Fayl xom bayt bo'lib (multipart'siz): masalan Word (T-026) */
  upload: <T>(path: string, file: Blob, type: string) =>
    request<T>(path, { method: "POST", body: file, headers: { "Content-Type": type } }),
  /** Token bilan rasm (masalan, to'lov cheki): <img> sarlavha yubora olmaydi */
  blob: async (path: string) => (await raw(path)).blob(),
  /** Server yasagan fayl (T-418) */
  file: async (path: string, body: object) =>
    (await raw(path, { method: "POST", body: JSON.stringify(body) })).blob(),
};

export const adminApi = {
  exchangeLink: (token: string) => api.post<AuthResponse>("/auth/admin-link", { token }),
  fromTelegram: (initData: string) => api.post<AuthResponse>("/auth/admin-telegram", { initData }),
};
