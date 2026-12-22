import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, useCallback, useEffect, useState, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes, useParams } from "react-router-dom";
import { AdminLayout } from "./components/AdminLayout";
import { setUnauthorizedHandler } from "./lib/api";
import { SESSION_KEY, clearSession, loadSession } from "./lib/session";
import { LoginPage } from "./pages/LoginPage";
import { DashboardPage } from "./pages/DashboardPage";
import { loadAttendance, loadPayments, loadStudents } from "./pages/tab-chunks";
import { SignInHint } from "./pages/SignInHint";

/** T-132: kirish va bosh sahifadan boshqa sahifalar alohida chunk'larda yuklanadi */
const AiPage = lazy(() => import("./pages/AiPage").then((m) => ({ default: m.AiPage })));
const AgentPage = lazy(() => import("./pages/AgentPage").then((m) => ({ default: m.AgentPage })));
const MorePage = lazy(() => import("./pages/MorePage").then((m) => ({ default: m.MorePage })));
const StatsPage = lazy(() => import("./pages/StatsPage").then((m) => ({ default: m.StatsPage })));
const TrashPage = lazy(() => import("./pages/TrashPage").then((m) => ({ default: m.TrashPage })));
const ContentPage = lazy(() => import("./pages/ContentPage").then((m) => ({ default: m.ContentPage })));
const LessonEditorPage = lazy(() =>
  import("./pages/LessonEditorPage").then((m) => ({ default: m.LessonEditorPage })),
);
const ReviewQueuePage = lazy(() =>
  import("./pages/ReviewQueuePage").then((m) => ({ default: m.ReviewQueuePage })),
);
const ParentsPage = lazy(() => import("./pages/ParentsPage").then((m) => ({ default: m.ParentsPage })));
const PaymentsPage = lazy(() => loadPayments().then((m) => ({ default: m.PaymentsPage })));
const DebtReviewPage = lazy(() =>
  import("./pages/DebtReviewPage").then((m) => ({ default: m.DebtReviewPage })),
);
const MessagesPage = lazy(() => import("./pages/MessagesPage").then((m) => ({ default: m.MessagesPage })));
const SettingsPage = lazy(() => import("./pages/SettingsPage").then((m) => ({ default: m.SettingsPage })));
const BroadcastPage = lazy(() => import("./pages/BroadcastPage").then((m) => ({ default: m.BroadcastPage })));
const AttendancePage = lazy(() => loadAttendance().then((m) => ({ default: m.AttendancePage })));
const GroupPage = lazy(() => import("./pages/GroupPage").then((m) => ({ default: m.GroupPage })));
const GroupsPage = lazy(() => import("./pages/GroupsPage").then((m) => ({ default: m.GroupsPage })));
const MockEditPage = lazy(() => import("./pages/MockEditPage").then((m) => ({ default: m.MockEditPage })));
const OfflinePrintPage = lazy(() =>
  import("./pages/OfflinePrintPage").then((m) => ({ default: m.OfflinePrintPage })),
);
/** T-286: chop etish sahifasi menyusiz, AdminLayout tashqarisida: o'z Suspense'i bilan */
const printPage = (
  <Suspense fallback={null}>
    <OfflinePrintPage />
  </Suspense>
);
const OfflineTestPage = lazy(() =>
  import("./pages/OfflineTestPage").then((m) => ({ default: m.OfflineTestPage })),
);
const TestsPage = lazy(() => import("./pages/TestsPage").then((m) => ({ default: m.TestsPage })));
const NewTestPage = lazy(() => import("./pages/NewTestPage").then((m) => ({ default: m.NewTestPage })));
const PaperTestPage = lazy(() => import("./pages/PaperTestPage").then((m) => ({ default: m.PaperTestPage })));
const BankTypePage = lazy(() => import("./pages/BankTypePage").then((m) => ({ default: m.BankTypePage })));
const QuickNewPage = lazy(() => import("./pages/QuickNewPage").then((m) => ({ default: m.QuickNewPage })));
const QuickTestPage = lazy(() => import("./pages/QuickTestPage").then((m) => ({ default: m.QuickTestPage })));
const WeeklyEditPage = lazy(() =>
  import("./pages/WeeklyEditPage").then((m) => ({ default: m.WeeklyEditPage })),
);
const WeeklyReviewPage = lazy(() =>
  import("./pages/WeeklyReviewPage").then((m) => ({ default: m.WeeklyReviewPage })),
);
const TutorChatPage = lazy(() => import("./pages/TutorChatPage").then((m) => ({ default: m.TutorChatPage })));
const TutorChatsPage = lazy(() =>
  import("./pages/TutorChatsPage").then((m) => ({ default: m.TutorChatsPage })),
);
const QuestionEditPage = lazy(() =>
  import("./pages/QuestionEditPage").then((m) => ({ default: m.QuestionEditPage })),
);
const QuestionsPage = lazy(() => import("./pages/QuestionsPage").then((m) => ({ default: m.QuestionsPage })));
const StaffPage = lazy(() => import("./pages/StaffPage").then((m) => ({ default: m.StaffPage })));
const StudentPage = lazy(() => import("./pages/StudentPage").then((m) => ({ default: m.StudentPage })));
const StudentsPage = lazy(() => loadStudents().then((m) => ({ default: m.StudentsPage })));

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

