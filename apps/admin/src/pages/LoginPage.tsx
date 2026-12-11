import { initDataUserId, STAFF_TG_KEY } from "@samarqand/shared";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Splash } from "../components/Splash";
import { adminApi, ApiError } from "../lib/api";
import { loadSession, saveSession } from "../lib/session";
import { CenteredCard } from "./CenteredCard";

/** T-366: shu telefonda Mini App keyingi safar o'zini yuklamay, darhol panelga o'tadi (apps/miniapp/index.html) */
function rememberStaff(initData: string) {
  try {
    localStorage.setItem(STAFF_TG_KEY, initDataUserId(initData) ?? "");
  } catch {
    // Xotira yopiq: keyingi safar odatdagi yo'l
  }
}

/**
 * Xodimlikdan chiqarilgan odam belgi (T-366) yoki eski "Panel" tugmasi (T-370) bilan kelib qolsa, belgi o'chadi va
 * Mini App ochiladi. Mini App'dan o'tib kelgan (#tg=) belgisiz odam qaytarilmaydi: ikki sahifa aylanib qolmasin
 */
function backToMiniApp(initData: string, direct: boolean, e: unknown): boolean {
  if (!(e instanceof ApiError) || (e.status !== 401 && e.status !== 403)) return false;
  try {
    const remembered = localStorage.getItem(STAFF_TG_KEY);
    localStorage.removeItem(STAFF_TG_KEY);
    if (!remembered && !direct) return false;
  } catch {
    if (!direct) return false;
  }
  window.location.replace(`/#${new URLSearchParams({ tgWebAppData: initData }).toString()}`);
  return true;
}

/**
 * /admin/login#t=<token>: bot yuborgan bir martalik havola; #tg=<initData>: Mini App ichidan (T-158);
 * #tgWebAppData=<initData>: Telegram panelni to'g'ridan-to'g'ri ochgan (T-370). Hammasi hash'da: server loglariga tushmaydi
 */
export function LoginPage({ onLogin }: { onLogin: () => void }) {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    // StrictMode effektni ikki marta chaqiradi: token bir martalik, ikkinchi so'rov uni "ishlatilgan" qiladi
    if (started.current) return;
    started.current = true;
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const token = hash.get("t");
    // T-158: Mini App ichidan ochildi — Telegram imzolagan initData
    const direct = hash.get("tgWebAppData");
    const initData = direct ?? hash.get("tg");
    window.history.replaceState(null, "", window.location.pathname);
    if (!token && !initData) {
      setError("Havola notoʻgʻri. Botga /admin deb yozing.");
      return;
    }
    (initData ? adminApi.fromTelegram(initData) : adminApi.exchangeLink(token ?? ""))
      .then((auth) => {
        saveSession(auth.token, auth.user);
        if (initData) rememberStaff(initData);
        onLogin();
        navigate("/", { replace: true });
      })
      .catch((e: Error) => {
        if (initData && backToMiniApp(initData, direct !== null, e)) return;
        // Eski havola qayta ochildi, lekin sessiya hali amal qilyapti: xato o'rniga panelga o'tamiz
        if (loadSession()) navigate("/", { replace: true });
        else setError(e.message);
      });
  }, [navigate, onLogin]);

  // T-366: kirish tugaguncha o'sha chizilayotgan logotip turadi, alohida "Kirilmoqda" oynasi yo'q
  if (!error) return <Splash />;
  return (
    <CenteredCard title="Kirib boʻlmadi">
      <p className="text-sm text-danger">{error}</p>
    </CenteredCard>
  );
}
