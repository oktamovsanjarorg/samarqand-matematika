import { Injectable, type OnModuleInit } from "@nestjs/common";
import { aiErrorText, AiHealth } from "../ai/ai-health";
import { AlertService } from "./alert.service";

export const aiDownText = (status: number) =>
  `🛑 <b>AI toʻxtadi</b>: ${aiErrorText(status)}.\nOʻquvchilarning AI yordamchisi va admin agenti ishlamayapti.`;

export const AI_UP_TEXT = "✅ <b>AI yana ishlayapti</b>";

/**
 * T-268: AI hisobi kuzatuvi. Hisob xatosi (mablag' tugagan, kalit bekor) boshlanganda va o'tganda
 * dasturchiga (ALERT_TELEGRAM_IDS) bitta xabar. T-384: "qoldiq kam" xabari olib tashlandi.
 * Ustozga ko'rsatiladigan holat bosh sahifada (T-163) o'zgarmagan.
 */
@Injectable()
export class AiWatch implements OnModuleInit {
  constructor(
    private readonly health: AiHealth,
    private readonly alert: AlertService,
  ) {}

  onModuleInit() {
    this.health.onAccount(({ down, status }) =>
      this.alert.ai(down ? `down|${status}` : "up", down ? aiDownText(status) : AI_UP_TEXT),
    );
  }
}
