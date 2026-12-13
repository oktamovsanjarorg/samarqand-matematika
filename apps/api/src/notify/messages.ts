import {
  PARENT_FLAGS,
  type AdminDashboard,
  type ParentFlag,
  type StudentAccess,
  type ThreadPerson,
} from "@samarqand/shared";
import { isFullAccess, type AccessFacts } from "../access/access-rules";
import type { Note } from "./note";
import { plainDay } from "./plain-date";
import { esc } from "./notify.service";

/** Ustozga: yangi ota-ona so'rovi (T-307: qisqa, jadval bilan) */
export const parentRequestNote = (p: {
  parent: string;
  student: string;
  phone: string;
  flags: ParentFlag[];
}): Note => ({
  title: "👨‍👩‍👦 Ota-ona soʻrovi",
  rows: [
    ["Ota-ona", p.parent],
    ["Farzand", p.student],
    ["Telefon", p.phone],
  ],
  warnings: p.flags.map((f) => PARENT_FLAGS[f]),
  hint: "Raqamga qoʻngʻiroq qilib tekshiring, keyin tasdiqlang.",
});

/** Ustozga: ota-ona ustoz yozgan raqam bilan ulandi (T-224) */
export const knownParentNote = (p: {
  parent: string;
  phone: string;
  approved: string[];
  pending: string[];
}): Note => ({
  title: "👨‍👩‍👦 Ota-ona ulandi",
  subject: p.parent,
  rows: [
    ["Telefon", p.phone],
    ...(p.approved.length ? [["Tasdiqlandi", p.approved.join(", ")] as [string, string]] : []),
    ...(p.pending.length ? [["Tasdiq kutmoqda", p.pending.join(", ")] as [string, string]] : []),
  ],
  warnings: p.pending.length ? ["Bu raqam oʻquvchining oʻz raqami deb yozilgan: tekshirib, tasdiqlang."] : [],
  hint: p.pending.length ? undefined : "Raqam roʻyxatingizda bor edi, shuning uchun oʻzi tasdiqlandi.",
});

/** O'quvchiga: kimdir ota-onangiz sifatida so'rov yubordi (begona odam bo'lsa, o'quvchi bilib qoladi) */
export const parentRequestToStudent = (parent: string) =>
  `👨‍👩‍👦 <b>${esc(parent)}</b> sizning ota-onangiz sifatida ulanish soʻrovini yubordi. Ustoz tasdiqlagach, natijalaringiz haqida xabar oladi.`;

export const parentApprovedToParent = (student: string) =>
  `✅ Siz <b>${esc(student)}</b>ning ota-onasi sifatida tasdiqlandingiz. Natijalar haqida shu yerda xabar olasiz.\nKabinetda davomat, natijalar va obunani koʻrasiz, kerak boʻlsa obunani oʻzingiz toʻlaysiz.`;

export const parentApprovedToStudent = (parent: string) =>
  `✅ Ota-onangiz <b>${esc(parent)}</b> tasdiqlandi.`;

export const parentRejectedToParent = (reason: string) => `Soʻrovingiz rad etildi.\nSabab: ${esc(reason)}`;

/** Ustoz qo'lda kiritgan, ismi o'xshash yozuv (T-221). Guruh tanlansa o'zi birlashtiriladi (T-251) */
export interface SimilarManual {
  fullName: string;
  group: string | null;
  phone: string | null;
}

const similarItem = (m: SimilarManual) =>
  `${m.fullName} (${[m.group ?? "guruhsiz", m.phone].filter(Boolean).join(", ")})`;

/** Ustozga: o'quvchi ism va telefonni kiritdi, qabul qilishni kutmoqda. similar: T-221, claimed: T-276 */
export function newStudentNote(
  name: string,
  phone: string,
  similar: SimilarManual[] = [],
  claimed?: string,
): Note {
  return {
    title: "🆕 Yangi oʻquvchi",
    subject: name,
    rows: phone ? [["Telefon", phone]] : [],
    warnings: claimed ? [`Oʻzini roʻyxatdagi «${claimed}» deb aytdi.`] : [],
    list: similar.length
      ? { title: "Roʻyxatda oʻxshash oʻquvchi", items: similar.map(similarItem) }
      : undefined,
    hint: similar.length
      ? "Shu odam boʻlsa «🔗» ni bosing: ismi, guruhi va natijalari unga oʻtadi. Boshqa odam boʻlsa, guruhini tanlang."
      : "Guruhini tanlang: oʻquvchi darhol qabul qilinadi.",
  };
}

