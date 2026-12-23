import { MAX_PARENTS, type MySchool } from "@samarqand/shared";
import { Block, Button, List, Row, Sheet, useCopy } from "@samarqand/ui";
import { ChevronRight, Copy, HeartHandshake, Send, UserPlus } from "lucide-react";
import { useCallback, useState } from "react";
import { useBackHandler } from "../../hooks/useBackButton";
import { useParentInvite } from "../../lib/parent-invite";
import { shareParentLink } from "../../lib/share";
import { useAuth } from "../../store/auth";

const STEPS = [
  "Havolani ota-onangizga yuboring",
  "Ular havolani ochib, raqamini ulashadi",
  "Ustoz tasdiqlaydi, sizga xabar keladi",
];

function status(p: MySchool["parents"]) {
  if (p.approved > 0) return { title: "Ota-onam ulangan", sub: "Davomat va natijalarim ularga ham boradi" };
  if (p.pending > 0) return { title: "Soʻrov kutilmoqda", sub: "Ota-ona soʻrovi ustoz tasdigʻini kutmoqda" };
  return { title: "Ota-onam ulanmagan", sub: "Ulansa, davomat va natijangizni koʻrib turadi" };
}

const COPY_LABEL = {
  idle: "Havolani nusxalash",
  ok: "Nusxalandi",
  fail: "Nusxalanmadi, Telegramʼda yuboring",
};

/** Havolani yuborish yoki nusxalash; bot nomi aniqlanmasa /ota yo'li */
function InviteActions() {
  const invite = useParentInvite();
  const { state, copy } = useCopy();
  const url = invite.data?.url;
  if (invite.data && !url) return <p>Botga /ota yuboring va kelgan havolani ota-onangizga joʻnating.</p>;
  if (invite.isError) return <p className="text-danger">{invite.error.message}</p>;
  return (
    <div className="flex flex-col gap-2.5">
      <Button
        disabled={!url}
        icon={<Send size={18} aria-hidden />}
        onClick={() => shareParentLink(url ?? "")}
      >
        Telegramʼda yuborish
      </Button>
      <Button
        variant="secondary"
        disabled={!url}
        icon={<Copy size={18} aria-hidden />}
        onClick={() => copy(url ?? "")}
      >
        {COPY_LABEL[state]}
      </Button>
    </div>
  );
}

function CloseOnBack({ onBack }: { onBack: () => void }) {
  useBackHandler(onBack);
  return null;
}

function InviteSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Ota-onani ulash" testId="parent-invite">
      <CloseOnBack onBack={onClose} />
      <ol className="space-y-2">
        {STEPS.map((s, i) => (
          <li key={s} className="flex gap-3">
            <b className="text-brand">{i + 1}</b>
            {s}
          </li>
        ))}
      </ol>
      <InviteActions />
    </Sheet>
  );
}

/** "Oilam": ota-ona holati va havola yuborish (BR-A04, ko'pi bilan ikkita ota-ona) */
export function Family({ parents }: { parents: MySchool["parents"] }) {
  const staff = useAuth((s) => !!s.user?.staffView);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const s = status(parents);
  const linked = parents.approved + parents.pending;
  const canAdd = !staff && linked < MAX_PARENTS;
  return (
    <Block flush title="Oilam" testId="family">
      <List>
        <Row icon={<HeartHandshake size={22} aria-hidden />} title={s.title} sub={s.sub} />
        {canAdd && (
          <Row
            icon={<UserPlus size={22} aria-hidden />}
            title={linked ? "Ikkinchi ota-onani ulash" : "Ota-onani ulash"}
            sub="Havolani Telegramʼda yuborish"
            value={<ChevronRight size={18} className="text-hint" aria-hidden />}
            onClick={() => setOpen(true)}
          />
        )}
      </List>
      <InviteSheet open={open} onClose={close} />
    </Block>
  );
}
