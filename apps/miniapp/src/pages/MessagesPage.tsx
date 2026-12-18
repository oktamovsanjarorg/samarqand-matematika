import { Skeleton } from "@samarqand/ui";
import { useRef, useState } from "react";
import { Composer } from "../components/messages/Composer";
import { Thread } from "../components/messages/Thread";
import { Topics } from "../components/messages/Topics";
import { COMPOSER_BAR, PageScreen } from "../components/PageScreen";
import { ErrorState } from "../components/states";
import { useBackButton } from "../hooks/useBackButton";
import { useMessages } from "../lib/messages";
import { useAuth } from "../store/auth";

type List = ReturnType<typeof useMessages>["list"];

/** O'quvchi Profildan keladi; ota-onada bu pastki tab, "orqaga" kerak emas */
function BackToProfile() {
  useBackButton("/profile");
  return null;
}

/** Suhbat yoki yuklanish holati; bo'sh bo'lsa tayyor mavzular */
function Content(p: { list: List; onTopic: (text: string) => void }) {
  const user = useAuth((s) => s.user);
  const { data, isPending, isError, error, refetch } = p.list;
  if (isPending) return <Skeleton className="mx-4 h-24" />;
  if (isError && !data) return <ErrorState message={error.message} onRetry={() => void refetch()} />;
  if (data?.length) return <Thread list={data} />;
  if (user?.staffView) return null;
  return <Topics parent={user?.role === "PARENT"} onPick={p.onTopic} />;
}

/** Ustozga yozish (T-360, BR-X01): botdagi yozishma bilan bitta suhbat */
export function MessagesPage() {
  const { list, send } = useMessages();
  const user = useAuth((s) => s.user);
  const [text, setText] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const pick = (t: string) => {
    setText(t);
    input.current?.focus();
  };
  return (
    <PageScreen title="Ustoz" sub="Javob shu yerga va botga keladi" flushEnd>
      {user?.role !== "PARENT" && <BackToProfile />}
      <Content list={list} onTopic={pick} />
      {user?.staffView ? (
        <p className={`${COMPOSER_BAR} mt-auto text-sub text-hint`}>Koʻrish rejimida xabar yuborilmaydi.</p>
      ) : (
        <Composer send={send} text={text} setText={setText} input={input} />
      )}
    </PageScreen>
  );
}
