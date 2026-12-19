import { STAFF_ROLES, type MyProfile } from "@samarqand/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "./components/AppLayout";
import { EarlyData } from "./components/EarlyData";
import { Splash } from "./components/Splash";
import { ErrorState } from "./components/states";
import { api, loginFull } from "./lib/api";
import { adminLoginUrl } from "./lib/staff";
import { getInitData } from "./lib/telegram";
import { viewToken } from "./lib/view";
import { HomePage } from "./pages/HomePage";

/** T-131: sahifalar alohida chunk'larda: birinchi ochilishda faqat Asosiy yuklanadi, KaTeX esa kerak bo'lganda */
const OnboardingPage = lazy(() =>
  import("./pages/OnboardingPage").then((m) => ({ default: m.OnboardingPage })),
);
const AttemptResultPage = lazy(() =>
  import("./pages/AttemptResultPage").then((m) => ({ default: m.AttemptResultPage })),
);
const BillingPage = lazy(() => import("./pages/BillingPage").then((m) => ({ default: m.BillingPage })));
const LessonPage = lazy(() => import("./pages/LessonPage").then((m) => ({ default: m.LessonPage })));
const PracticePage = lazy(() => import("./pages/PracticePage").then((m) => ({ default: m.PracticePage })));
const TopicTestPage = lazy(() => import("./pages/TopicTestPage").then((m) => ({ default: m.TopicTestPage })));
const NotMemberPage = lazy(() => import("./pages/NotMemberPage").then((m) => ({ default: m.NotMemberPage })));
const MessagesPage = lazy(() => import("./pages/MessagesPage").then((m) => ({ default: m.MessagesPage })));
const MistakesPage = lazy(() => import("./pages/MistakesPage").then((m) => ({ default: m.MistakesPage })));
const ProfilePage = lazy(() => import("./pages/ProfilePage").then((m) => ({ default: m.ProfilePage })));
const ResultsPage = lazy(() => import("./pages/ResultsPage").then((m) => ({ default: m.ResultsPage })));
const TutorPage = lazy(() => import("./pages/TutorPage").then((m) => ({ default: m.TutorPage })));
const MockListPage = lazy(() => import("./pages/MockListPage").then((m) => ({ default: m.MockListPage })));
const QuickListPage = lazy(() => import("./pages/QuickListPage").then((m) => ({ default: m.QuickListPage })));
const QuickTestPage = lazy(() => import("./pages/QuickTestPage").then((m) => ({ default: m.QuickTestPage })));
const MockTestPage = lazy(() => import("./pages/MockTestPage").then((m) => ({ default: m.MockTestPage })));
const WeeklyListPage = lazy(() =>
  import("./pages/WeeklyListPage").then((m) => ({ default: m.WeeklyListPage })),
);
const WeeklyTestPage = lazy(() =>
  import("./pages/WeeklyTestPage").then((m) => ({ default: m.WeeklyTestPage })),
);

const OfflineResultPage = lazy(() =>
  import("./pages/OfflineResultPage").then((m) => ({ default: m.OfflineResultPage })),
);
// R-01: dizayn tizimi ko'rgazmasi. Alohida chunk, kirishsiz ochiladi (ma'lumot so'ramaydi), staging'da ko'rish uchun
const KitPage = lazy(() => import("./pages/KitPage").then((m) => ({ default: m.KitPage })));

const LandingPage = lazy(() => import("./pages/LandingPage").then((m) => ({ default: m.LandingPage })));

/** T-166: Telegram'dan tashqarida (oddiy brauzer) landing, ichida ilova; T-351: xodim brauzerda ham ko'ra oladi */
export function App() {
  if (window.location.pathname === "/_kit")
    return (
      <Suspense fallback={<Splash />}>
        <KitPage />
      </Suspense>
    );
  if (!getInitData() && !viewToken())
    return (
      <Suspense fallback={<Splash />}>
        <LandingPage />
      </Suspense>
    );
  return <TelegramApp />;
}

/** Kirish. T-189: profil kirish javobida keladi, alohida /me/profile so'rovi kutilmaydi */
function useSession() {
  const qc = useQueryClient();
  return useQuery({
    queryKey: ["session"],
    queryFn: async () => {
      const auth = await loginFull();
      if (auth.profile) qc.setQueryData(["profile"], auth.profile);
      return auth.user;
    },
    staleTime: Infinity,
    retry: false,
  });
}

/** Ilova sahifalari (onboarding'dan keyin) */
function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="practice" element={<PracticePage />} />
        {/* R-03: eski "Darslar" manzili */}
        <Route path="lessons" element={<Navigate to="/practice?tab=topics" replace />} />
        <Route path="lessons/:id" element={<LessonPage />} />
        <Route path="topics/:id/test" element={<TopicTestPage />} />
        <Route path="attempts/:id" element={<AttemptResultPage />} />
        <Route path="billing" element={<BillingPage />} />
        <Route path="children/:studentId/billing" element={<BillingPage />} />
        <Route path="weekly" element={<WeeklyListPage />} />
        <Route path="weekly/:id" element={<WeeklyTestPage />} />
        <Route path="mocks" element={<MockListPage />} />
        <Route path="mocks/:id" element={<MockTestPage />} />
        <Route path="quick" element={<QuickListPage />} />
        <Route path="quick/:id" element={<QuickTestPage />} />
        <Route path="offline/:id" element={<OfflineResultPage />} />
        <Route path="tutor" element={<TutorPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="results" element={<ResultsPage />} />
        <Route path="messages" element={<MessagesPage />} />
        <Route path="mistakes" element={<MistakesPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function TelegramApp() {
  const session = useSession();
  // T-158, T-168: xodim Mini App'ni ochsa har doim admin panelga o'tadi
  const toAdmin = !!session.data && STAFF_ROLES.includes(session.data.role);
  useEffect(() => {
    if (toAdmin) window.location.replace(adminLoginUrl(getInitData()));
  }, [toAdmin]);
  const profile = useQuery({
    queryKey: ["profile"],
    queryFn: () => api<MyProfile>("/me/profile"),
    enabled: session.isSuccess && !toAdmin,
  });

  const failed = session.error ?? profile.error;
  if (failed)
    return (
      <ErrorState
        message={failed.message}
        onRetry={() => void session.refetch().then(() => profile.refetch())}
      />
    );
  if (toAdmin) return <Splash />;
  if (!profile.data)
    return (
      <>
        <Splash />
        <EarlyData />
      </>
    );
  // BR-S04: ism yoki telefon yo'q o'quvchi avval onboarding'dan o'tadi
  // Onboarding alohida yuklanadi (T-172): zod faqat shu yerda kerak, asosiy fayl yengil
  if (profile.data.needsOnboarding)
    return (
      <Suspense fallback={<Splash />}>
        <OnboardingPage profile={profile.data} />
      </Suspense>
    );

  // t1218: guruhsiz o'quvchi uchun yagona ekran (server qolganini yopgan: NOT_MEMBER)
  if (!profile.data.member)
    return (
      <Suspense fallback={<Splash />}>
        <NotMemberPage />
      </Suspense>
    );

  return <AppRoutes />;
}
