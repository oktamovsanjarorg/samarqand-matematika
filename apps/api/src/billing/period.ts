const DAY = 24 * 60 * 60 * 1000;

/**
 * Yangi obuna davri (BR-B03): faol obuna bo'lsa uning oxiridan davom etadi, kun yo'qolmaydi.
 * Tugagan bo'lsa hozirdan boshlanadi.
 */
export function nextPeriod(now: Date, activeEnd: Date | null, durationDays: number) {
  const startsAt = activeEnd && activeEnd > now ? activeEnd : now;
  return { startsAt, endsAt: new Date(startsAt.getTime() + durationDays * DAY) };
}

/**
 * Bekor qilingan obunadan keyingilar qancha oldinga suriladi (BR-B08): uning hali ishlatilmagan qismi.
 * Kelajakdagi obuna bo'lsa butun davri, ishlayotgan bo'lsa qolgan qismi, tugagan bo'lsa 0.
 */
export function revokeShiftMs(now: Date, startsAt: Date, endsAt: Date): number {
  return Math.max(0, endsAt.getTime() - Math.max(startsAt.getTime(), now.getTime()));
}
