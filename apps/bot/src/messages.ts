import type { BotMessageStatus } from "@samarqand/shared";
import type { StaffInviteStatus } from "@samarqand/shared";
import { InlineKeyboard } from "grammy";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * /start javobi (R-12, bot-01): HTML (parse_mode). Xodimga (T-370) panel to'g'ridan-to'g'ri ochiladi
 */
export function startMessage(opts: {
  firstName: string;
  miniappUrl: string;
  panelUrl?: string | null;
  /** t1218: false: guruhga qo'shilmagan o'quvchi (undefined: bilinmaydi, a'zo deb olinadi) */
  member?: boolean;
}) {
  const hello = `<b>Xush kelibsiz, ${esc(opts.firstName)}!</b>`;
  if (opts.panelUrl)
    return {
      text: `${hello}\nDarslar, davomat va toʻlovlar boshqaruv panelida.`,
      keyboard: new InlineKeyboard().webApp("Panelni ochish", opts.panelUrl),
    };
  if (opts.member === false)
    return {
      text: `${hello}\n${NOT_MEMBER_NOTE}`,
      keyboard: new InlineKeyboard().webApp("Ilovani ochish", opts.miniappUrl),
    };
  return {
    text: `${hello}\nDavomat, natijalar va AI yordamchi ilovada.`,
    keyboard: new InlineKeyboard().webApp("Ilovani ochish", opts.miniappUrl),
  };
}

/**
 * Botga yozilgan oddiy matnga javob (T-129, T-360): matn ustozga yetadi, natija yoziladi.
 * Xabar ketmasa (API xatosi) buni ham aytamiz: odam yetdi deb o'ylab qolmasin
 */
export const MESSAGE_REPLIES: Record<BotMessageStatus, string> = {
  sent: "✅ Xabaringiz ustozga yetdi. Javob shu yerga va ilovaga keladi.",
  limit: "Juda koʻp xabar yozildi. Birozdan keyin yozing: ustoz xabarlaringizni koʻradi.",
  long: "Xabar juda uzun. Qisqaroq qilib yoki boʻlib yozing.",
  staff:
    "Siz xodimsiz. Oʻquvchi va ota-onalarga javob boshqaruv panelida, «Xabarlar» boʻlimida yoziladi: /admin",
  closed: "Hisobingiz bloklangan.",
};
/** t1218: guruhsiz yoki qabul qilinmagan foydalanuvchi: faqat ro'yxatdan o'tish va ustozga yozish */
export const NOT_MEMBER_NOTE =
  "Siz hali guruhga qoʻshilmagansiz. Ustoz tasdiqlashini kuting. Ilovada ismingizni va raqamingizni kiriting, savolingiz boʻlsa shu yerga yozing: ustozga yetadi.";
export const MESSAGE_FAILED = "Hozir xabarni yetkazib boʻlmadi, birozdan keyin qayta yozing.";
export const MESSAGE_TEXT_ONLY = "Hozircha faqat matnli xabar ustozga yetadi. Savolingizni yozib yuboring.";
export const UNKNOWN_COMMAND = "Bunday buyruq yoʻq. Ustozga savolingiz boʻlsa, oddiy matn qilib yozing.";

export const ADMIN_NOT_STAFF = "Boshqaruv paneli faqat ustoz va yordamchilar uchun.";
export const ADMIN_FAILED = "Hozir havola yaratib boʻlmadi, birozdan keyin urinib koʻring.";

/** /admin javobi: bir martalik havola tugmasi */
export function adminLinkMessage(url: string) {
  const text =
    "🔐 Boshqaruv paneliga kirish havolasi.\n\nHavola 5 daqiqa amal qiladi va faqat bir marta ishlaydi. Uni hech kimga yubormang.";
  return { text, keyboard: new InlineKeyboard().url("Panelni ochish", url) };
}

/** Raqam ulashilgandan keyingi javob (BR-S02: faqat o'z raqami) */
export const PHONE_REPLIES = {
  saved: "✅ Raqamingiz saqlandi. Ilovaga qaytishingiz mumkin.",
  match: "✅ Raqamingiz ustoz roʻyxatida bor. Ilovaga qayting va kimligingizni tasdiqlang.",
  foreign: "Faqat oʻzingizning raqamingizni ulashing: pastdagi tugmani bosing.",
  unknown: "Avval ilovani bir marta oching, keyin raqamni ulashing.",
  failed: "Hozir raqamni saqlab boʻlmadi, birozdan keyin urinib koʻring.",
} as const;

