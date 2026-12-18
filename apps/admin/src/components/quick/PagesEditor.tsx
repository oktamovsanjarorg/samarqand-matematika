import type { AdminQuickTestDetail } from "@samarqand/shared";
import { Block, List, Row, Sheet } from "@samarqand/ui";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, FileUp, Trash2 } from "lucide-react";
import { useState } from "react";
import { api } from "../../lib/api";
import { pagesOf } from "../../lib/quick-pages";
import { ProtectedImage } from "../ProtectedImage";

function AddTile(p: { busy: boolean; onFiles: (files: File[]) => void }) {
  return (
    <label className="tap flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-1 rounded-ctl border-2 border-dashed border-field text-sub font-semibold text-link">
      <FileUp size={24} aria-hidden="true" />
      Qoʻshish
      <input
        type="file"
        accept="application/pdf,image/*"
        multiple
        className="sr-only"
        aria-label="Test fayli"
        disabled={p.busy}
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          if (files.length) p.onFiles(files);
        }}
      />
    </label>
  );
}

const pagePath = (t: AdminQuickTestDetail, n: number) =>
  `/admin/quick-tests/${t.id}/pages/${n}?v=${t.pageCount}`;

function Page(p: { t: AdminQuickTestDetail; n: number; onRemove: () => void }) {
  return (
    <li className="space-y-1" data-testid="quick-page">
      <ProtectedImage path={pagePath(p.t, p.n)} alt={`${p.n}-sahifa`} />
      <div className="flex items-center justify-between text-sub">
        <span className="font-semibold">{p.n}-sahifa</span>
        <button
          type="button"
          onClick={p.onRemove}
          aria-label={`${p.n}-sahifani oʻchirish`}
          className="tap p-2 text-hint"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </li>
  );
}

/** O'quvchi ko'radigan holat: sahifalar butun kenglikda, ustma-ust */
function Preview({ t }: { t: AdminQuickTestDetail }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Block flush>
        <List>
          <Row
            title="Oʻquvchi koʻradigan holatda ochish"
            icon={<Eye size={22} aria-hidden="true" />}
            onClick={() => setOpen(true)}
          />
        </List>
      </Block>
      <Sheet open={open} onClose={() => setOpen(false)} title="Oʻquvchi koʻradigan holat">
        {Array.from({ length: t.pageCount }, (_, i) => (
          <ProtectedImage key={i} path={pagePath(t, i + 1)} alt={`${i + 1}-sahifa`} />
        ))}
      </Sheet>
    </>
  );
}

/** Test fayli (T-336): PDF yoki rasmlar sahifa-sahifa yuklanadi; o'quvchi shu rasmlarni ko'radi */
export function PagesEditor({ t }: { t: AdminQuickTestDetail }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["quick", t.id] });

  const upload = async (files: File[]) => {
    setError(null);
    let n = 0;
    try {
      for await (const page of pagesOf(files)) {
        n++;
        setBusy(`${n}-sahifa yuklanmoqda…`);
        await api.upload(`/admin/quick-tests/${t.id}/pages`, page, "image/jpeg");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Faylni oʻqib boʻlmadi. Sahifalarni rasm qilib yuklang");
    } finally {
      setBusy(null);
      void refresh();
    }
  };
  const remove = async (n: number) => {
    await api.del(`/admin/quick-tests/${t.id}/pages/${n}`);
    void qc.removeQueries({ queryKey: ["image"] });
    void refresh();
  };

  return (
    <>
      <Block>
        <ol className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
          {Array.from({ length: t.pageCount }, (_, i) => (
            <Page key={`${i}-${t.pageCount}`} t={t} n={i + 1} onRemove={() => void remove(i + 1)} />
          ))}
          <li>
            <AddTile busy={!!busy} onFiles={(f) => void upload(f)} />
          </li>
        </ol>
        {busy && (
          <p className="mt-2 text-sub text-hint" aria-live="polite">
            {busy}
          </p>
        )}
        {error && (
          <p className="mt-2 text-sub text-danger" role="alert">
            {error}
          </p>
        )}
        <p className="mt-2 text-sub text-hint">
          PDF sahifalarga oʻzi boʻlinadi. Yangi sahifa oxiriga qoʻshiladi.
        </p>
      </Block>
      {t.pageCount > 0 && <Preview t={t} />}
    </>
  );
}
