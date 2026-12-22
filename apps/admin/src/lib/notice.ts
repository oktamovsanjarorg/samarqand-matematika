/** T-309: sahifa pastidagi qisqa bildirishnoma ("Fayl Telegram'ga yuborildi"). Bitta vaqtda bittasi */
export interface NoticeMessage {
  text: string;
  tone: "success" | "danger";
  /** T-406: xabardagi tugma ("Qaytarish"); bosilsa xabar yopiladi */
  action?: { label: string; run: () => void };
}

type Listener = (n: NoticeMessage) => void;
const listeners = new Set<Listener>();

export function notify(n: NoticeMessage): void {
  for (const l of listeners) l(n);
}

export function onNotice(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}
