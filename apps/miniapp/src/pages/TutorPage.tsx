import type { MyRecommendations } from "@samarqand/shared";
import { IconButton } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { History, SquarePen } from "lucide-react";
import { useState } from "react";
import { useLocation } from "react-router-dom";
import { PageScreen } from "../components/PageScreen";
import { ChatList } from "../components/tutor/ChatList";
import { lessonStarter, starters } from "../components/tutor/prompts";
import { TutorChat } from "../components/tutor/TutorChat";
import { useBackHandler } from "../hooks/useBackButton";
import { api } from "../lib/api";
import { useTutor, useTutorChats } from "../lib/tutor";
import { useAuth } from "../store/auth";

/** Telegram "orqaga" tugmasi suhbatlar ro'yxatini yopadi */
function CloseOnBack({ onBack }: { onBack: () => void }) {
  useBackHandler(onBack);
  return null;
}

function useWeakTopics() {
  const isStudent = useAuth((s) => s.user?.role === "STUDENT");
  const q = useQuery({
    queryKey: ["recommendations"],
    queryFn: () => api<MyRecommendations>("/me/recommendations"),
    enabled: isStudent,
  });
  return (q.data?.items ?? []).map((w) => w.topicTitle);
}

/** Erkin savol (PLAN §7, T-345, T-354): suhbat butun sahifada, yozish maydoni doim pastda */
export function TutorPage() {
  const [listOpen, setListOpen] = useState(false);
  const { list, open } = useTutorChats(listOpen);
  const remaining = useTutor({ mode: "FREE" }).chat.data?.remaining;
  const weak = useWeakTopics();
  // R-09: darsdan kelingan bo'lsa, o'sha dars haqidagi savol birinchi taklif bo'ladi
  const ask = (useLocation().state as { ask?: string } | null)?.ask;
  const ideas = [...(ask ? [lessonStarter(ask)] : []), ...starters(weak)];
  const go = (id?: string) => open.mutate(id, { onSuccess: () => setListOpen(false) });
  const left = remaining === undefined ? undefined : `Bugun yana ${remaining} ta savol`;
  return (
    <PageScreen
      title={listOpen ? "Suhbatlar" : "AI yordamchi"}
      sub={listOpen ? "Ustoz ham koʻra oladi" : left}
      flushEnd={!listOpen}
      action={
        <div className="flex shrink-0">
          <IconButton
            label={listOpen ? "Suhbatga qaytish" : "Tarix"}
            icon={<History size={22} aria-hidden />}
            onClick={() => setListOpen((v) => !v)}
          />
          <IconButton label="Yangi" icon={<SquarePen size={22} aria-hidden />} onClick={() => go()} />
        </div>
      }
    >
      {open.isError && (
        <p className="px-4 text-sub text-danger" role="alert">
          {open.error.message}
        </p>
      )}
      {listOpen ? (
        <>
          <CloseOnBack onBack={() => setListOpen(false)} />
          <ChatList q={list} onOpen={go} />
        </>
      ) : (
        <TutorChat key={open.data?.id} input={{ mode: "FREE" }} starters={ideas} />
      )}
    </PageScreen>
  );
}
