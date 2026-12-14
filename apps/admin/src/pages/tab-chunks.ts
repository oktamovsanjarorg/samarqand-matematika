/**
 * Pastki panel bo'limlari (O'quvchilar, Davomat, To'lovlar): lazy sahifa ham, oldindan yuklash ham shu funksiyalardan.
 * Brauzer modulni bir marta yuklaydi, shuning uchun oldindan yuklangan bo'lim bosilganda tarmoq kutilmaydi.
 */
export const loadStudents = () => import("./StudentsPage");
export const loadAttendance = () => import("./AttendancePage");
export const loadPayments = () => import("./PaymentsPage");

/** Panel ochilib, brauzer bo'shaganda: yuklanmasa ham zarari yo'q, bosilganda qayta so'raladi */
export function prefetchTabs(): () => void {
  const run = () => {
    for (const load of [loadStudents, loadAttendance, loadPayments]) void load().catch(() => undefined);
  };
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(run, { timeout: 3000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(run, 1500);
  return () => window.clearTimeout(id);
}
