import type { AdminQuickTestDetail, AdminQuickTestRow, AdminWeeklyRow } from "@samarqand/shared";
import { List, Row, Sheet } from "@samarqand/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { api } from "../../lib/api";
import { bodyOf, draftOf } from "../../lib/quick";
import { nextTitle } from "../../lib/weekly";
import { LinkRow } from "../today/LinkRow";
import { SkeletonList } from "../ui";

/** Tez test nusxasi: sozlama va kalit ko'chadi, fayl qayta yuklanadi; muddat tozalanadi */
export function useCopyQuick() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: async (id: string) => {
      const t = await api.get<AdminQuickTestDetail>(`/admin/quick-tests/${id}`);
      const r = bodyOf({
        ...draftOf(t),
        title: nextTitle(t.title),
        opens: "",
        closes: "",
        showResult: "NOW",
      });
      if ("error" in r) throw new Error(r.error);
      const made = await api.post<{ id: string }>("/admin/quick-tests", r.body);
      await api.put(`/admin/quick-tests/${made.id}/key`, { key: t.key });
      return made;
    },
    onSuccess: ({ id }) => {
      void qc.invalidateQueries({ queryKey: ["quick-tests"] });
      navigate(`/tests/${id}`);
    },
  });
}

/** "Oldingi testdan nusxa": haftalik (savollari bilan) yoki faylli tez test (sozlama va kalit) */
export function CopySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const weekly = useQuery({
    queryKey: ["weekly"],
    queryFn: () => api.get<AdminWeeklyRow[]>("/admin/weekly"),
    enabled: open,
  });
  const quick = useQuery({
    queryKey: ["quick-tests"],
    queryFn: () => api.get<AdminQuickTestRow[]>("/admin/quick-tests"),
    enabled: open,
  });
  const copy = useCopyQuick();
  const loading = weekly.isLoading || quick.isLoading;
  const files = (quick.data ?? []).filter((t) => !t.fromBank).slice(0, 20);
  const weeks = (weekly.data ?? []).slice(0, 10);
  return (
    <Sheet open={open} onClose={onClose} title="Qaysi testdan nusxa?">
      {loading && <SkeletonList rows={3} />}
      {!loading && !files.length && !weeks.length && <p className="text-hint">Nusxa oladigan test yoʻq</p>}
      <div className="-mx-4">
        <List label="Testlar">
          {weeks.map((t) => (
            <LinkRow
              key={t.id}
              to={`/weekly/new?from=${t.id}`}
              title={t.title}
              sub="Haftalik, savollari bilan"
            />
          ))}
          {files.map((t) => (
            <Row
              key={t.id}
              title={t.title}
              sub="Ilovada: sozlama va kalit koʻchadi, fayl qayta yuklanadi"
              onClick={() => !copy.isPending && copy.mutate(t.id)}
            />
          ))}
        </List>
      </div>
      {copy.error && <p className="text-sm text-danger">{copy.error.message}</p>}
    </Sheet>
  );
}
