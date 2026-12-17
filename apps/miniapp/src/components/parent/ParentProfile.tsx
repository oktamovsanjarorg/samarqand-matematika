import type { ChildSummary, ChildView } from "@samarqand/shared";
import { Avatar, Block, List, Row, Sheet, Skeleton, Tag } from "@samarqand/ui";
import { ChevronRight, UserPlus } from "lucide-react";
import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useChildren } from "../../lib/parent";
import { useAuth } from "../../store/auth";
import { useChildSummary } from "./Child";
import { ParentScreen } from "./ParentScreen";

const chevron = <ChevronRight size={18} className="text-hint" aria-hidden />;
const groupOf = (s?: ChildSummary) => s && (s.group?.name ?? "Guruhga biriktirilmagan");

/** Tasdiqlangan farzand bosilsa uning natijalari ochiladi (T-350) */
function ApprovedRow({ c }: { c: ChildView }) {
  const navigate = useNavigate();
  const summary = useChildSummary(c.studentId).data;
  return (
    <Row
      testId="parent-child"
      icon={<Avatar id={c.studentId} name={c.name} />}
      title={c.name}
      sub={groupOf(summary)}
      value={chevron}
      onClick={() => navigate(`/?child=${c.studentId}`)}
    />
  );
}

function ChildRow({ c }: { c: ChildView }) {
  if (c.status === "APPROVED") return <ApprovedRow c={c} />;
  return (
    <Row
      testId="parent-child"
      icon={<Avatar id={c.studentId} name={c.name} />}
      title={c.name}
      value={<Tag tone="warn">Kutilmoqda</Tag>}
    />
  );
}

const STEPS = [
  "Farzandingiz botga /ota buyrugʻini yuboradi yoki Profilidagi havolani oladi.",
  "Havolani sizga joʻnatadi.",
  "Havolani ochib, telefon raqamingizni ulashasiz.",
  "Ustoz tasdiqlagach, farzand shu roʻyxatda chiqadi.",
];

const Steps = () => (
  <ol className="list-decimal space-y-1 pl-5 text-sub">
    {STEPS.map((s) => (
      <li key={s}>{s}</li>
    ))}
  </ol>
);

const NOTICES = [
  "Darsga kelmagani, kechikkani va uy vazifasi",
  "Test natijasi eʼlon qilinganda",
  "Toʻlov tugashiga 3 kun qolganda",
  "Yakshanba kuni hafta yakuni",
  "Ulanish soʻrovi tasdiqlanganda yoki rad etilganda",
];

function Children() {
  const q = useChildren();
  const children = q.data ?? [];
  // T-378: xodim farzand ulamaydi: bo'sh bo'lsa "ulanmagan" emas, tanlash yo'li
  const staff = useAuth((st) => !!st.user?.staffView);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <Block title="Farzandlarim" flush testId="parent-children">
      {q.isPending && <Skeleton className="mx-4 my-2 h-11" />}
      {!q.isPending && !children.length && (
        <p className="px-4 pb-3 text-sub text-hint">
          {staff ? "Oʻquvchini Farzandim sahifasida tanlang" : "Hali ulanmagan"}
        </p>
      )}
      <List>
        {children.map((c) => (
          <ChildRow key={c.studentId} c={c} />
        ))}
        {!q.isPending && !staff && (
          <Row
            testId="parent-add"
            icon={<UserPlus size={20} aria-hidden />}
            title="Yana farzand ulash"
            sub="Farzandingizdan havola soʻrang"
            value={chevron}
            onClick={() => setOpen(true)}
          />
        )}
      </List>
      <Sheet open={open} onClose={close} title="Farzand ulash" testId="parent-add-steps">
        <Steps />
      </Sheet>
    </Block>
  );
}

/** Ota-ona Profili (T-073, T-350): farzandlar, yana farzand ulash yo'li va bot xabarlari */
export function ParentProfile() {
  return (
    <ParentScreen>
      <h1 className="px-4 pt-4 text-title">Profil</h1>
      <Children />
      <Block title="Bot nimalarni yuboradi" testId="parent-notices">
        <ul className="space-y-1">
          {NOTICES.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
        <p className="mt-2 text-sub text-hint">Xabarlar faqat ustoz tasdiqlagan farzand boʻyicha keladi.</p>
      </Block>
    </ParentScreen>
  );
}
