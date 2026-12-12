import { STAFF_ROLES } from "@samarqand/shared";
import type { PrismaService } from "../prisma/prisma.service";

/** Telegram HTML'ini suhbatda ko'rsatish uchun oddiy matnga */
export function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();
}

/**
 * T-382 (ona tili loyihasidagi chat-log kabi): bot o'quvchi yoki ota-onaga yuborgan xabar uning suhbatiga
 * "bot xabari" bo'lib yoziladi: ustoz "Xabarlar"da botning shu odam bilan butun jarayonini ko'radi.
 * Xodimlarga ketgani yozilmaydi. Hech qachon xato tashlamaydi: asosiy amal to'xtamasin
 */
export async function logBot(prisma: PrismaService, userId: string, html: string, delivered: boolean) {
  try {
    const u = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (!u || (STAFF_ROLES as readonly string[]).includes(u.role)) return;
    const text = htmlToText(html).slice(0, 4000);
    if (!text) return;
    await prisma.directMessage.create({
      data: { userId, direction: "OUT", text, bot: true, delivered, handledAt: new Date() },
    });
  } catch {
    // Jurnal faqat qulaylik
  }
}
