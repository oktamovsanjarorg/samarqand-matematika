import { Suspense } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { PageTitle, SkeletonList } from "../components/ui";
import { useAgentChat, useAgentStatus, type AiContext } from "../lib/agent";
import { usePermissions } from "../lib/permissions";

const TABS = [
  { to: "/ai", label: "Buyruq va savol", end: true },
  // T-199: o'quvchilar suhbatlari yordamchida "AI suhbatlar" huquqi bilan
  { to: "/ai/chats", label: "Oʻquvchilar suhbatlari", end: false, perm: "CHATS" as const },
];

/** AI yordamchi (T-177): ustozning agenti va o'quvchilar suhbatlari bitta bo'limda */
export function AiPage() {
  const status = useAgentStatus();
  const agent = useAgentChat();
  // AI holati noma'lum bo'lsa ham suhbatlarni o'qish ishlaydi (BR-T04)
  const context: AiContext = { status, agent };
  const perms = usePermissions();
  const tabs = TABS.filter((t) => !t.perm || perms.includes(t.perm));
  return (
    <div className="space-y-4">
      <PageTitle title="AI yordamchi" />
      <nav aria-label="AI yordamchi" className="flex gap-1 rounded-xl bg-section p-1">
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              `tap flex min-h-11 flex-1 items-center justify-center rounded-lg px-3 text-center text-sm font-semibold ${
                isActive ? "bg-brand text-white" : "text-hint"
              }`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>
      <Suspense fallback={<SkeletonList rows={3} />}>
        <Outlet context={context} />
      </Suspense>
    </div>
  );
}