/** T-153: boshqa tabda qayta kirilsa (bot havolasi), shu tab ham o'sha sahifaga qaytadi, qoralama tiklanadi */
function useSessionSync(refresh: () => void) {
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === SESSION_KEY) refresh();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [refresh]);
}

function OldChatLink() {
  const { id = "" } = useParams();
  return <Navigate to={`/ai/chats/${id}`} replace />;
}

/** T-177: AI bo'limi; eski /agent va /tutor manzillari ham shu yerga o'tadi */
const aiRoutes = (
  <>
    <Route path="ai" element={<AiPage />}>
      <Route index element={<AgentPage />} />
      <Route path="chats" element={<TutorChatsPage />} />
      <Route path="chats/:id" element={<TutorChatPage />} />
    </Route>
    <Route path="agent" element={<Navigate to="/ai" replace />} />
    <Route path="tutor" element={<Navigate to="/ai/chats" replace />} />
    <Route path="tutor/:id" element={<OldChatLink />} />
  </>
);

/** R-08: ro'yxat, ko'rib chiqish navbati va o'quvchi kartasi */
const studentRoutes = (
  <>
    <Route path="students" element={<StudentsPage />} />
    <Route path="students/review" element={<ReviewQueuePage />} />
    <Route path="students/:id" element={<StudentPage />} />
  </>
);

/** R-10: bitta "Testlar" bo'limi; eski ro'yxat manzillari shu yerga o'tadi */
const testRoutes = (
  <>
    <Route path="tests" element={<TestsPage />} />
    <Route path="tests/new" element={<NewTestPage />} />
    <Route path="tests/new/paper" element={<PaperTestPage />} />
    <Route path="tests/new/file" element={<QuickNewPage />} />
    <Route path="tests/new/bank" element={<BankTypePage />} />
    <Route path="tests/new/bank/simple" element={<QuickNewPage bank />} />
    <Route path="tests/:id" element={<QuickTestPage />} />
    <Route path="offline" element={<Navigate to="/tests" replace />} />
    <Route path="weekly" element={<Navigate to="/tests" replace />} />
    <Route path="mocks" element={<Navigate to="/tests" replace />} />
  </>
);

/** R-06: telefondagi "Yana" tabi va statistika */
const moreRoutes = (
  <>
    <Route path="more" element={<MorePage />} />
    <Route path="stats" element={<StatsPage />} />
  </>
);

export function App() {
  const [session, setSession] = useState(loadSession);
  const refresh = useCallback(() => setSession(loadSession()), []);
  const logout = useCallback(() => {
    clearSession();
    queryClient.clear();
    setSession(null);
  }, []);
  useEffect(() => setUnauthorizedHandler(logout), [logout]);
  useSessionSync(refresh);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter basename="/admin">
        <Routes>
          <Route path="/login" element={<LoginPage onLogin={refresh} />} />
          {session && <Route path="/offline/:id/print" element={printPage} />}
          {session ? (
            <Route element={<AdminLayout session={session} onLogout={logout} />}>
              <Route index element={<DashboardPage />} />
              <Route path="content" element={<ContentPage />} />
              <Route path="content/lessons/:id" element={<LessonEditorPage />} />
              <Route path="content/topics/:topicId/questions" element={<QuestionsPage />} />
              <Route path="content/topics/:topicId/questions/new" element={<QuestionEditPage />} />
              <Route path="content/questions/:id" element={<QuestionEditPage />} />
              {studentRoutes}
              <Route path="parents" element={<ParentsPage />} />
              <Route path="payments" element={<PaymentsPage />} />
              <Route path="payments/review" element={<DebtReviewPage />} />
              {/* T-359: bitta marshrut: suhbat almashganda ro'yxat qayta ochilmaydi */}
              <Route path="messages/:userId?" element={<MessagesPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="settings/staff/:id" element={<StaffPage />} />
              <Route path="trash" element={<TrashPage />} />
              <Route path="broadcast" element={<BroadcastPage />} />
              <Route path="weekly/new" element={<WeeklyEditPage />} />
              <Route path="weekly/:id" element={<WeeklyEditPage />} />
              <Route path="weekly/:id/review" element={<WeeklyReviewPage />} />
              <Route path="attendance" element={<AttendancePage />} />
              <Route path="groups" element={<GroupsPage />} />
              <Route path="groups/:id" element={<GroupPage />} />
              <Route path="offline/:id" element={<OfflineTestPage />} />
              <Route path="mocks/new" element={<MockEditPage />} />
              <Route path="mocks/:id" element={<MockEditPage />} />
              {testRoutes}
              {aiRoutes}
              {moreRoutes}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          ) : (
            <Route path="*" element={<SignInHint />} />
          )}
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
