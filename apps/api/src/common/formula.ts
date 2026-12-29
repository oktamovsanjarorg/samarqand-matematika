/**
 * Ball formulasi versiyasi (BR-M05). Testga yoziladi: eski test qayta hisoblansa ham o'z formulasida qoladi.
 * 1 — faqat og'irlikli ball (mockda 30 dan kam: xom ball ulushi); 2 — og'irlikli va teng og'irliklining kattasi.
 */
export const LEGACY_FORMULA = 1;
export const SCORING_FORMULA = 2;

/** Shu kundan oldin o'tkazilgan qog'ozdagi test qayta yuklansa ham eski formulada hisoblanadi */
const NEW_FORMULA_FROM = "2026-12-29";
export const offlineFormula = (date: string) => (date < NEW_FORMULA_FROM ? LEGACY_FORMULA : SCORING_FORMULA);
