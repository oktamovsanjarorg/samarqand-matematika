import { Block, List, Row } from "@samarqand/ui";
import { BookOpen, ChevronRight, Lock, MessageCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { useProfile } from "../lib/me";
import { useAuth } from "../store/auth";
import { Screen } from "./Screen";
import { AccessSteps } from "./today/AccessSteps";

/** O'quvchiga: aynan qaysi qadam qolgani (BR-A04, T-088). Profil kelmaguncha umumiy matn */
function StudentSteps() {
  const access = useProfile().data?.access;
  return access && !access.full ? <AccessSteps access={access} hero /> : null;
}

const LINKS = [
  { to: "/messages", Icon: MessageCircle, title: "Toʻlaganman, lekin ochilmadi", sub: "Ustozga yozish" },
  { to: "/practice?tab=topics", Icon: BookOpen, title: "Bepul darslar", sub: undefined },
];

/** Yopiq dars yoki test (ilova-04): sababi, keyingi qadam va yordam yo'llari */
export function Locked({ title }: { title: string }) {
  const isStudent = useAuth((s) => s.user?.role === "STUDENT");
  return (
    <Screen>
      <div className="flex items-center gap-3 bg-section px-4 py-4 md:rounded-block" data-testid="locked">
        <Lock size={24} className="shrink-0 text-hint" aria-hidden />
        <p className="text-block">{title}</p>
      </div>
      {isStudent ? (
        <StudentSteps />
      ) : (
        <p className="px-4 text-sub text-hint">
          Toʻlov va ota-ona tasdigʻidan keyin barcha darslar ochiladi.
        </p>
      )}
      {isStudent && (
        <Block flush>
          {LINKS.map(({ to, Icon, title: name, sub }) => (
            <Link key={to} to={to} className="tap block border-t border-line first:border-t-0">
              <List>
                <Row
                  icon={<Icon size={22} aria-hidden />}
                  title={name}
                  sub={sub}
                  value={<ChevronRight size={18} className="text-hint" aria-hidden />}
                />
              </List>
            </Link>
          ))}
        </Block>
      )}
    </Screen>
  );
}
