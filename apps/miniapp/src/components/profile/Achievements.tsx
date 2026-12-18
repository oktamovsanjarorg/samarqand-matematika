import { BADGES, type BadgeKey } from "@samarqand/shared";
import { Block } from "@samarqand/ui";
import { Crown, Flame, Footprints, Medal, Star, Zap, type LucideIcon } from "lucide-react";
import { useProgress } from "../../lib/me";

const ICON: Record<BadgeKey, LucideIcon> = {
  "first-test": Footprints,
  "tests-10": Medal,
  "answers-100": Zap,
  "streak-7": Flame,
  "mastered-1": Star,
  "weekly-top3": Crown,
};

/** Yutuqlar (T-169, R-04): birinchisi olingandan keyin chiqadi, faqat olinganlari (FLOWS.md) */
export function Achievements() {
  const badges = useProgress().data?.badges ?? [];
  const done = badges.filter((b) => b.done);
  if (!done.length) return null;
  return (
    <div data-testid="progress">
      <Block
        title="Yutuqlar"
        testId="badges"
        action={
          <span className="text-sub font-semibold text-hint">
            {done.length}/{badges.length}
          </span>
        }
      >
        <ul className="grid grid-cols-3 gap-3">
          {done.map((b) => {
            const Icon = ICON[b.key];
            return (
              <li key={b.key} className="flex flex-col items-center gap-1 text-center" data-done="true">
                <Icon size={28} className="text-tile" aria-hidden />
                <span className="text-sub font-bold">{BADGES[b.key].title}</span>
              </li>
            );
          })}
        </ul>
      </Block>
    </div>
  );
}
