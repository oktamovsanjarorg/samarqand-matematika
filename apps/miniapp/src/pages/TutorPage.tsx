import type { MyRecommendations } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { History, SquarePen, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { useLocation } from "react-router-dom";
import { ChatList } from "../components/tutor/ChatList";
import { starters } from "../components/tutor/prompts";
import { TutorChat } from "../components/tutor/TutorChat";
import { api } from "../lib/api";
import { useTutorChats } from "../lib/tutor";
import { useAuth } from "../store/auth";

function HeadButton(p: { Icon: LucideIcon; label: string; pressed?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={p.pressed}
      onClick={p.onClick}
      className={`tap flex min-h-11 items-center gap-1.5 rounded-xl px-2.5 text-sm font-bold text-brand ${p.pressed ? "bg-brand-soft" : ""}`}
    >
      <p.Icon size={18} aria-hidden /> {p.label}
    </button>
  );
}

/** Erkin savol (PLAN §7, T-345, T-354): suhbat butun sahifada, yozish maydoni doim pastda */
export function TutorPage() {
  const [listOpen, setListOpen] = useState(false);
  const { list, open } = useTutorChats(listOpen);
  const isStudent = useAuth((s) => s.user?.role === "STUDENT");
  const weak = useQuery({
    queryKey: ["recommendations"],
    queryFn: () => api<MyRecommendations>("/me/recommendations"),
    enabled: isStudent,
  });
  // R-09: darsdan kelingan bo'lsa, o'sha dars haqidagi savol birinchi taklif bo'ladi
  const ask = (useLocation().state as { ask?: string } | null)?.ask;
  const go = (id?: string) => open.mutate(id, { onSuccess: () => setListOpen(false) });
  return (
    <div className="flex min-h-full flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h1 className="min-w-0 text-xl font-extrabold">AI yordamchi</h1>
        <div className="flex shrink-0">
          <HeadButton
            Icon={History}
            label="Tarix"
            pressed={listOpen}
            onClick={() => setListOpen((v) => !v)}
          />
          <HeadButton Icon={SquarePen} label="Yangi" onClick={() => go()} />
        </div>
      </div>
      {open.isError && (
        <p className="text-sm text-danger" role="alert">
          {open.error.message}
        </p>
      )}
      {listOpen ? (
        <ChatList q={list} onOpen={go} />
      ) : (
        <TutorChat
          key={open.data?.id}
          input={{ mode: "FREE" }}
          starters={[...(ask ? [ask] : []), ...starters((weak.data?.items ?? []).map((w) => w.topicTitle))]}
        />
      )}
    </div>
  );
}
