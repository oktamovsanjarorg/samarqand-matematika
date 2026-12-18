import { ERROR_CODES, type WeeklyAttemptView, type WeeklyOpen, type WeeklyWaiting } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { Clock } from "lucide-react";
import { useParams } from "react-router-dom";
import { Locked } from "../components/Locked";
import { ErrorState, TestSkeleton } from "../components/states";
import { Runner } from "../components/test/Runner";
import { WaitingScreen } from "../components/test/WaitingScreen";
import { SolutionPhotos } from "../components/weekly/SolutionPhotos";
import { WeeklyResultView } from "../components/weekly/WeeklyResultView";
import { useBackButton } from "../hooks/useBackButton";
import { ApiError, post } from "../lib/api";
import { usePhotos } from "../lib/photos";
import { formatStamp, timeLeft } from "../lib/time";
import { useWeeklySubmit, weeklyKey } from "../lib/weekly";

/** BR-W08: topshirilgan, oyna ochiq: na ball, na to'g'ri javob */
function Waiting({ v }: { v: WeeklyWaiting }) {
  return (
    <WaitingScreen
      label={`Test topshirildi, ${formatStamp(v.submittedAt)}`}
      closesAt={v.closesAt}
      back={{ to: "/weekly", text: "Haftalik testlar" }}
    />
  );
}

function Deadline({ closesAt }: { closesAt: string }) {
  return (
    <p className="flex items-center gap-2 px-4 text-sub text-hint" data-testid="deadline">
      <Clock size={16} className="shrink-0 text-brand" />
      Yopilishiga {timeLeft(closesAt, new Date())} qoldi · bir marta topshiriladi
    </p>
  );
}

/** Yechish: har savol ostida yechim rasmi; rasmsiz savollar topshirishda eslatiladi (BR-W04) */
function WeeklyRunner({ v, testId }: { v: WeeklyOpen; testId: string }) {
  const submit = useWeeklySubmit(testId);
  const photos = usePhotos(v);
  return (
    <Runner
      attempt={v}
      base="/weekly-attempts"
      trackAway
      kicker="Haftalik test"
      title={v.title}
      note={<Deadline closesAt={v.closesAt} />}
      extra={(qid) => <SolutionPhotos qid={qid} photos={photos} />}
      warning={
        photos.missing ? `Yechim rasmi yoʻq savollar: ${photos.missing} ta. Ular 0 ball boʻladi.` : undefined
      }
      onSubmit={submit(v.id)}
    />
  );
}

export function WeeklyTestPage() {
  const { id = "" } = useParams();
  useBackButton("/practice");
  const q = useQuery({
    queryKey: weeklyKey(id),
    queryFn: () => post<WeeklyAttemptView>(`/weekly/${id}/attempts`),
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });
  const err = q.error;
  if (err instanceof ApiError && err.code === ERROR_CODES.LOCKED)
    return <Locked title="Haftalik test toʻlovdan keyin ochiladi" />;
  if (err) return <ErrorState message={err.message} onRetry={() => q.refetch()} />;
  if (!q.data) return <TestSkeleton />;
  const v = q.data;
  if (v.status === "WAITING") return <Waiting v={v} />;
  if (v.status === "RESULT") return <WeeklyResultView r={v} />;
  return <WeeklyRunner v={v} testId={id} />;
}
