import { tg } from "./telegram";

/** Telegram ulashish oynasi; Telegram'dan tashqarida yangi oyna */
export function shareParentLink(url: string): void {
  const text = "Davomatim va natijalarimni shu havola orqali koʻrib turing";
  const link = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
  if (tg?.openTelegramLink) tg.openTelegramLink(link);
  else window.open(link, "_blank", "noopener");
}
