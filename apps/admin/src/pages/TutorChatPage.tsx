import type { AdminTutorChat, TutorMessageView } from "@samarqand/shared";
import { Avatar, Button } from "@samarqand/ui";
import { MessageCircle, Sparkles } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { MathText } from "../components/MathText";
import { ProtectedImage } from "../components/ProtectedImage";
import { ErrorState, SkeletonList } from "../components/ui";
import { canOpen } from "../components/layout/nav";
import { usePermissions } from "../lib/permissions";
import { useAi } from "../lib/agent";
import { MODE_LABELS, useTutorChat } from "../lib/tutor";
import { BackLink, StudentLink } from "../components/BackNav";

/** Bitta suhbat: savol va xabarlar (faqat o'qish, BR-T04) */
export function TutorChatPage() {
  const { id = "" } = useParams();
  const q = useTutorChat(id);
  return (
    <div className="flex flex-col gap-3 px-4 md:px-0">
      <BackLink to="/ai/chats" label="Suhbatlar" />
      {q.isPending && <SkeletonList />}
      {q.isError && <ErrorState message={q.error.message} onRetry={() => q.refetch()} />}
      {q.data && <Chat c={q.data} />}
    </div>
  );
}

function Bubble({ m }: { m: TutorMessageView }) {
  if (m.role !== "USER")
    return (
      <li className="max-w-[92%] rounded-2xl rounded-bl-md bg-section px-3 py-2">
        <MathText text={m.text} rich />
      </li>
    );
  return (
    <li className="ml-auto flex max-w-[85%] flex-col items-end gap-1">
      {m.photoId && (
        <div className="w-48" data-testid="tutor-photo">
          <ProtectedImage path={`/admin/tutor/photos/${m.photoId}`} alt="Oʻquvchi yuborgan rasm" />
        </div>
      )}
      {m.text && (
        <span className="whitespace-pre-wrap rounded-2xl rounded-br-md bg-chat-out px-3 py-2">{m.text}</span>
      )}
    </li>
  );
}

function Chat({ c }: { c: AdminTutorChat }) {
  const write = canOpen("/messages", usePermissions());
  return (
    <>
      <header className="flex items-center gap-2.5">
        <Avatar id={c.student.userId} name={c.student.name} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-block">
            <StudentLink id={c.student.userId} className="text-link hover:underline">
              {c.student.name}
            </StudentLink>
          </h1>
          <p className="text-sub text-hint">AI bilan suhbat · {MODE_LABELS[c.mode]}</p>
        </div>
        <AskAi name={c.student.name} />
      </header>
      {c.question && (
        <section className="rounded-ctl bg-section px-3 py-2.5">
          <p className="text-cap text-hint">Savol</p>
          <MathText text={c.question} />
        </section>
      )}
      <ul className="flex flex-col gap-2" data-testid="tutor-messages">
        {c.messages.map((m) => (
          <Bubble key={m.id} m={m} />
        ))}
      </ul>
      {write && (
        <Link
          to={`/messages/${c.student.userId}`}
          className="tap flex min-h-btn items-center justify-center gap-2 rounded-ctl bg-section font-semibold text-brand"
        >
          <MessageCircle size={18} aria-hidden="true" /> Oʻquvchiga oʻzim yozaman
        </Link>
      )}
    </>
  );
}

/** T-177: shu o'quvchi haqida savolni agentga tayyorlab beradi; yuborishni ustoz o'zi bosadi */
function AskAi({ name }: { name: string }) {
  const { status, agent } = useAi();
  const navigate = useNavigate();
  // Amal tasdiq kutayotgan bo'lsa, yangi savol yozib bo'lmaydi
  if (!status.data?.enabled || agent.pending || agent.busy) return null;
  return (
    <Button
      variant="secondary"
      size="sm"
      icon={<Sparkles size={16} aria-hidden="true" />}
      onClick={() => {
        agent.setText(`${name} AI yordamchidan nimalarni soʻragan? Qaysi mavzu qiyin?`);
        void navigate("/ai");
      }}
    >
      AI bilan tahlil
    </Button>
  );
}
