import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { aiErrorText, AiHealth } from "../ai/ai-health";
import { deepseekBalance, type BalanceFetch } from "../ai/deepseek-balance";
import { Ticker } from "../common/ticker";
import { ENV, type Env } from "../config/env";
import { AlertService } from "./alert.service";

/** Shundan kam qolsa ogohlantiriladi (dollar) */
export const LOW_BALANCE = 2;
const DAY = 86_400_000;
const HOUR_SEC = 3600;

/** Qoldiq xabari (faqat log): kuniga bir marta, tiklansa yana kamayganda qaytadan */
export const lowBalanceText = (usd: number) =>
  [
    `💸 <b>AI hisobida ${usd.toFixed(2)} dollar qoldi</b>`,
    "Tugasa oʻquvchilarning AI yordamchisi va admin agenti ishlamay qoladi. DeepSeek hisobini toʻldiring.",
  ].join("\n");

export const aiDownText = (status: number) =>
  `🛑 <b>AI toʻxtadi</b>: ${aiErrorText(status)}.\nOʻquvchilarning AI yordamchisi va admin agenti ishlamayapti.`;

export const AI_UP_TEXT = "✅ <b>AI yana ishlayapti</b>";

/**
 * T-268: AI hisobi kuzatuvi. Hisob xatosi (mablag' tugagan, kalit bekor) boshlanganda va o'tganda
 * dasturchiga (ALERT_TELEGRAM_IDS) bitta xabar; DeepSeek'da har soat qoldiq tekshiriladi.
 * Ustozga ko'rsatiladigan holat bosh sahifada (T-163) o'zgarmagan.
 */
@Injectable()
export class AiWatch implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger("AiWatch");
  private readonly ticker = new Ticker(this.log);
  private readonly balance: BalanceFetch | null;
  private warnedAt = 0;

  constructor(
    private readonly health: AiHealth,
    private readonly alert: AlertService,
    @Inject(ENV) private readonly env: Env,
  ) {
    const key = env.AI_PROVIDER === "deepseek" ? env.DEEPSEEK_API_KEY : undefined;
    this.balance = key ? deepseekBalance(key) : null;
  }

  onModuleInit() {
    this.health.onAccount(({ down, status }) =>
      this.alert.ai(down ? `down|${status}` : "up", down ? aiDownText(status) : AI_UP_TEXT),
    );
    // Testlarda (WEEKLY_TICK_SEC=0) davriy tekshiruv yo'q, check() to'g'ridan-to'g'ri chaqiriladi
    if (this.balance && this.env.WEEKLY_TICK_SEC) this.ticker.start(HOUR_SEC, () => this.check(new Date()));
  }

  onModuleDestroy() {
    return this.ticker.stop();
  }

  /**
   * true: kam qoldiq qayd etildi. Egasi (2026-12-13): qoldiq xabari Telegram'ga kelmasin — faqat logda
   * (`prod-check logs`/Loki: "AI balansi"). Mablag' tugaganda «AI toʻxtadi» xabari o'zgarmagan.
   */
  async check(now: Date, fetch: BalanceFetch | null = this.balance): Promise<boolean> {
    const usd = fetch ? await fetch() : null;
    if (usd === null) return false;
    this.log.log(`AI balansi: ${usd.toFixed(2)} dollar`);
    if (usd >= LOW_BALANCE) {
      this.warnedAt = 0;
      return false;
    }
    if (now.getTime() - this.warnedAt < DAY) return false;
    this.warnedAt = now.getTime();
    this.log.warn(
      lowBalanceText(usd)
        .replace(/<\/?b>/g, "")
        .replace("\n", " "),
    );
    return true;
  }
}
