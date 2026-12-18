/** Tailwind preset: ranglar tokens.css o'zgaruvchilaridan olinadi. Admin va Mini App shu presetni ishlatadi. */
const c = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  theme: {
    extend: {
      fontFamily: {
        // R-01: Commissioner'da U+02BB (oʻ, gʻ) bor, Manrope'da yo'q edi
        sans: ['"Commissioner Variable"', "system-ui", "sans-serif"],
      },
      // R-01: o'lchamlar shkalasi (docs/redesign/DESIGN.md). Eski text-sm/xs o'zgarmaydi, yangi ekranlar shularni oladi
      fontSize: {
        big: ["2.0625rem", { lineHeight: "1.1", letterSpacing: "-0.02em", fontWeight: "700" }],
        title: ["1.4375rem", { lineHeight: "1.2", letterSpacing: "-0.015em", fontWeight: "700" }],
        block: ["1rem", { lineHeight: "1.3", fontWeight: "650" }],
        body: ["0.9375rem", { lineHeight: "1.42" }],
        sub: ["0.84375rem", { lineHeight: "1.4" }],
        cap: ["0.78125rem", { lineHeight: "1.35", fontWeight: "600" }],
        nav: ["0.71875rem", { lineHeight: "1.2", fontWeight: "600" }],
      },
      colors: {
        bg: c("bg"),
        surface: c("surface"),
        section: c("section"),
        text: c("text"),
        hint: c("hint"),
        link: c("link"),
        danger: c("danger"),
        success: c("success"),
        brand: { DEFAULT: c("brand"), soft: "rgb(var(--c-brand) / var(--brand-soft-alpha))" },
        accent: c("accent"),
        tile: c("tile"),
        line: c("line"),
        soft: c("soft"),
        track: { DEFAULT: c("track"), text: c("track-text") },
        field: c("field"),
        "on-brand": { warn: c("on-brand-warn"), bad: c("on-brand-bad") },
        // T-380: Xabarlar (Telegram kabi)
        chat: { wall: c("chat-wall"), in: c("chat-in"), out: c("chat-out"), meta: c("chat-meta") },
        av: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((i) => [i, c(`av-${i}`)])),
      },
      // Matn rangi alohida: tungi rejimda brend fon (oq matn ostida) to'q, brend matn (to'q fonda) och bo'lishi kerak.
      // Bitta rang ikkalasida 4.5:1 bera olmaydi (T-071)
      textColor: { brand: c("brand-text") },
      // T-369: xuddi shunday: tungi rejimda qizil, yashil va sariq matn och, ular fon bo'lsa (oq matn ostida) to'qroq
      backgroundColor: { danger: c("danger-fill"), success: c("success-fill"), accent: c("accent-fill") },
      // R-01: blok (kompyuterda) 14px, tugma va maydon 10px, pastdan chiqadigan oyna 18px
      borderRadius: { card: "16px", block: "14px", ctl: "10px", sheet: "18px" },
      // R-01: bosiladigan joy 44px, ro'yxat qatori 56px, asosiy tugma 48px
      minHeight: { tap: "44px", row: "56px", btn: "48px" },
      spacing: {
        "safe-top": "calc(var(--tg-safe-area-inset-top, 0px) + var(--tg-content-safe-area-inset-top, 0px))",
        "safe-bottom": "max(var(--tg-safe-area-inset-bottom, 0px), env(safe-area-inset-bottom, 0px))",
      },
    },
  },
};
