/** Admin bosh sahifa (T-061): ustozni kutayotgan ishlar va qisqa holat */
/** T-270: bugun jadval bo'yicha darsi bor guruh va davomat holati */
export interface TodayLesson {
  groupId: string;
  name: string;
  /** "14:00"; jadvalda vaqt yozilmagan bo'lsa null */
  time: string | null;
  members: number;
  /** Bugun belgilangan a'zolar */
  marked: number;
}

export interface AdminDashboard {
  todo: {
    newStudents: number;
    pendingParents: number;
    pendingPayments: number;
    unmatchedOffline: number;
    /** Yopilgan haftalik testlarda ustoz hali ko'rmagan yechim rasmlari */
    review: { testId: string; title: string; count: number }[];
    /** T-358: javob kutayotgan suhbatlar (o'quvchi va ota-onalar) */
    messages: number;
    /** Zaxira 36 soatdan beri olinmagan bo'lsa oxirgi muvaffaqiyatli zaxira vaqti (T-145), aks holda null */
    backupStaleSince: string | null;
  };
  /** T-270: bugungi darslar (vaqt bo'yicha) */
  lessonsToday: TodayLesson[];
  stats: {
    students: number;
    activeToday: number;
    activeWeek: number;
    groups: number;
    /** Bugun davomat belgilangan guruhlar */
    groupsMarkedToday: number;
    /** Muvaffaqiyat o'lchovlari (T-105, 00-vision) */
    /** Oxirgi yopilgan haftalik test: topshirganlar va hozir to'liq kirishli o'quvchilar soni */
    lastWeekly: { testId: string; title: string; submitted: number; eligible: number } | null;
    /** Kamida bitta tasdiqlangan ota-onasi bor o'quvchilar */
    parentsLinked: number;
    /** Oxirgi 30 kunda mavzu testini qayta ishlash: nechtasida natija oshdi (T-133, 00-vision) */
    retries: { count: number; improved: number };
    /** Obunasi EXPIRING_DAYS kun ichida tugaydigan, uzaytirmagan, guruhdagi o'quvchilar (T-127) */
    expiringSoon: number;
  };
}

/** Menyu belgilari uchun: bo'lim → kutayotgan ishlar soni */
export const dashboardBadges = (d: AdminDashboard): Record<string, number> => ({
  // R-08: ko'rib chiqish navbati (yangi o'quvchilar va ota-ona so'rovlari) O'quvchilar tabida
  "/students": d.todo.newStudents + d.todo.pendingParents,
  "/messages": d.todo.messages,
  "/payments": d.todo.pendingPayments,
  "/offline": d.todo.unmatchedOffline,
  "/weekly": d.todo.review.reduce((s, r) => s + r.count, 0),
});

/** Botga taklif havolasi (T-143): bot nomi aniqlanmasa null */
export interface BotInvite {
  link: string | null;
}
