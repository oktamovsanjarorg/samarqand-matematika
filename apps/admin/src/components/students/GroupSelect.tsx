import type { AdminStudentRow } from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { useGroups } from "../../lib/groups";
import { usePermissions } from "../../lib/permissions";
import { Badge } from "../ui";

const NONE = "";

/** Kartada guruhni almashtirish yoki olib tashlash (T-204). GROUPS huquqi yo'q yoki qabul qilinmagan bo'lsa faqat belgi */
export function GroupSelect({ s }: { s: AdminStudentRow }) {
  const canGroups = usePermissions().includes("GROUPS");
  const groups = useGroups();
  const qc = useQueryClient();
  const move = useMutation({
    mutationFn: (groupId: string) =>
      groupId === NONE
        ? api.del(`/admin/groups/${s.groupId}/students/${s.id}`)
        : api.post(`/admin/groups/${groupId}/students`, { userIds: [s.id] }),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["students"] }),
        qc.invalidateQueries({ queryKey: ["student", s.id] }),
        qc.invalidateQueries({ queryKey: ["groups"] }),
      ]),
  });
  if (!canGroups || !s.acceptedAt || !groups.data) return <Badge>{s.groupName ?? "Online (guruhsiz)"}</Badge>;
  const options = groups.data.filter((g) => g.isActive || g.id === s.groupId);
  return (
    <span className="flex flex-col gap-1">
      <label className="flex items-center gap-2 text-sm">
        <span className="text-hint">Guruh:</span>
        <select
          aria-label="Guruh"
          value={s.groupId ?? NONE}
          disabled={move.isPending}
          onChange={(e) => move.mutate(e.target.value)}
          className="min-h-11 rounded-xl border border-hint/25 bg-section px-3 text-sm"
        >
          <option value={NONE}>Online (guruhsiz)</option>
          {options.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </label>
      {move.error && <span className="text-sm text-danger">{move.error.message}</span>}
    </span>
  );
}
