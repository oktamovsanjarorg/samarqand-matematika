import type { MyProfile, ParentInvite } from "@samarqand/shared";
import { Block, cx, Hero, List, Row } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Circle, CircleCheck, Lock, Send } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import { useSchool } from "../../lib/me";
import { tg } from "../../lib/telegram";
import { accessPlan, type AccessAction } from "../../lib/today";
import { useAuth } from "../../store/auth";
import { LogoMark } from "../LogoMark";

/** To'q ko'k blokdagi asosiy tugma ko'rinishi (havola va tugma uchun bir xil) */
export const HERO_ACTION =
  "tap mt-3.5 flex min-h-btn w-full items-center justify-center gap-2 rounded-ctl bg-section font-semibold text-brand";

/** Fondagi xira peshtoq */
export const HeroMark = () => (
  <LogoMark className="pointer-events-none absolute -bottom-6 -right-4 -z-10 w-52 text-white/15" />
);

const COPY: Record<AccessAction, { title: string; text: string }> = {
  parent: {
    title: "Ota-onangizga havola yuboring",
    text: "Ular ham davomat va natijangizni koʻrib turadi",
  },
  pay: { title: "Oylik toʻlovni qiling", text: "Ustozga naqd bering yoki karta orqali toʻlang" },
  wait: { title: "Ustoz tasdigʻini kuting", text: "Tasdiqlangach barcha darslar ochiladi" },
};

/** Ota-ona havolasini Telegram ulashish oynasida ochadi; havola oldindan olinadi, bosilganda kutilmaydi */
function ShareParent() {
  const user = useAuth((s) => s.user);
  const invite = useQuery({
    queryKey: ["parent-invite"],
    queryFn: () => api<ParentInvite>("/me/parent-invite"),
    enabled: !user?.staffView,
  });
  if (user?.staffView) return null;
  const url = invite.data?.url;
  if (invite.data && !url)
    return <p className="mt-3 text-sub">Botga /ota yuboring va kelgan havolani ota-onangizga joʻnating.</p>;
  const share = () => {
    if (!url) return void invite.refetch();
    const text = "Davomatim va natijalarimni shu havola orqali koʻrib turing";
    const link = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
    if (tg?.openTelegramLink) tg.openTelegramLink(link);
    else window.open(link, "_blank", "noopener");
  };
  return (
    <>
      <button type="button" className={HERO_ACTION} onClick={share} data-testid="share-parent">
        <Send size={18} aria-hidden /> Telegramʼda yuborish
      </button>
      {invite.isError && <p className="mt-2 text-sub">{invite.error.message}</p>}
    </>
  );
}

function AccessHero({ action, left }: { action: AccessAction; left: number }) {
  const { title, text } = COPY[action];
  return (
    <Hero label={`Toʻliq ochilishiga ${left} qadam qoldi`} value={title}>
      <HeroMark />
      <p className="mt-1">{text}</p>
      {action === "parent" && <ShareParent />}
      {action === "pay" && (
        <Link to="/billing" className={HERO_ACTION}>
          Toʻlovni ochish
        </Link>
      )}
    </Hero>
  );
}

const Mark = ({ done }: { done: boolean }) =>
  done ? <CircleCheck size={22} aria-label="Bajarilgan" /> : <Circle size={22} aria-label="Kutilmoqda" />;

function Steps({ access, pending }: { access: MyProfile["access"]; pending: number }) {
  return (
    <Block title="Qadamlar" flush>
      <p className="px-4 pb-1 text-sub text-hint">Bepul darslar hozir ham ochiq</p>
      <List>
        <Row
          icon={<Mark done={access.accepted} />}
          title="Ustoz qabul qildi"
          sub={access.accepted ? undefined : "Ustoz roʻyxatni koʻrib chiqqach belgilanadi"}
        />
        <Row
          icon={<Mark done={access.parentApproved} />}
          title="Ota-ona ulanishi"
          sub={
            access.parentApproved
              ? undefined
              : pending
                ? "Soʻrov ustoz tasdigʻini kutmoqda"
                : "Havolani ochib, raqamini ulashadi"
          }
        />
      </List>
      <PayRow paid={access.paid} />
    </Block>
  );
}

/** To'lov qatori: to'lanmagan bo'lsa to'lov sahifasiga havola */
function PayRow({ paid }: { paid: boolean }) {
  const body = (
    <>
      <span className="grid h-8 w-8 shrink-0 place-items-center text-brand">
        <Mark done={paid} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-[550] leading-snug">Oylik toʻlov</span>
        {!paid && <span className="block text-sub text-hint">Ustozga naqd yoki karta orqali</span>}
      </span>
    </>
  );
  const cls = cx("flex min-h-row items-center gap-3 border-t border-line px-4 py-2.5");
  if (paid) return <div className={cls}>{body}</div>;
  return (
    <Link to="/billing" className={cx("tap", cls)}>
      {body}
      <ChevronRight size={18} className="shrink-0 text-hint" />
    </Link>
  );
}

/** BR-A04: to'liq kirishga qaysi qadam qolgani. `hero`: tepada keyingi qadam va uning tugmasi */
export function AccessSteps({ access, hero }: { access: MyProfile["access"]; hero?: boolean }) {
  const pending = useSchool().data?.parents.pending ?? 0;
  if (access.full) return null;
  if (access.mode === "CLOSED")
    return (
      <div className="flex items-center gap-3 bg-section px-4 py-3.5 md:rounded-block" data-testid="access">
        <Lock size={20} className="shrink-0 text-hint" />
        <p className="text-sub">Kirish ustoz tomonidan vaqtincha yopilgan. Savol boʻlsa, ustozga yozing.</p>
      </div>
    );
  const { left, action } = accessPlan(access, pending);
  return (
    <div className="flex flex-col gap-2.5" data-testid="access">
      {hero && <AccessHero action={action} left={left} />}
      <Steps access={access} pending={pending} />
    </div>
  );
}
