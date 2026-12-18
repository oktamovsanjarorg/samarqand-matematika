import { Segment } from "@samarqand/ui";
import { Suspense } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { Bleed, PageHead } from "../components/today/LinkRow";
import { SkeletonList } from "../components/ui";
import { useAgentChat, useAgentStatus, type AiContext } from "../lib/agent";
import { usePermissions } from "../lib/permissions";

const TABS = [
  { value: "/ai", label: "Buyruq" },
  // T-199: o'quvchilar suhbatlari yordamchida "AI suhbatlar" huquqi bilan
  { value: "/ai/chats", label: "Oʻquvchilar suhbati", perm: "CHATS" as const },
];

/** AI yordamchi (T-177): ustozning agenti va o'quvchilar suhbatlari bitta bo'limda */
export function AiPage() {
  const status = useAgentStatus();
  const agent = useAgentChat();
  // AI holati noma'lum bo'lsa ham suhbatlarni o'qish ishlaydi (BR-T04)
  const context: AiContext = { status, agent };
  const perms = usePermissions();
  const tabs = TABS.filter((t) => !t.perm || perms.includes(t.perm));
  const { pathname } = useLocation();
  const navigate = useNavigate();
  // Bitta suhbat sahifasi (panel-22): sarlavha va tablarsiz, o'z boshi bilan
  const reading = pathname.startsWith("/ai/chats/");
  return (
    <Bleed>
      {!reading && (
        <>
          <PageHead title="AI yordamchi" />
          <Segment
            label="AI yordamchi"
            options={tabs}
            value={pathname.startsWith("/ai/chats") ? "/ai/chats" : "/ai"}
            onChange={(to) => void navigate(to)}
            className="mx-4 md:mx-0"
          />
        </>
      )}
      <Suspense fallback={<SkeletonList rows={3} />}>
        <Outlet context={context} />
      </Suspense>
    </Bleed>
  );
}
