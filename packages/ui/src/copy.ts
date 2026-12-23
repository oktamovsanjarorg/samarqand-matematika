import { useEffect, useRef, useState } from "react";

/** Eski usul: Telegram WebView clipboard API'ni rad etganda ham ko'pincha ishlaydi */
function legacyCopy(text: string): boolean {
  const before = document.activeElement as HTMLElement | null;
  const area = document.createElement("textarea");
  area.value = text;
  area.readOnly = true; // telefonda klaviatura chiqmasin
  area.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
  document.body.append(area);
  try {
    area.focus({ preventScroll: true });
    area.setSelectionRange(0, text.length);
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    area.remove();
    before?.focus({ preventScroll: true });
  }
}

/** Nusxalaydi va natijani aytadi; hech qachon xato tashlamaydi (Android'dagi Telegram ruxsat bermasligi mumkin) */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return legacyCopy(text);
  }
}

export type CopyState = "idle" | "ok" | "fail";

/** "Nusxalash" tugmasi holati: natija bir necha soniya ko'rinadi, keyin tugma avvalgi holiga qaytadi */
export function useCopy() {
  const [state, setState] = useState<CopyState>("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async (text: string) => {
    const ok = await copyText(text);
    clearTimeout(timer.current);
    setState(ok ? "ok" : "fail");
    timer.current = setTimeout(() => setState("idle"), ok ? 2000 : 6000);
  };
  return { state, copy: (text: string) => void copy(text) };
}
