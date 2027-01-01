import { SEND_FILE_TYPE } from "@samarqand/shared";
import { api, ApiError } from "./api";
import { notify } from "./notice";

/**
 * T-309: yuklab olingan fayl bot orqali xodimning o'z Telegram chatiga ham boradi: Telegram ichida
 * ochilgan panelda brauzer yuklab olishi ishlamaydi, chatdan esa fayl istalgan joyga ulashiladi
 */
export async function sendToTelegram(file: Blob, name: string): Promise<void> {
  try {
    await api.upload(`/admin/me/file?name=${encodeURIComponent(name)}`, file, SEND_FILE_TYPE);
    notify({ text: "📩 Fayl Telegram'ingizga yuborildi", tone: "success" });
  } catch (e) {
    notify({
      text: e instanceof ApiError ? e.message : "Faylni Telegram'ga yuborib boʻlmadi",
      tone: "danger",
    });
  }
}

/** Brauzerda yuklab olish (kompyuterda) */
export function saveFile(file: Blob, name: string): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Brauzerda yuklab olish va Telegram'ga yuborish */
export function saveAndSend(file: Blob, name: string): void {
  saveFile(file, name);
  void sendToTelegram(file, name);
}
