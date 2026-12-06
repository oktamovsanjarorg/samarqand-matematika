import type { AdminStudentRow } from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../lib/api";
import { useGroups } from "../../lib/groups";
import { usePermissions } from "../../lib/permissions";
import { Badge, Button } from "../ui";

const NONE = "";

/**
 * Kartada guruhni almashtirish yoki olib tashlash (T-204). GROUPS huquqi yo'q yoki qabul qilinmagan bo'lsa faqat belgi.
 * T-244: bir guruhdan boshqasiga ko'chirish tasdiq bilan
 */
export function GroupSelect({ s }: { s: AdminStudentRow }) {
  const [target, setTarget] = useState<{ id: string; name: string } | null>(null);
  const canGroups = usePermissions().includes("GROUPS");
  const groups = useGroups();
  const qc = useQueryClient();
  const move = useMutation({
    mutationFn: (groupId: string) =>
      groupId === NONE
        ? api.del(`/admin/groups/${s.groupId}/students/${s.id}`)
        : api.post(`/admin/groups/${groupId}/students`, { userIds: [s.id] }),
    onSuccess: () => {
      setTarget(null);
      return Promise.all([
        qc.invalidateQueries({ queryKey: ["students"] }),
        qc.invalidateQueries({ queryKey: ["student", s.id] }),
        qc.invalidateQueries({ queryKey: ["groups"] }),
      ]);
    },
  });
  if (!canGroups || !s.acceptedAt || !groups.data) return <Badge>{s.groupName ?? "Guruhsiz"}</Badge>;
  const options = groups.data.filter((g) => g.isActive || g.id === s.groupId);
  const choose = (id: string) => {
    const g = options.find((o) => o.id === id);
    if (s.groupId && g) setTarget({ id, name: g.name });
    else move.mutate(id);
  };
  return (
    <span className="flex flex-col gap-1">
      <label className="flex items-center gap-2 text-sm">
        <span className="text-hint">Guruh:</span>
        <select
          aria-label="Guruh"
          value={s.groupId ?? NONE}
          disabled={move.isPending}
          onChange={(e) => choose(e.target.value)}
          className="min-h-11 rounded-xl border border-hint/25 bg-section px-3 text-sm"
        >
          <option value={NONE}>Guruhsiz</option>
          {options.map((g) => (
            <option key={g.id} value={g.id}>
              {g.isActive ? g.name : `${g.name} (tugatilgan)`}
            </option>
          ))}
        </select>
      </label>
      {target && (
        <span className="flex flex-wrap items-center gap-2 text-sm" data-testid="move-confirm">
          «{s.groupName}» guruhidan «{target.name}» guruhiga koʻchirilsinmi?
          <Button onClick={() => move.mutate(target.id)} busy={move.isPending}>
            Ha, koʻchirish
          </Button>
          <Button variant="ghost" onClick={() => setTarget(null)}>
            Yoʻq
          </Button>
        </span>
      )}
      {move.error && <span className="text-sm text-danger">{move.error.message}</span>}
    </span>
  );
}
