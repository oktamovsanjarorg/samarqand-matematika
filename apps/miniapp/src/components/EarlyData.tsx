import { useOfflineResults, useSchool, useStats } from "../lib/me";
import { useMockList } from "../lib/mock";
import { useChildren } from "../lib/parent";
import { useQuickList } from "../lib/quick";
import { useWeeklyList } from "../lib/weekly";
import { useAuth } from "../store/auth";

/** "Bugun" so'rovlari: sahifa ochilganda ular allaqachon yo'lda yoki tayyor bo'ladi */
function StudentData() {
  useSchool();
  useStats();
  useOfflineResults();
  useQuickList();
  useWeeklyList();
  useMockList();
  return null;
}

function ParentData() {
  useChildren();
  return null;
}

/**
 * t1218: keshda ma'lumot yo'q (birinchi ochilish yoki ma'lumot shakli o'zgargan deploy), lekin rol ma'lum bo'lsa
 * bosh sahifa so'rovlari yuklanish ekrani paytida, kirish javobini kutmay boshlanadi (initData bilan, lib/api.ts).
 * Aks holda ular kirish tugab, sahifa chizilgandan keyingina ketib, sekin internetda bir aylanish yo'qotardi.
 */
export function EarlyData() {
  const role = useAuth((s) => s.user?.role);
  if (role === "STUDENT") return <StudentData />;
  if (role === "PARENT") return <ParentData />;
  return null;
}
