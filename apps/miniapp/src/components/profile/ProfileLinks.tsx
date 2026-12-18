import type { MySchool } from "@samarqand/shared";
import { Block, List, Row, Tag } from "@samarqand/ui";
import { CalendarDays, ChevronRight, MessageCircle, Wallet } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useBilling } from "../../lib/billing";
import { useProfile } from "../../lib/me";
import { uzDay } from "../../lib/today";
import { resultDay } from "../results/results";

const chevron = <ChevronRight size={18} className="text-hint" aria-hidden />;

/** To'lov holati faqat bitta belgida: qachongacha, yoki to'lanmagan */
function PayTag() {
  const paid = useProfile().data?.access.paid;
  const ends = useBilling("/billing").data?.subscription?.endsAt;
  if (ends) return <Tag tone="ok">{uzDay(resultDay(ends))}gacha</Tag>;
  return paid === false ? <Tag tone="warn">Toʻlanmagan</Tag> : null;
}

/** To'lov, ustozga yozish va dars jadvali */
export function ProfileLinks({ school }: { school?: MySchool }) {
  const navigate = useNavigate();
  return (
    <Block flush testId="school">
      <List>
        <Row
          icon={<Wallet size={22} aria-hidden />}
          title="Toʻlov"
          value={
            <span className="flex items-center gap-2">
              <PayTag />
              {chevron}
            </span>
          }
          onClick={() => navigate("/billing")}
        />
        <Row
          icon={<MessageCircle size={22} aria-hidden />}
          title="Ustozga yozish"
          value={chevron}
          onClick={() => navigate("/messages")}
        />
        {school?.group?.schedule && (
          <Row
            icon={<CalendarDays size={22} aria-hidden />}
            title="Dars jadvali"
            sub={school.group.schedule}
          />
        )}
      </List>
    </Block>
  );
}
