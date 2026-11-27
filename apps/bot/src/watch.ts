import { statfs } from "node:fs/promises";

export interface WatchDeps {
  /** Tashqi manzil (Caddy, TLS, DNS ham zanjirda): foydalanuvchi ko'radigan yo'l */
  healthy(): Promise<boolean>;
  /** Disk bandligi foizda; aniqlanmasa null */
  diskPercent(): Promise<number | null>;
  send(text: string): Promise<void>;
}

/** Ketma-ket shuncha muvaffaqiyatsiz tekshiruvdan keyin xabar: deploy paytidagi qisqa uzilish signal emas */
export const FAILS_BEFORE_ALERT = 3;
export const DISK_LIMIT = 85;

/**
 * T-195: server nazorati (ona tili loyihasidagi health-watch). Xabar faqat holat O'ZGARGANDA ketadi
 * (yiqildi → tuzaldi): har tekshiruvda takrorlansa dasturchi xabarlarni o'chirib qo'yadi va haqiqiy
 * nosozlikni ko'rmaydi. Disk chegarasi 5% gisterezis bilan: chegara atrofida tebranish shovqin bermaydi.
 */
export function createWatch(deps: WatchDeps) {
  let fails = 0;
  let down = false;
  let diskHigh = false;
  return async function check(): Promise<void> {
    const ok = await deps.healthy().catch(() => false);
    fails = ok ? 0 : fails + 1;
    if (!down && fails >= FAILS_BEFORE_ALERT) {
      down = true;
      await deps.send(
        `🛑 Ilova javob bermayapti (${FAILS_BEFORE_ALERT} ta tekshiruv ketma-ket). Serverni tekshiring.`,
      );
    } else if (down && ok) {
      down = false;
      await deps.send("✅ Ilova yana ishlayapti.");
    }
    const disk = await deps.diskPercent().catch(() => null);
    if (disk === null) return;
    if (!diskHigh && disk >= DISK_LIMIT) {
      diskHigh = true;
      await deps.send(`⚠️ Server diski ${disk}% band. Joy tugasa ilova va zaxira toʻxtaydi.`);
    } else if (diskHigh && disk < DISK_LIMIT - 5) {
      diskHigh = false;
      await deps.send(`✅ Disk boʻshadi: ${disk}% band.`);
    }
  };
}

/** Konteyner ichida `/` hostning diskini ko'rsatadi (overlay) */
export async function rootDiskPercent(): Promise<number | null> {
  const s = await statfs("/");
  return s.blocks ? Math.round(((s.blocks - s.bavail) / s.blocks) * 100) : null;
}
