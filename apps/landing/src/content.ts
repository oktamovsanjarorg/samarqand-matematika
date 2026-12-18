import { CalendarCheck, Bot, FileCheck, type LucideIcon } from "lucide-react";

/** Placeholder'larni prerender Caddy shabloniga almashtiradi: ilova (DOMAIN) va sayt (so'rov hosti) manzili */
export const APP_URL = "__APP__";
export const SITE_URL = "__SITE__";

export const SITE_TITLE = "Samarqand matematika: matematika darsi, natijasi koʻrinib turadi";
export const SITE_DESCRIPTION =
  "Samarqanddagi matematika guruh darslari. Davomat, uy vazifasi va nazorat natijasi oʻsha kuni ota-onaga Telegramʼda keladi.";

export const HERO_TITLE = "Matematika darsi. Natijasi koʻrinib turadi.";
export const HERO_TEXT =
  "Samarqanddagi guruh darslari. Davomat, uy vazifasi va nazorat natijasi oʻsha kuni Telegramʼga keladi.";

export interface Item {
  Icon: LucideIcon;
  title: string;
  text: string;
}

/** "Ota-ona va o'quvchi nimani ko'radi" (sayt-01) */
export const SEES: Item[] = [
  { Icon: CalendarCheck, title: "Har darsdan keyin", text: "Keldimi, vazifani qildimi, ustoz nima dedi" },
  { Icon: FileCheck, title: "Har nazoratdan keyin", text: "Ball, oʻrin va qaysi boʻlim zaifligi" },
  { Icon: Bot, title: "Uyda qiynalsa", text: "Masala rasmini yuboradi, AI avval ishora beradi" },
];

export const FAQ = [
  {
    q: "Ilova oʻrnatish kerakmi?",
    a: "Yoʻq. Hammasi Telegram ichida ochiladi: botni oching va «Ilovani ochish» tugmasini bosing. Telefon, planshet va kompyuterda ishlaydi.",
  },
  {
    q: "Ota-ona nimalarni koʻradi?",
    a: "Har darsdan keyin farzandi keldimi, uy vazifasini qildimi va ustoz nima degani Telegram xabarida keladi. Nazoratdan keyin ball, oʻrin va zaif boʻlimlar. Hammasi ilovada ham turadi.",
  },
  {
    q: "Ota-ona qanday ulanadi?",
    a: "Farzandingiz ilovada «Telegramʼda yuborish» tugmasini bosib, havolani sizga joʻnatadi. Havolani ochib raqamingizni ulashasiz, ustoz qoʻngʻiroq qilib tasdiqlaydi.",
  },
  {
    q: "Toʻlov qanday qilinadi?",
    a: "Ustozga naqd berasiz yoki ilovada kartaga oʻtkazib chek rasmini yuborasiz, ustoz tasdiqlaydi. Muddat tugashiga 3 kun qolganda botga eslatma keladi.",
  },
  {
    q: "AI yordamchi javobni tayyor aytib beradimi?",
    a: "Avval ishora beradi, toʻliq yechimni oʻzingiz urinib koʻrgandan keyin koʻrsatadi. Haftalik test yoki mock ochiq paytida shu test savollari boʻyicha yordam bermaydi. Baholarni faqat ustoz qoʻyadi.",
  },
];
