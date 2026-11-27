/** T-194: natija kartasi (JPEG, 900×900) hajmi chegarasi: haqiqiy karta ~100 KB */
export const MAX_SHARE_CARD_BYTES = 600_000;

export const SHARE_CARD_ERRORS = {
  /** Bot foydalanuvchiga yoza olmadi (botni bloklagan yoki /start bosmagan) */
  BOT_UNREACHABLE: "BOT_UNREACHABLE",
} as const;
