import type { AdminQuickTestDetail } from "@samarqand/shared";
import { Block, Button, List, Row, Sheet } from "@samarqand/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../lib/api";
import { useGroups } from "../../lib/groups";
import { bodyOf, draftOf, type QuickDraft } from "../../lib/quick";
import { ConfirmDelete } from "../ConfirmDelete";
import { useCopyQuick } from "../tests/CopySheet";
import { Editor, TITLES, valueOf, type Field } from "./settings-fields";

/** Bitta sozlama oynada o'zgaradi va darhol saqlanadi */
function EditSheet({ t, f, onClose }: { t: AdminQuickTestDetail; f: Field; onClose: () => void }) {
  const [d, setD] = useState<QuickDraft>(() => draftOf(t));
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: () => {
      const r = bodyOf(d);
      if ("error" in r) throw new Error(r.error);
      return api.put<AdminQuickTestDetail>(`/admin/quick-tests/${t.id}`, r.body);
    },
    onSuccess: (x) => {
      qc.setQueryData(["quick", t.id], x);
      onClose();
    },
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={TITLES[f]}
      footer={
        <Button wide onClick={() => save.mutate()} disabled={save.isPending}>
          Saqlash
        </Button>
      }
    >
      <Editor f={f} d={d} set={(p) => setD((prev) => ({ ...prev, ...p }))} />
      {save.error && (
        <p className="text-sub text-danger" role="alert">
          {save.error.message}
        </p>
      )}
    </Sheet>
  );
}

function Rows(p: { t: AdminQuickTestDetail; title?: string; fields: Field[]; open: (f: Field) => void }) {
  const groups = useGroups().data ?? [];
  const names = groups.filter((g) => p.t.groupIds.includes(g.id)).map((g) => g.name);
  const d = draftOf(p.t);
  return (
    <Block title={p.title} flush>
      <List>
        {p.fields.map((f) => (
          <Row key={f} title={TITLES[f]} value={valueOf(f, d, names)} onClick={() => p.open(f)} />
        ))}
      </List>
    </Block>
  );
}

function Unpublish({ t }: { t: AdminQuickTestDetail }) {
  const qc = useQueryClient();
  const run = useMutation({
    mutationFn: () => api.post(`/admin/quick-tests/${t.id}/unpublish`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["quick", t.id] }),
  });
  return (
    <Block>
      <p className="mb-2 text-sub text-hint">
        Nashr qilingan.{" "}
        {t.groupNames.length ? `Guruhlar: ${t.groupNames.join(", ")}` : "Hamma oʻquvchiga ochiq"}.
      </p>
      <Button variant="secondary" onClick={() => run.mutate()} disabled={run.isPending}>
        Nashrdan olish
      </Button>
    </Block>
  );
}

function Danger({ t }: { t: AdminQuickTestDetail }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const copy = useCopyQuick();
  return (
    <Block>
      {!t.bank.length && (
        <Button
          variant="secondary"
          wide
          icon={<Copy size={18} aria-hidden="true" />}
          onClick={() => copy.mutate(t.id)}
          disabled={copy.isPending}
        >
          Nusxa olish
        </Button>
      )}
      {copy.error && <p className="text-sub text-danger">{copy.error.message}</p>}
      <div className="mt-2">
        <ConfirmDelete
          label="Testni oʻchirish"
          testId="delete-quick"
          path={`/admin/quick-tests/${t.id}`}
          warning={
            <>
              «{t.title}» {t.submitted} ta natijasi bilan axlat qutisiga tushadi, istalgan payt tiklanadi.
            </>
          }
          onDone={async () => {
            await qc.invalidateQueries({ queryKey: ["quick-tests"] });
            navigate("/tests");
          }}
        />
      </div>
    </Block>
  );
}

/** R-10 (panel-15, "Sozlash"): qatorlar; bosilsa bitta sozlama oynada ochiladi */
export function QuickSettings({ t }: { t: AdminQuickTestDetail }) {
  const [edit, setEdit] = useState<Field | null>(null);
  // Bankdan yig'ilgan testda (T-343) savollar soni bankka bog'langan
  const main: Field[] = t.bank.length
    ? ["title", "groups", "time", "duration"]
    : ["title", "questions", "groups", "time", "duration"];
  return (
    <>
      <Rows t={t} fields={main} open={setEdit} />
      <Rows t={t} title="Oʻquvchi nimani koʻradi" fields={["result", "answers", "draft"]} open={setEdit} />
      {t.publishedAt && <Unpublish t={t} />}
      <Danger t={t} />
      {edit && <EditSheet t={t} f={edit} onClose={() => setEdit(null)} />}
    </>
  );
}
