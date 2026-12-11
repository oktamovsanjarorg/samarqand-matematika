import { useParams } from "react-router-dom";
import { Thread } from "../components/messages/Thread";
import { ThreadList } from "../components/messages/ThreadList";
import { PageTitle } from "../components/ui";

/**
 * O'quvchi va ota-onalar bilan yozishma (T-359, BR-X01..X03). Kompyuterda ro'yxat chapda, suhbat o'ngda;
 * telefonda avval ro'yxat, suhbat alohida ochiladi.
 */
export function MessagesPage() {
  const { userId } = useParams();
  return (
    <div className="flex flex-col gap-4 lg:h-[calc(100dvh-4rem)]">
      <div className={userId ? "hidden lg:block" : ""}>
        <PageTitle title="Xabarlar" />
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div className={`min-h-0 ${userId ? "hidden lg:block" : ""}`}>
          <ThreadList activeId={userId} />
        </div>
        {userId ? (
          <Thread key={userId} userId={userId} />
        ) : (
          <p className="hidden items-center justify-center text-hint lg:flex">Suhbatni tanlang</p>
        )}
      </div>
    </div>
  );
}
