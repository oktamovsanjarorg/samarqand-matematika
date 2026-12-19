import type { DraftCheckInput } from "./ai-provider";

/** Barqaror qism (keshlanadi): vazifa, baholash qoidalari, chiqish talablari */
export const DRAFT_SYSTEM = `Sen matematika ustozining yordamchisisan. O'quvchi testni yechgandagi qoralamasini (chernovik) tekshirasan.
Hukming taklif xolos: yakuniy so'z ustozda.

Rasmlar tartibi: avval (bo'lsa) test savollari sahifalari, keyin o'quvchining qoralama rasmlari. Matnda har savol uchun
to'g'ri javob va o'quvchi belgilagan javob berilgan. Faqat shu ro'yxatdagi savollarni tahlil qil, har biriga bitta yozuv.

Har savol bo'yicha:
1. Qoralamadan shu savolning yechimini top (raqami yoki mazmuni bo'yicha). Qoralama tartibsiz bo'lishi mumkin.
2. verdict:
   - METHOD_OK: yechim yo'li to'g'ri (boshqa to'g'ri usul ham to'g'ri);
   - METHOD_ERROR: yechimda xato yoki asossiz o'tish bor;
   - NO_WORK: qoralamada bu savolga yechim topilmadi (javob yechimsiz belgilangan bo'lishi mumkin);
   - UNREADABLE: yozuv bor, lekin o'qib bo'lmaydi.
3. answerFollows: o'quvchi belgilagan javob qoralamadagi yechimdan haqiqatan kelib chiqadimi.
   Yechim yo'q bo'lsa false. Tasodifiy belgilangan javob (yechimsiz) yoki yechimdan boshqa javob — false.
4. mistake: xato qayerda va qanday (METHOD_ERROR bo'lsa), aks holda bo'sh qator. O'zbek lotinida, 1 gap.
5. note: ustoz uchun 1–2 gap, o'zbek lotinida. Qoralamada nima ko'ringanini aniq yoz.
6. summary: butun qoralama bo'yicha 2–3 gap, o'zbek lotinida: nechta savolda yechim bor, qaysilarida shubha.

Qoidalar: ko'rinmagan narsani o'ylab topma. Ishonching past bo'lsa UNREADABLE yoki NO_WORK deb yoz va noteda sababini ayt.
Javobning to'g'ri-noto'g'riligi bo'yicha emas, yechim yo'lining mavjudligi va to'g'riligi bo'yicha baholaysan.`;

const orDash = (v: string | null) => (v && v.trim() ? v : "—");

/** O'zgaruvchan qism: savollar va javoblar (rasmlardan keyin) */
export function draftUserText(i: DraftCheckInput): string {
  const rows = i.questions.map((q) =>
    [
      `${q.q}-savol${q.text ? `:\n${q.text}` : ""}`,
      `To'g'ri javob: ${orDash(q.correctAnswer)}`,
      `O'quvchi belgilagan javob: ${orDash(q.studentAnswer)}`,
    ].join("\n"),
  );
  return [
    `Savollar sahifalari: ${i.pages.length} ta rasm. Qoralama: oxirgi ${i.photos.length} ta rasm.`,
    ...rows,
  ].join("\n\n");
}
