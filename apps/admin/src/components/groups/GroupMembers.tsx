import {
  matchesSearch,
  time,
  type AdminGroupDetail,
  type GroupPaidRow,
  type GroupStudent,
  type SortOption,
} from "@samarqand/shared";
import { Tag } from "@samarqand/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { api } from "../../lib/api";
import { usePermissions } from "../../lib/permissions";
import { useSort } from "../../lib/sort";
import { StudentLink } from "../BackNav";
import { SearchBox } from "../SearchBox";
import { SortMenu } from "../SortMenu";
import { MemberPay, useGroupPaid } from "./MemberPay";
import { MemberTags, parentStep } from "./MemberTags";

type Member = { s: GroupStudent; n: number };
/** Server a'zolarni ism bo'yicha beradi: tartib raqami shu ro'yxatdagi o'rni */
const NAME_SORTS: SortOption<Member>[] = [
  { id: "name", label: "Ism-familiya", value: (m) => m.s.name, dir: "asc" },
];

/** T-320: a'zolarni saralash; obuna variantlari faqat to'lov huquqi borga (obuna holati shunda keladi) */
function memberSorts(paid: Map<string, GroupPaidRow> | null): SortOption<Member>[] {
  if (!paid) return NAME_SORTS;
  return [
    ...NAME_SORTS,
    { id: "debt", label: "Toʻlamaganlar birinchi", value: (m) => !owes(paid, m.s.id), dir: "asc" },
    { id: "paid", label: "Obuna tugashi", value: (m) => time(paid.get(m.s.id)?.paidUntil), dir: "asc" },
  ];
}

/** T-398: bepul o'quvchi qarzdor sanalmaydi */
const owes = (paid: Map<string, GroupPaidRow>, id: string) => {
  const r = paid.get(id);
  return !r?.paidUntil && !r?.free;
};

/** Bitta a'zo qatori: raqam, ism, telefon, belgilar; o'ngda to'lov yorlig'i va chiqarish */
function MemberItem(p: { s: GroupStudent; n: number; pay: ReactNode; onRemove: () => void }) {
  const { s, n } = p;
  return (
    <li className="relative flex min-h-row flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 before:absolute before:left-4 before:right-0 before:top-0 before:h-px before:bg-line before:content-[''] first:before:hidden">
      <span className="w-6 text-sub tabular-nums text-hint">{n}</span>
      <span className="min-w-[12rem] flex-1">
        <StudentLink id={s.id} className="block break-words font-[550] text-text hover:underline">
          {s.name}
        </StudentLink>
        {s.phone && <span className="block text-sub text-hint">{s.phone}</span>}
        <MemberTags s={s} />
      </span>
      <span className="ml-auto flex items-center gap-2">
        {p.pay}
        <button
          type="button"
          onClick={p.onRemove}
          aria-label={`${s.name}ni guruhdan chiqarish`}
          className="tap grid h-11 w-11 place-items-center text-hint"
        >
          <X size={18} />
        </button>
      </span>
    </li>
  );
}

/**
 * R-07 (panel-06, Oʻquvchilar): a'zolar, qidiruv va saralash. T-216: obuna holati va naqd to'lov faqat to'lov
 * huquqi borga (BR-B05, BR-B09). Naqd forma hozircha eskicha (R-08 da pastdan oynaga o'tadi)
 */
export function GroupMembers({ g }: { g: AdminGroupDetail }) {
  const qc = useQueryClient();
  const remove = useMutation({
    mutationFn: (userId: string) => api.del(`/admin/groups/${g.id}/students/${userId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["groups"] }),
  });
  const paid = useGroupPaid(g.id, usePermissions().includes("PAYMENTS"));
  const unpaid = paid ? g.students.filter((s) => owes(paid, s.id)).length : 0;
  // T-301: katta guruhda ism yoki telefon bo'yicha; tartib raqami asl ro'yxatdagicha qoladi
  const [q, setQ] = useState("");
  // Tezkor filtr: tasdiqlangan ota-onasi yo'qlar
  const [noParent, setNoParent] = useState(false);
  const noParentCount = g.students.filter((s) => parentStep(s) !== "ok").length;
  const sort = useSort("group-members", memberSorts(paid), "msort");
  const shown = sort
    .apply(g.students.map((s, i) => ({ s, n: i + 1 })))
    .filter(({ s }) => matchesSearch([s.name, s.phone], q))
    .filter(({ s }) => !noParent || parentStep(s) !== "ok");
  return (
    <section className="overflow-hidden bg-section md:rounded-block" data-testid="members">
      <h2 className="flex flex-wrap items-center gap-2 px-4 pb-1 pt-3.5 text-block">
        Oʻquvchilar ({g.students.length}){unpaid > 0 && <Tag tone="bad">toʻlamagan: {unpaid}</Tag>}
      </h2>
      {g.students.length === 0 && <p className="px-4 pb-3.5 text-sub text-hint">Hali oʻquvchi yoʻq</p>}
      {g.students.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 px-4 py-2">
          {g.students.length > 5 && (
            <div className="min-w-[12rem] flex-1">
              <SearchBox value={q} onChange={setQ} placeholder="Ism yoki telefon" />
            </div>
          )}
          <SortMenu sort={sort} />
          <button
            type="button"
            aria-pressed={noParent}
            onClick={() => setNoParent((v) => !v)}
            data-testid="filter-no-parent"
            className={`tap h-11 rounded-full px-3 text-sub font-semibold ${noParent ? "bg-accent/20 text-accent ring-1 ring-accent" : "bg-hint/10 text-hint"}`}
          >
            Ota-onasi ulanmagan ({noParentCount})
          </button>
        </div>
      )}
      <ol>
        {shown.map(({ s, n }) => (
          <MemberItem
            key={s.id}
            s={s}
            n={n}
            pay={paid && <MemberPay id={s.id} name={s.name} row={paid.get(s.id)} />}
            onRemove={() => remove.mutate(s.id)}
          />
        ))}
      </ol>
    </section>
  );
}