/** Ustozga: yangi to'lov cheki (T-308) */
export const paymentSubmittedNote = (p: {
  student: string;
  plan: string;
  amount: string;
  byParent: boolean;
}): Note => ({
  title: "💳 Yangi toʻlov cheki",
  subject: p.student,
  rows: [
    ["Tarif", p.plan],
    ["Summa", `${p.amount} soʻm`],
    ["Yubordi", p.byParent ? "Ota-onasi" : "Oʻzi"],
  ],
  hint: "Chekni tekshirib, tasdiqlang yoki rad eting.",
});

/** Chekni yuborgan ota-onaga (T-120) */
export const paymentApprovedParentText = (child: string, until: string) =>
  `✅ <b>${esc(child)}</b> uchun toʻlov tasdiqlandi. Barcha darslar <b>${until}</b> gacha ochiq.`;

export const paymentRejectedParentText = (child: string, reason: string) =>
  `<b>${esc(child)}</b> uchun toʻlov cheki qabul qilinmadi.\nSabab: ${esc(reason)}\n\nKabinetda qayta yuborishingiz mumkin.`;

export const paymentApprovedText = (until: string) =>
  `✅ Toʻlovingiz tasdiqlandi. Barcha darslar <b>${until}</b> gacha ochiq.`;

/** BR-B08: ustoz tasdiqlangan to'lovni bekor qildi; obuna qolgan bo'lsa uning tugash sanasi */
export const paymentRevokedText = (reason: string, until: string | null) =>
  `Toʻlovingiz bekor qilindi.\nSabab: ${esc(reason)}\n\n${until ? `Darslar <b>${until}</b> gacha ochiq.` : "Pullik darslar yopildi."}`;

export const paymentRevokedParentText = (child: string, reason: string) =>
  `<b>${esc(child)}</b> uchun toʻlov bekor qilindi.\nSabab: ${esc(reason)}`;

export const paymentRejectedText = (reason: string) =>
  `Toʻlov cheki qabul qilinmadi.\nSabab: ${esc(reason)}\n\nIlovada qayta yuborishingiz mumkin.`;

const UZ_MONTHS = [
  "yanvar",
  "fevral",
  "mart",
  "aprel",
  "may",
  "iyun",
  "iyul",
  "avgust",
  "sentabr",
  "oktabr",
  "noyabr",
  "dekabr",
];
const PARTS = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Tashkent",
  day: "numeric",
  month: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Toshkent vaqti bilan: "30-noyabr, 23:59" */
