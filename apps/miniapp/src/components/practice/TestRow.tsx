import { cx, List, Row } from "@samarqand/ui";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

/**
 * Test qatori, hamma turda bitta (ilova-03). `to` bo'lmasa ochiladigan narsa yo'q.
 * Ro'yxat ichida qatorlar chiziq bilan ajraladi.
 */
export function TestRow(p: {
  to?: string;
  icon: ReactNode;
  title: string;
  sub: ReactNode;
  value?: ReactNode;
  testId?: string;
}) {
  const row = (
    <List>
      <Row
        icon={p.icon}
        title={p.title}
        sub={p.sub}
        value={
          <span className="flex items-center gap-1.5 tabular-nums">
            {p.value}
            {p.to && <ChevronRight size={18} className="text-hint" aria-hidden />}
          </span>
        }
      />
    </List>
  );
  const cls = cx("block border-t border-line first:border-t-0", p.to && "tap");
  return p.to ? (
    <Link to={p.to} className={cls} data-testid={p.testId}>
      {row}
    </Link>
  ) : (
    <div className={cls} data-testid={p.testId}>
      {row}
    </div>
  );
}
