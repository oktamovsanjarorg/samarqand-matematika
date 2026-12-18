import { Block, Hero, List, Row } from "@samarqand/ui";
import { BarChart3, Bot, ChevronRight, ClipboardList } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { formatStamp } from "../../lib/time";
import { Screen } from "../Screen";

function LinkRow(p: { to: string; icon: ReactNode; title: string; sub?: string }) {
  return (
    <Link to={p.to} className="tap block border-t border-line first:border-t-0">
      <List>
        <Row
          icon={p.icon}
          title={p.title}
          sub={p.sub}
          value={<ChevronRight size={18} className="text-hint" aria-hidden />}
        />
      </List>
    </Link>
  );
}

/** Topshirildi, oyna hali ochiq (ilova-06): natija qachon chiqadi va shu orada nima qilish mumkin */
export function WaitingScreen(p: { label: string; closesAt: string; back: { to: string; text: string } }) {
  return (
    <Screen>
      <Hero label={p.label} value={`Natija ${formatStamp(p.closesAt)} dan keyin chiqadi`} testId="waiting">
        <p className="mt-1">Toʻgʻri javoblar ham oyna yopilgach chiqadi. Bot xabar beradi.</p>
      </Hero>
      <Block flush>
        <LinkRow
          to="/tutor"
          icon={<Bot size={22} aria-hidden />}
          title="AI yordamchi bilan mashq"
          sub="Test yopilguncha boshqa mavzularda"
        />
        <LinkRow to="/results" icon={<BarChart3 size={22} aria-hidden />} title="Oldingi natijalarim" />
        <LinkRow to={p.back.to} icon={<ClipboardList size={22} aria-hidden />} title={p.back.text} />
      </Block>
    </Screen>
  );
}