/** O'quvchi /ota: ota-onaga yuboriladigan havola */
export function parentInviteMessage(link: string) {
  const text = `👨‍👩‍👦 Ota-onangizni ulash uchun quyidagi havolani ularga yuboring:\n\n${link}\n\nUlar havolani ochib, raqamini ulashadi. Ustoz qoʻngʻiroq qilib tasdiqlagach, natijalaringiz haqida xabar oladi.`;
  const share = `https://t.me/share/url?url=${encodeURIComponent(link)}`;
  return { text, keyboard: new InlineKeyboard().url("📤 Ota-onaga yuborish", share) };
}

export const PARENT_ONLY_STUDENT =
  "Bu buyruq guruhdagi oʻquvchilar uchun. Avval ilovani oching; ustoz sizni guruhga qoʻshgach ishlaydi.";

/** T-231: ota-ona havolani ochdi: avval kimning ota-onasi ekanini tasdiqlaydi */
export function parentConfirmMessage(studentName: string, code: string) {
  const text = `Assalomu alaykum! Siz ${studentName}ning ota-onasimisiz?`;
  const keyboard = new InlineKeyboard().text("✅ Ha, ota-onasiman", `pp:${code}`).text("Yoʻq", "pn");
  return { text, keyboard };
}

export const PARENT_PREVIEW_REPLIES = {
  invalid: "Havola notoʻgʻri. Farzandingizdan yoki ustozdan yangisini soʻrang.",
  self: "Bu havola oʻquvchining oʻzi uchun emas: uni ota-onangizga yuboring.",
} as const;
export const PARENT_NOT_MINE =
  "Unda bu havola sizga emas. Farzandingizdan yoki ustozdan toʻgʻri havolani soʻrang.";

/** "Ha" bosildi: o'z raqamini ulashishni so'raymiz */
export const PARENT_ASK_CONTACT =
  "Pastdagi tugma orqali oʻz raqamingizni ulashing. Shundan keyin farzandingizning davomati va natijalari haqida shu yerda xabar olasiz.";
export const SHARE_CONTACT_BUTTON = "📱 Raqamni ulashish";

export const PARENT_REPLIES: Record<string, string> = {
  created: "✅ Soʻrov yuborildi. Ustoz qoʻngʻiroq qilib tasdiqlaydi.",
  approved:
    "✅ Raqamingiz ustoz roʻyxatida bor: farzandingizga ulandingiz. Natijalar haqida shu yerda xabar olasiz.",
  exists: "Soʻrovingiz allaqachon bor. Ustoz tasdiqlashini kuting.",
  invalid_code: "Havola notoʻgʻri. Farzandingizdan yangisini soʻrang.",
  not_own_contact: "Faqat oʻzingizning raqamingizni ulashing.",
  self: "Bu havola oʻquvchining oʻzi uchun emas: uni ota-onangizga yuboring.",
  limit: "Bu oʻquvchiga ota-onalar soni toʻlgan. Ustozga murojaat qiling.",
  rejected_before: "Oldingi soʻrov rad etilgan. Ustozga murojaat qiling.",
  is_student: "Siz oʻquvchi sifatida roʻyxatdasiz. Ustozga murojaat qiling.",
};

/** T-155: /start s_<kod> (ustozning yordamchi taklif havolasi) */
export const STAFF_INVITE_REPLIES: Record<StaffInviteStatus, string> = {
  ok: "✅ Siz ustoz yordamchisi boʻldingiz. Admin panelga kirish uchun /admin deb yozing.",
  invalid: "Havola eskirgan yoki ishlatilgan. Ustozdan yangi havola soʻrang.",
  already: "Siz allaqachon yordamchisiz. Admin panel: /admin",
  teacher: "Siz ustozsiz, havola kerak emas. Admin panel: /admin",
  parent: "Ota-ona akkaunti yordamchi boʻla olmaydi. Havolani boshqa Telegram akkauntdan oching.",
  blocked: "Akkauntingiz bloklangan. Ustozga murojaat qiling.",
};
export const STAFF_INVITE_FAILED = "Hozir ulab boʻlmadi, birozdan keyin havolani qayta oching.";
