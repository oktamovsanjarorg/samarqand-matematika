import { MessageCircle } from "lucide-react";
import { useParams } from "react-router-dom";
import { Thread } from "../components/messages/Thread";
import { ThreadList } from "../components/messages/ThreadList";

/**
 * O'quvchi va ota-onalar bilan yozishma (T-359, T-380, BR-X01..X03), Telegram kabi (ona tili loyihasidagidek):
 * chapda suhbatlar, o'ngda chat; telefonda ro'yxat → chat. Sahifa butun ekranni egallaydi
 */
export function MessagesPage() {
  const { userId } = useParams();
  return (
    <div className="flex h-[calc(100dvh-var(--top-bar)-3.5rem-env(safe-area-inset-bottom))] min-h-0 lg:h-dvh">
      {/* Telefonda ro'yxat yashirin: suhbatda ham sahifa sarlavhasi bo'lsin */}
      {userId && <h1 className="sr-only">Xabarlar</h1>}
      <aside
        className={`min-h-0 w-full border-line lg:block lg:w-[360px] lg:shrink-0 lg:border-r ${userId ? "hidden" : "block"}`}
      >
        <ThreadList activeId={userId} />
      </aside>
      <div className={`min-h-0 min-w-0 flex-1 ${userId ? "block" : "hidden lg:block"}`}>
        {userId ? (
          <Thread key={userId} userId={userId} />
        ) : (
          <div className="chat-wall grid h-full place-items-center">
            <span className="flex items-center gap-2 rounded-full bg-text/40 px-4 py-1.5 text-sm text-white">
              <MessageCircle size={16} aria-hidden="true" /> Suhbatni tanlang
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
