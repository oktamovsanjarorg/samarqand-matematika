import { messageDay, messageTime } from "@samarqand/shared";

/** T-380: Telegram'ga o'xshash bo'laklar (ona tili loyihasidagidek): rangli avatar va ro'yxatdagi vaqt */
const AV = ["bg-av-0", "bg-av-1", "bg-av-2", "bg-av-3", "bg-av-4", "bg-av-5", "bg-av-6"] as const;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

/** Rang odamning id'si bo'yicha: doim bir xil */
export function TgAvatar({ id, name, size = 48 }: { id: string; name: string; size?: number }) {
  const hash = [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white ${AV[hash % AV.length]}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
    >
      {initials(name)}
    </span>
  );
}

const WEEK = ["Yak", "Dush", "Sesh", "Chor", "Pay", "Jum", "Shan"];

/** Ro'yxatdagi vaqt: bugun soat, shu hafta kun nomi, eskisi sana (Telegram kabi) */
export function listTime(iso: string, now = Date.now()): string {
  const day = messageDay(iso, now);
  if (day === "Bugun") return messageTime(iso);
  if (day === "Kecha") return day;
  const ago = (now - new Date(iso).getTime()) / 86_400_000;
  if (ago < 6) return WEEK[new Date(new Date(iso).getTime() + 5 * 3_600_000).getUTCDay()] ?? day;
  return day;
}
