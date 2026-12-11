declare global {
  interface Window {
    __earlyLogin?: { initData: string; response: Promise<Response> };
  }
}

/**
 * T-365: index.html boshlagan kirish so'rovining javobi. Bir marta beriladi. Boshqa initData, tarmoq xatosi yoki
 * xato javob bo'lsa null: kirish odatdagidek qaytadan so'raladi va xabar o'sha yerda chiqadi.
 */
export async function takeEarlyLogin(initData: string): Promise<Response | null> {
  const early = window.__earlyLogin;
  delete window.__earlyLogin;
  if (early?.initData !== initData) return null;
  const res = await early.response.catch(() => null);
  return res?.ok ? res : null;
}
