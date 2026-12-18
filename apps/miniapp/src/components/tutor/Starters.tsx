import { Block, List, Row } from "@samarqand/ui";
import { BookOpen, Camera, ChevronRight, CircleHelp, Target } from "lucide-react";
import type { Starter } from "./prompts";

const ICON = { lesson: BookOpen, practice: Target, explain: CircleHelp };
const chevron = <ChevronRight size={18} className="text-hint" aria-hidden />;

/** Bo'sh suhbat (R-04, ilova-09): nimadan boshlash. Birinchi qator rasm tanlashni ochadi */
export function Starters(p: { items: Starter[]; onPhoto: () => void; onPick: (text: string) => void }) {
  return (
    <div role="group" aria-label="Nimadan boshlaymiz" className="-mx-4 mt-auto">
      <Block flush title="Nimadan boshlaymiz?">
        <List>
          <Row
            icon={<Camera size={22} aria-hidden />}
            title="Masala rasmini yuborish"
            sub="Daftar yoki kitobdan suratga oling"
            value={chevron}
            onClick={p.onPhoto}
          />
          {p.items.map((s) => {
            const Icon = ICON[s.kind];
            return (
              <Row
                key={s.kind}
                icon={<Icon size={22} aria-hidden />}
                title={s.title}
                sub={s.sub}
                value={chevron}
                onClick={() => p.onPick(s.text)}
              />
            );
          })}
        </List>
      </Block>
    </div>
  );
}
