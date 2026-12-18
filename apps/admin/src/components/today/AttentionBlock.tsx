import type { AttentionRow } from "@samarqand/shared";
import { Avatar, Block, List } from "@samarqand/ui";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { Phone } from "lucide-react";
import { useState } from "react";
import { api } from "../../lib/api";
import { StudentLink } from "../BackNav";

const SHOW = 3;

function Row({ r }: { r: AttentionRow }) {
  return (
    <li
      data-testid="attention-row"
      className="relative flex min-h-row items-center gap-3 px-4 py-2.5 before:absolute before:left-[66px] before:right-0 before:top-0 before:h-px before:bg-line before:content-[''] first:before:hidden"
    >
      <Avatar id={r.userId} name={r.name} />
      <span className="min-w-0 flex-1">
        <StudentLink id={r.userId} className="block truncate font-[550] hover:underline">
          {r.name}
        </StudentLink>
        <span className="block text-sub text-hint">
          {[r.groupName, ...r.reasons.map((x) => x.text)].filter(Boolean).join(" · ")}
        </span>
      </span>
      {r.phone && (
        <a
          href={`tel:${r.phone}`}
          aria-label={r.phone}
          title={r.phone}
          className="tap grid h-11 w-11 shrink-0 place-items-center rounded-ctl text-brand hover:bg-soft"
        >
          <Phone size={19} aria-hidden="true" />
        </a>
      )}
    </li>
  );
}

export const attentionQuery = queryOptions({
  queryKey: ["attention"],
  queryFn: () => api.get<AttentionRow[]>("/admin/attention"),
});

/** Ustozga: e'tibor kerak o'quvchilar va sabablari (T-063, BR-R02). Hech kim bo'lmasa blok chiqmaydi */
export function AttentionBlock() {
  const q = useQuery(attentionQuery);
  const [all, setAll] = useState(false);
  if (!q.data?.length) return null;
  const rows = all ? q.data : q.data.slice(0, SHOW);
  const toggle = q.data.length > SHOW && (
    <button type="button" onClick={() => setAll(!all)} className="min-h-tap text-sub font-semibold text-link">
      {all ? "Qisqartirish" : `Hammasi ${q.data.length}`}
    </button>
  );
  return (
    <Block title="Eʼtibor kerak" action={toggle} flush testId="attention">
      <List label="Eʼtibor kerak">
        {rows.map((r) => (
          <Row key={r.userId} r={r} />
        ))}
      </List>
    </Block>
  );
}
