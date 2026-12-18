import { Block, List, Row } from "@samarqand/ui";
import { BarChart3, Bot, ChevronRight, ClipboardList, RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";

const ICONS = { ai: Bot, retry: RotateCcw, list: ClipboardList, results: BarChart3 };

export interface Action {
  to: string;
  icon: keyof typeof ICONS;
  title: string;
  sub?: string;
}

/** Natijadan keyin nima qilish mumkin: qatorlar ro'yxati */
export function Actions({ items }: { items: Action[] }) {
  return (
    <Block flush>
      {items.map((a) => {
        const Icon = ICONS[a.icon];
        return (
          <Link key={a.title} to={a.to} className="tap block border-t border-line first:border-t-0">
            <List>
              <Row
                icon={<Icon size={22} aria-hidden />}
                title={a.title}
                sub={a.sub}
                value={<ChevronRight size={18} className="text-hint" aria-hidden />}
              />
            </List>
          </Link>
        );
      })}
    </Block>
  );
}
