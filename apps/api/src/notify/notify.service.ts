import { Inject, Injectable } from "@nestjs/common";
import type { StaffPermission } from "@samarqand/shared";
import { ENV, type Env } from "../config/env";
import { PrismaService } from "../prisma/prisma.service";
import {
  TELEGRAM_TRANSPORT,
  type ChoiceButton,
  type LinkButton,
  type TelegramTransport,
} from "./telegram-transport";
import { noteHtml, noteRich, type Note } from "./note";
import type { PostMessage } from "./post-sender";
import { richCard } from "./rich-card";
import { widgetCardHtml, type WidgetCard } from "./widget-card";
import { logBot } from "./bot-log";

/** Telegram HTML uchun: foydalanuvchi kiritgan matn teg bo'lib ketmasin */
export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Bot nomidan xabarlar (T-027). Hech qachon xato tashlamaydi: xabar ketmasa ham asosiy amal bajariladi.
 * Shaxsiy ma'lumot (telefon, ism) faqat xabarning o'zida, logga yozilmaydi.
 */
@Injectable()
export class NotifyService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(TELEGRAM_TRANSPORT) private readonly transport: TelegramTransport,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Admin paneldagi sahifaga tugma */
  adminButton(text: string, path: string): LinkButton {
    return { text, url: `${this.env.ADMIN_URL.replace(/\/$/, "")}/${path.replace(/^\//, "")}` };
  }

  /** T-370: Telegram panelni shu manzil bilan to'g'ridan-to'g'ri ochadi (initData'ni o'zi qo'shadi) */
  panelUrl(): string {
    return this.adminButton("", "login").url;
  }

  /** T-370: xodimning chatidagi menyu tugmasi panelni ochadi; boshqalarda umumiy "Ilova" tugmasi */
  async setMenu(telegramId: bigint, staff: boolean): Promise<void> {
    await this.transport.setMenu(telegramId, staff ? { text: "Panel", url: this.panelUrl() } : null);
  }

  /** Mini App sahifasini Telegram ichida ochadigan tugma (T-093). MINIAPP_URL bo'lmasa tugma yo'q */
  appButton(text: string, path: string): LinkButton | undefined {
    const base = this.env.MINIAPP_URL?.replace(/\/$/, "");
    return base ? { text, url: `${base}/${path.replace(/^\//, "")}`, webApp: true } : undefined;
  }

  /** Botga taklif havolasi (T-143): o'quvchi bosib /start qiladi. Bot nomi aniqlanmasa null */
  async botLink(): Promise<string | null> {
    const name = await this.transport.botUsername();
    return name ? `https://t.me/${name}` : null;
  }

  /**
   * Faol ustoz va yordamchilarga. perm berilsa, yordamchilardan faqat shu bo'limi borlarga (T-198).
   * choices: bot ishlaydigan tanlov tugmalari (T-196). Note (T-307): boy xabar, rad etilsa oddiy matn
   */
  async toStaff(
    content: Note,
    button?: LinkButton,
    opts: { choices?: ChoiceButton[][]; perm?: StaffPermission } = {},
  ): Promise<void> {
    const { choices, perm } = opts;
    const staff = await this.prisma.user.findMany({
      where: {
        isBlocked: false,
        telegramId: { not: null },
        OR: [{ role: "TEACHER" }, { role: "ASSISTANT", ...(perm ? { permissions: { has: perm } } : {}) }],
      },
      select: { telegramId: true },
    });
    await Promise.all(
      staff.flatMap((s) =>
        s.telegramId === null ? [] : [this.deliver(s.telegramId, content, button, choices)],
      ),
    );
  }

  /**
   * Kartochkali xabar. Navbat bilan: vidjet (T-304, `html` izoh bo'lib), boy xabar (T-306, sarlavha va jadval),
   * oxiri oddiy `html` matn. Biri o'chiq yoki Telegram rad etsa keyingisi ketadi: ma'lumot yo'qolmaydi
   */
  async cardToUser(userId: string, card: WidgetCard, html: string, button?: LinkButton): Promise<boolean> {
    const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { telegramId: true } });
    if (!u?.telegramId) return false;
    const ok = await this.sendCard(u.telegramId, card, html, button);
    await logBot(this.prisma, userId, html, ok);
    return ok;
  }

  private async sendCard(chatId: bigint, card: WidgetCard, html: string, button?: LinkButton) {
    if (this.env.TELEGRAM_WIDGETS === "on") {
      const ok = await this.transport.sendWidget(chatId, {
        html: widgetCardHtml(card),
        caption: html,
        button,
      });
      if (ok) return true;
    }
    if (this.env.TELEGRAM_RICH === "on" && (await this.transport.sendRich(chatId, richCard(card), button)))
      return true;
    return this.transport.send(chatId, html, button);
  }

  /** T-307: xodimning o'ziga (masalan /yangi kartalari) boy xabar, rad etilsa oddiy matn */
  async noteToUser(userId: string, note: Note, button?: LinkButton, choices?: ChoiceButton[][]) {
    const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { telegramId: true } });
    return u?.telegramId ? this.deliver(u.telegramId, note, button, choices) : false;
  }

  private async deliver(
    chatId: bigint,
    content: string | Note,
    button?: LinkButton,
    choices?: ChoiceButton[][],
  ): Promise<boolean> {
    if (typeof content === "string") return this.transport.send(chatId, content, button, choices);
    if (
      this.env.TELEGRAM_RICH === "on" &&
      (await this.transport.sendRich(chatId, noteRich(content), button, choices))
    )
      return true;
    return this.transport.send(chatId, noteHtml(content), button, choices);
  }

  /** T-309: foydalanuvchining o'z chatiga fayl. true: Telegram qabul qildi */
  async documentToUser(
    userId: string,
    file: { bytes: Buffer; name: string },
    caption: string,
  ): Promise<boolean> {
    const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { telegramId: true } });
    return u?.telegramId ? this.transport.sendDocument(u.telegramId, file, caption) : false;
  }

  /** T-362: e'lon xabari; messageId qaytadi (keyin o'chirish uchun), yetmasa null */
  post(chatId: bigint, m: PostMessage) {
    return this.transport.post(chatId, m);
  }

  /** T-362: bot yuborgan xabarni chatdan o'chirish */
  unpost(chatId: bigint, messageId: number): Promise<boolean> {
    return this.transport.remove(chatId, messageId);
  }

  /** T-194: foydalanuvchining o'z chatiga rasm. true: Telegram qabul qildi */
  async photoToUser(userId: string, jpeg: Buffer, caption: string): Promise<boolean> {
    const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { telegramId: true } });
    return u?.telegramId ? this.transport.sendPhoto(u.telegramId, jpeg, caption) : false;
  }

  /**
   * true: Telegram qabul qildi (bot bloklangan, foydalanuvchi yo'q yoki hali Telegram'ga ulanmagan bo'lsa false).
   * T-382: o'quvchi yoki ota-onaga ketgani "Xabarlar"dagi suhbatga bot xabari bo'lib yoziladi
   */
  async toUser(
    userId: string,
    html: string,
    button?: LinkButton,
    choices?: ChoiceButton[][],
  ): Promise<boolean> {
    const ok = await this.sendRaw(userId, html, button, choices);
    if (ok !== null) await logBot(this.prisma, userId, html + (button ? `\n[${button.text}]` : ""), ok);
    return ok ?? false;
  }

  /** Xodim javobi (T-358): suhbatga o'zi yoziladi, bot xabari bo'lib takrorlanmaydi */
  async replyToUser(userId: string, html: string, button?: LinkButton): Promise<boolean> {
    return (await this.sendRaw(userId, html, button)) ?? false;
  }

  /** null: Telegram'ga ulanmagan (yuborilmadi) */
  private async sendRaw(
    userId: string,
    html: string,
    button?: LinkButton,
    choices?: ChoiceButton[][],
  ): Promise<boolean | null> {
    const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { telegramId: true } });
    return u?.telegramId ? this.transport.send(u.telegramId, html, button, choices) : null;
  }
}
