import { Injectable } from "@nestjs/common";

export interface AiFailure {
  since: Date;
  /** HTTP status; 0: tarmoq xatosi */
  status: number;
}

/** Xato statusidan ustozga tushunarli sabab (T-163). Provayder xato matni ko'rsatilmaydi */
export function aiErrorText(status: number): string {
  if (status === 402) return "AI hisobida mablagʻ tugagan: hisobni toʻldirish kerak";
  if (status === 401 || status === 403) return "AI kaliti notoʻgʻri yoki bekor qilingan";
  return "AI hozir javob bermayapti, birozdan keyin urinib koʻring";
}

/** Xatodan status: DeepSeekError va Anthropic APIError ikkalasida `status` bor */
export const statusOf = (e: unknown): number => {
  const s = (e as { status?: unknown } | null)?.status;
  return typeof s === "number" ? s : 0;
};

/** Hisob darajasidagi xato (T-268): mablag' tugagan yoki kalit bekor. Qayta urinish yordam bermaydi */
export const isAccountError = (status: number) => status === 401 || status === 402 || status === 403;

export type AccountListener = (event: { down: boolean; status: number }) => void;

/**
 * AI xizmati holati (T-163): oxirgi chaqiruv xato bo'lsa, qachondan beri va qaysi status.
 * Xotirada: API qayta ishga tushsa tozalanadi, birinchi muvaffaqiyatli javob ham tozalaydi.
 * T-268: hisob xatosi boshlanganda va o'tganda tinglovchiga bir marta aytiladi (dasturchiga xabar).
 */
@Injectable()
export class AiHealth {
  private failure: AiFailure | null = null;
  private listener: AccountListener | null = null;

  onAccount(cb: AccountListener): void {
    this.listener = cb;
  }

  ok(): void {
    const was = this.failure;
    this.failure = null;
    if (was && isAccountError(was.status)) this.listener?.({ down: false, status: was.status });
  }

  fail(status: number, now = new Date()): void {
    const wasAccount = !!this.failure && isAccountError(this.failure.status);
    this.failure = { since: this.failure?.since ?? now, status };
    if (isAccountError(status) && !wasAccount) this.listener?.({ down: true, status });
  }

  get(): AiFailure | null {
    return this.failure;
  }
}