export function uzDateTime(d: Date): string {
  const p = Object.fromEntries(PARTS.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.day}-${UZ_MONTHS[Number(p.month) - 1] ?? ""}, ${p.hour}:${p.minute}`;
}

/** O'quvchiga: haftalik test ochildi (T-080) */
export const weeklyOpenText = (title: string, closesAt: Date) =>
  `📝 Yangi haftalik test: <b>${esc(title)}</b>.\n<b>${uzDateTime(closesAt)}</b> gacha ishlang va har savolga yechim rasmini yuklang.`;

/** O'quvchiga: mock ochildi (T-080) */
export const mockOpenText = (title: string, closesAt: Date) =>
  `🎓 Mock imtihon ochildi: <b>${esc(title)}</b>.\n<b>${uzDateTime(closesAt)}</b> gacha bir marta topshirasiz. Vaqt boshlagan paytingizdan hisoblanadi.`;

/** O'quvchiga: mock yopilishiga 1 kun qoldi, hali topshirmagan (T-118) */
export const mockReminderText = (title: string, closesAt: Date) =>
  `⏰ Mock imtihon <b>${esc(title)}</b> <b>${uzDateTime(closesAt)}</b> da yopiladi.\nHali topshirmadingiz: vaqtingizni oldindan rejalang.`;

/** Ustoz va yordamchilarga: haftalik test yopildi (T-084). Shubha soni faqat xodimga (BR-W05) */
export const weeklyStaffNote = (
  title: string,
  s: { submitted: number; eligible: number; toReview: number; suspected: number },
): Note => ({
  title: "📋 Haftalik test yopildi",
  subject: title,
  rows: [
    ["Topshirdi", `${s.submitted} / ${s.eligible}`],
    ...(s.toReview ? [["Tekshirish kerak", `${s.toReview} ta javob`] as [string, string]] : []),
    ...(s.suspected ? [["Shubhali", `${s.suspected} ta javob`] as [string, string]] : []),
  ],
  hint: s.toReview
    ? "Javoblarni tekshiring: yakuniy ballni siz tasdiqlaysiz."
    : "Hamma javob tekshirilgan, natijalar tayyor.",
});

/** O'quvchiga: haftalik test yopilishiga oz qoldi (BR-W07) */
export const weeklyReminderText = (title: string, hours: number) =>
  `⏰ Haftalik test <b>${esc(title)}</b> yopilishiga ${hours} soat qoldi.\nTopshirilmagan test 0 ball boʻladi.`;

/** O'quvchiga: oyna yopildi, natija (BR-W08) */
export const weeklyResultText = (title: string, score: number, total: number) =>
  `📊 Haftalik test <b>${esc(title)}</b> natijasi: <b>${score}/${total}</b>.\nToʻgʻri javoblarni ilovada koʻring.`;

/** Ota-onaga: haftalik test hisoboti (T-035b). AI shubhasi hech qachon yozilmaydi (BR-W05) */
export const weeklyParentReport = (
  child: string,
  title: string,
  r: { score: number; total: number; place: number; participants: number } | null,
) =>
  r
    ? `📘 <b>${esc(child)}</b> haftalik testda (${esc(title)}) <b>${r.total} balldan ${r.score} ball</b> oldi. ${r.participants} kishi ichida ${r.place}-oʻrinda.`
    : `📘 <b>${esc(child)}</b> haftalik testni (${esc(title)}) topshirmadi, shuning uchun 0 ball.`;

/** O'quvchiga: mock natijasi (T-053) */
export const mockResultText = (
  title: string,
  r: { scaled: number; scaleMax: number; grade: string | null },
) =>
  `📊 Mock <b>${esc(title)}</b> natijasi: <b>${r.scaled}/${r.scaleMax}</b>${r.grade ? `, daraja <b>${esc(r.grade)}</b>` : ""}.\nBoʻlimlar va toʻgʻri javoblar ilovada.`;

/** Ota-onaga: farzandning mock natijasi (T-082). Kam qatnashchida "taxminiy" (BR-M05) */
export const mockParentReport = (
  child: string,
  title: string,
  r: { scaled: number; scaleMax: number; grade: string | null; approx: boolean },
) =>
  `🎓 <b>${esc(child)}</b> sinov imtihonida (${esc(title)}) <b>${r.scaleMax} balldan ${r.scaled} ball</b> oldi${r.grade ? `, darajasi <b>${esc(r.grade)}</b>` : ""}.${r.approx ? " Bu taxminiy natija." : ""}`;

type OfflineMsg = {
  score: number;
  scaleMax: number;
  grade: string | null;
  place: number;
  participants: number;
};
const offlineLine = (r: OfflineMsg) =>
  `<b>${r.score}/${r.scaleMax}</b>${r.grade ? `, daraja <b>${esc(r.grade)}</b>` : ""} · oʻrin: ${r.place}/${r.participants}`;

/** O'quvchiga: offline test natijasi (T-181) */
export const offlineResultText = (title: string, r: OfflineMsg) =>
  `📝 Offline test <b>${esc(title)}</b> natijasi: ${offlineLine(r)}.\nFan boʻlimlari va har savol ilovada.`;

/** T-388: natija boshqa o'quvchiniki edi — avvalgi xabar bekor (o'quvchiga) */
export const offlineResultRetracted = (title: string) =>
  `↩️ Offline test <b>${esc(title)}</b> natijasi sizga xato biriktirilgan edi, u boshqa oʻquvchiniki. Oldingi xabarni eʼtiborsiz qoldiring.`;

/** T-388: ota-onaga — farzandga xato biriktirilgan natija bekor */
export const offlineParentRetracted = (child: string, title: string) =>
  `↩️ <b>${esc(child)}</b> uchun yuborilgan offline test <b>${esc(title)}</b> natijasi xato biriktirilgan edi, u boshqa oʻquvchiniki. Oldingi xabarni eʼtiborsiz qoldiring.`;

/** Ota-onaga: farzandning offline test natijasi (T-181) */
export const offlineParentReport = (child: string, title: string, r: OfflineMsg) =>
  `📝 <b>${esc(child)}</b> «${esc(title)}» testida <b>${r.scaleMax} balldan ${r.score} ball</b> oldi${r.grade ? `, darajasi <b>${esc(r.grade)}</b>` : ""}. ${r.participants} kishi ichida ${r.place}-oʻrinda.`;

/** Ustoz va yordamchiga: bugungi dars o'tdi, davomat olinmagan (T-270) */
export const attendanceReminderNote = (
  group: string,
  time: string,
  marked: number,
  members: number,
): Note => ({
  title: "⏰ Davomat olinmagan",
  subject: group,
  rows: [
    ["Dars", time],
    ["Belgilangan", `${marked} / ${members}`],
  ],
  hint: "Davomatni belgilang: ota-onalarga xabar shundan keyin boradi.",
});

/** Ota-onaga: farzand offline testga kelmadi (T-283), ustoz izohi bilan */
export const offlineAbsentParentText = (child: string, title: string, date: string, note?: string) =>
  `⚠️ <b>${esc(child)}</b> ${plainDay(date)} kuni boʻlgan «${esc(title)}» testiga kelmadi.${note ? `\n\nUstoz izohi: ${esc(note)}` : ""}`;

/** O'quvchiga: ustoz qabul qildi; to'liq kirish uchun nima qolgani aniq yoziladi (T-081) */
export function acceptedText(f: AccessFacts): string {
  if (isFullAccess(f)) return "✅ Ustoz sizni qabul qildi. Barcha darslar va testlar ochiq.";
  const steps = [
    ...(f.approvedParents > 0
      ? []
      : ["ota-onangizni ulang: botga /ota yuboring va havolani ularga joʻnating"]),
    ...(f.paid ? [] : ["obunani toʻlang: ustozga naqd bering yoki ilovada Profil → Obuna va toʻlovlar"]),
  ];
  return `✅ Ustoz sizni qabul qildi.\nBarcha darslar ochilishi uchun:\n${steps.map((x) => `• ${x}`).join("\n")}`;
}

/** O'quvchiga: ustoz kirish rejimini qo'lda o'zgartirdi (T-081). AUTO ga qaytishda xabar yo'q */
export const accessModeText: Partial<Record<StudentAccess, string>> = {
  FREE: "🔓 Ustoz sizga barcha darslar va testlarni ochib berdi.",
  CLOSED: "🔒 Darslar va testlarga kirishingiz yopildi. Savolingiz boʻlsa, ustozga murojaat qiling.",
};

/** Yordamchi tayinlandi yoki olib tashlandi (T-086) */
export const staffAddedText =
  "👋 Ustoz sizni yordamchi qilib tayinladi.\nAdmin panelga kirish uchun botga /admin yuboring.";
export const staffRemovedText =
  "Yordamchilik huquqingiz olib tashlandi. Ilovadan oʻquvchi sifatida foydalanishingiz mumkin.";

const RENEW = "Uzaytirish: ustozga naqd bering yoki ilovada Profil → Obuna va toʻlovlar.";
const PARENT_PAY = "Ustozga naqd berishingiz yoki chekni kabinetdan yuborishingiz mumkin.";

/** Obuna tugashiga oz qoldi (T-090): o'quvchiga va ota-onaga */
export const subscriptionEndingText = (endsAt: Date) =>
  `⏳ Obunangiz <b>${uzDateTime(endsAt)}</b> da tugaydi. Darslar va testlar yopilmasligi uchun uni uzaytiring.\n${RENEW}`;
export const subscriptionEndingParentText = (child: string, endsAt: Date) =>
  `⏳ <b>${esc(child)}</b>ning obunasi <b>${uzDateTime(endsAt)}</b> da tugaydi. Uzaytirilmasa pullik darslar va testlar yopiladi.\n${PARENT_PAY}`;
export const subscriptionEndedText = `🔒 Obunangiz tugadi: pullik darslar va testlar yopildi.\n${RENEW}`;
/** Obuna tugadi (T-230): ota-onaga ham */
export const subscriptionEndedParentText = (child: string) =>
  `🔒 <b>${esc(child)}</b>ning obunasi tugadi: pullik darslar va testlar yopildi.\n${PARENT_PAY}`;
/** Tugaganiga OVERDUE kun bo'ldi, hali to'lanmagan (T-230): o'quvchiga va ota-onaga */
export const subscriptionOverdueText = (days: number) =>
  `⏰ Obunangiz tugaganiga ${days} kun boʻldi, hali toʻlov qilinmagan. Darslar va testlar yopiq.\n${RENEW}`;
export const subscriptionOverdueParentText = (child: string, days: number) =>
  `⏰ <b>${esc(child)}</b>ning obunasi tugaganiga ${days} kun boʻldi, hali toʻlov qilinmagan. Pullik darslar va testlar yopiq.\n${PARENT_PAY}`;

/** Naqd to'lov qayd etildi (BR-B09): o'quvchiga va tasdiqlangan ota-onaga */
export const cashPaymentText = (amount: string, until: string) =>
  `✅ Naqd toʻlovingiz qabul qilindi: ${amount} soʻm. Barcha darslar <b>${until}</b> gacha ochiq.`;
export const cashPaymentParentText = (child: string, amount: string, until: string) =>
  `✅ <b>${esc(child)}</b> uchun ${amount} soʻm naqd toʻlov qabul qilindi. Barcha darslar <b>${until}</b> gacha ochiq.`;

/** O'quvchilarga: yangi dars (T-091, ustoz tugmasi bilan) */
export const lessonNewText = (l: { title: string; course: string; topic: string; isFree: boolean }) =>
  `📚 Yangi dars: <b>${esc(l.title)}</b>\n${esc(l.course)} · ${esc(l.topic)}${l.isFree ? "\nBepul: hamma uchun ochiq." : ""}\nIlovada: Darslar boʻlimi.`;

/** Ertalabki xulosa (T-139): faqat sonlar, shaxsiy ma'lumotsiz. Ish bo'lmasa null (xabar yuborilmaydi) */
export function dailyDigestNote(t: AdminDashboard["todo"]): Note | null {
  const review = t.review.reduce((n, r) => n + r.count, 0);
  const rows: [string, number][] = [
    ["Yangi oʻquvchi", t.newStudents],
    ["Toʻlov cheki", t.pendingPayments],
    ["Ota-ona soʻrovi", t.pendingParents],
    ["Javob kutayotgan suhbat", t.messages],
    ["Tekshirilmagan yechim", review],
    ["Moslanmagan offline natija", t.unmatchedOffline],
  ];
  const todo = rows.filter(([, n]) => n > 0).map(([k, n]): [string, string] => [k, `${n} ta`]);
  // T-145: cron ishlamay qolsa backup.sh xato xabarini ham yubora olmaydi: bu yerda ko'rinadi
  const warnings = t.backupStaleSince
    ? [`Zaxira nusxa ${uzDateTime(new Date(t.backupStaleSince))} dan beri olinmagan: serverni tekshiring.`]
    : [];
  if (!todo.length && !warnings.length) return null;
  return { title: "☀️ Bugungi ishlar", rows: todo, warnings };
}

/** Xodimlarga: qabul qilingan o'quvchi ismini o'zi o'zgartirdi (T-379, BR-S01) */
export const studentRenamedNote = (before: string | null, after: string): Note => ({
  title: "✏️ Oʻquvchi ismini oʻzgartirdi",
  subject: after,
  ...(before ? { rows: [["Oldingi ism", before]] satisfies [string, string][] } : {}),
  hint: "Notoʻgʻri boʻlsa, oʻquvchi kartasida Sozlamalar → Ism-familiya.",
});

/** Ustozga: taklif havolasi orqali yangi yordamchi (T-155) */
export const staffJoinedNote = (name: string): Note => ({
  title: "🧑‍🏫 Yangi yordamchi",
  subject: name,
  hint: "Taklif havolasi orqali qoʻshildi. Huquqlarini Sozlamalar → Yordamchilar boʻlimida oʻzgartirasiz.",
});

/** Xodimlarga: o'quvchi yoki ota-ona yozdi (T-358) */
export const newMessageNote = (p: ThreadPerson, text: string): Note => {
  const first = p.students[0];
  const kids = p.students.map((s) => s.name).join(", ");
  return {
    title: p.role === "PARENT" ? "💬 Ota-onadan xabar" : "💬 Oʻquvchidan xabar",
    subject: p.name,
    rows: [
      ...(p.role === "PARENT" && kids ? [["Farzandi", kids] as [string, string]] : []),
      ...(first?.groupName ? [["Guruh", first.groupName] as [string, string]] : []),
      ["Xabar", text.length > 500 ? `${text.slice(0, 500)}…` : text],
    ],
  };
};

/** O'quvchi yoki ota-onaga: ustoz javobi (T-358, BR-X03) */
export const messageReplyText = (text: string) => `💬 <b>Ustozdan xabar</b>\n\n${esc(text)}`;
