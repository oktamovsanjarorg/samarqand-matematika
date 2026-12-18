import { Block, Count, List } from "@samarqand/ui";
import { GraduationCap, LogOut, UsersRound } from "lucide-react";
import type { ReactNode } from "react";
import { useOutletContext } from "react-router-dom";
import { moreGroups, navGroups } from "../components/layout/nav";
import { useNavBadges } from "../components/layout/SideNav";
import { Bleed, LinkRow, PageHead } from "../components/today/LinkRow";
import { usePermissions } from "../lib/permissions";
import { loadSession } from "../lib/session";
import { useStaffView } from "../lib/staff-view";

export interface LayoutContext {
  onLogout: () => void;
}

/** Tugma-qator: ko'rinish almashtirish va chiqish (havola emas, amal) */
function ActionRow(p: {
  icon: ReactNode;
  title: string;
  onClick: () => void;
  danger?: boolean;
  busy?: boolean;
}) {
  return (
    <li className="relative before:absolute before:left-[60px] before:right-0 before:top-0 before:h-px before:bg-line before:content-[''] first:before:hidden">
      <button
        type="button"
        onClick={p.onClick}
        disabled={p.busy}
        className={`tap flex min-h-row w-full items-center gap-3 px-4 py-2.5 text-left font-[550] disabled:opacity-50 ${p.danger ? "text-danger" : ""}`}
      >
        <span className={`grid h-8 w-8 shrink-0 place-items-center ${p.danger ? "" : "text-brand"}`}>
          {p.icon}
        </span>
        {p.title}
      </button>
    </li>
  );
}

/** T-351, T-378: ilovani o'quvchi yoki ota-ona ko'zi bilan ochish; ota-ona ko'rinishi faqat o'quvchini tanlay oladiganga */
function ViewRows() {
  const open = useStaffView();
  const pick = usePermissions().includes("STUDENTS");
  return (
    <>
      <ActionRow
        icon={<GraduationCap size={20} aria-hidden="true" />}
        title="Oʻquvchi sifatida koʻrish"
        busy={open.isPending}
        onClick={() => open.mutate({ view: "STUDENT" })}
      />
      {pick && (
        <ActionRow
          icon={<UsersRound size={20} aria-hidden="true" />}
          title="Ota-ona sifatida koʻrish"
          busy={open.isPending}
          onClick={() => open.mutate({ view: "PARENT" })}
        />
      )}
    </>
  );
}

/**
 * R-06 (panel-01, "Yana"): telefonda pastki menyuga sig'magan bo'limlar, ilovani ko'rish va chiqish.
 * Kompyuterda hammasi yon menyuda, bu sahifa ham ishlaydi
 */
export function MorePage() {
  const { onLogout } = useOutletContext<LayoutContext>();
  const role = loadSession()?.user.role ?? "ASSISTANT";
  const groups = moreGroups(navGroups(role, usePermissions()));
  const badges = useNavBadges();
  return (
    <Bleed>
      <PageHead title="Yana" />
      <nav aria-label="Boʻlimlar" className="contents">
        {groups.map((g) => (
          <Block key={g.title ?? "top"} flush>
            <List>
              {g.items.map(({ to, label, sub, Icon }) => (
                <LinkRow
                  key={to}
                  to={to}
                  title={label}
                  sub={sub}
                  icon={<Icon size={20} aria-hidden="true" />}
                  value={
                    (badges[to] ?? 0) > 0 ? (
                      <span aria-hidden="true">
                        <Count n={badges[to] ?? 0} />
                      </span>
                    ) : undefined
                  }
                />
              ))}
            </List>
          </Block>
        ))}
      </nav>
      <Block flush>
        <ul aria-label="Ilovani koʻrish va chiqish" className="flex flex-col">
          <ViewRows />
          <ActionRow
            icon={<LogOut size={20} aria-hidden="true" />}
            title="Chiqish"
            danger
            onClick={onLogout}
          />
        </ul>
      </Block>
    </Bleed>
  );
}
