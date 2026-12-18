import { ERROR_CODES, type LessonView } from "@samarqand/shared";
import { Button } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { PlayCircle } from "lucide-react";
import { useParams } from "react-router-dom";
import { LessonFooter } from "../components/lesson/LessonFooter";
import { Locked } from "../components/Locked";
import { MathText } from "../components/MathText";
import { Screen, ScreenHead } from "../components/Screen";
import { ErrorState } from "../components/states";
import { useBackButton } from "../hooks/useBackButton";
import { api, ApiError } from "../lib/api";
import { tg } from "../lib/telegram";

function openVideo(url: string) {
  if (tg?.openLink) tg.openLink(url);
  else window.open(url, "_blank", "noopener");
}

export function LessonPage() {
  const { id = "" } = useParams();
  useBackButton("/practice?tab=topics");
  const lesson = useQuery({
    queryKey: ["lesson", id],
    queryFn: () => api<LessonView>(`/lessons/${id}`),
    retry: false,
  });
  const err = lesson.error;

  if (lesson.isPending)
    return (
      <div className="space-y-3" aria-busy="true">
        <div className="skeleton h-8 w-2/3" />
        <div className="skeleton h-40" />
      </div>
    );
  if (err instanceof ApiError && err.code === ERROR_CODES.LOCKED)
    return <Locked title="Bu dars toʻlovdan keyin ochiladi" />;
  if (err) return <ErrorState message={err.message} onRetry={() => lesson.refetch()} />;
  const l = lesson.data;

  return (
    <Screen>
      <ScreenHead title={l.title} sub={`${l.courseTitle} · ${l.topicTitle}`} />
      {l.videoUrl && (
        <div className="px-4 md:px-0">
          <Button
            variant="secondary"
            wide
            icon={<PlayCircle size={20} aria-hidden />}
            onClick={() => openVideo(l.videoUrl ?? "")}
          >
            Video darsni koʻrish
          </Button>
        </div>
      )}
      <article className="bg-section px-4 py-3.5 text-body leading-relaxed md:rounded-block">
        {l.body.trim() ? <MathText text={l.body} /> : <p className="text-hint">Konspekt hali yozilmagan.</p>}
      </article>
      <LessonFooter l={l} />
    </Screen>
  );
}
