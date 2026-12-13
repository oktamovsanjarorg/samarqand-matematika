export type SaveState = "saved" | "saving" | "error";

/** Qayta yuborishdan foyda yo'q: urinish yopilgan, savol yo'q yoki javob noto'g'ri */
const FINAL = [400, 404, 409];

/**
 * Yakuniy rad javobi yutiladi, tarmoq va server xatosi qayta yuborish uchun tashqariga chiqadi.
 * 409: urinish serverda yopilgan, ekran "saqlandi" bilan qolmasligi uchun xabar beriladi.
 */
function skipFinal(onClosed: () => void) {
  return (e: unknown) => {
    const status = (e as { status?: number }).status ?? 0;
    if (!FINAL.includes(status)) throw e;
    if (status === 409) onClosed();
  };
}

/**
 * Tez test javoblari navbati (BR-QT02): so'rovlar bittadan ketadi, har savolning oxirgi javobi yuboriladi.
 * Yetmagan javob navbatda qoladi: keyingi push yoki flush uni qayta yuboradi.
 */
export function answerQueue(
  send: (q: number, value: string) => Promise<unknown>,
  onState: (s: SaveState) => void = () => undefined,
  onClosed: () => void = () => undefined,
) {
  const pending = new Map<number, string>();
  let running: Promise<void> | null = null;

  async function drain() {
    onState("saving");
    try {
      for (let next = pending.entries().next(); !next.done; next = pending.entries().next()) {
        const [q, value] = next.value;
        await send(q, value).catch(skipFinal(onClosed));
        if (pending.get(q) === value) pending.delete(q);
      }
      onState("saved");
    } catch {
      onState("error");
    } finally {
      running = null;
    }
  }

  const run = () => (pending.size ? (running ??= drain()) : Promise.resolve());

  return {
    size: () => pending.size,
    push(q: number, value: string) {
      pending.set(q, value);
      void run();
    },
    /** Navbatni bo'shatadi; yetmagan javob qolsa xato (topshirish to'xtaydi) */
    async flush() {
      await run();
      if (pending.size) throw new Error("Javoblar saqlanmadi: internetni tekshirib, qayta urining");
    },
  };
}
