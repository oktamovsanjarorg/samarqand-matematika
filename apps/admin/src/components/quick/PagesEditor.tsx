import type { AdminQuickTestDetail } from "@samarqand/shared";
import { useQueryClient } from "@tanstack/react-query";
import { FileUp, Trash2 } from "lucide-react";
import { useState } from "react";
import { api } from "../../lib/api";
import { pagesOf } from "../../lib/quick-pages";
import { ProtectedImage } from "../ProtectedImage";

function DropZone(p: { busy: boolean; onFiles: (files: File[]) => void }) {
  return (
    <label className="tap flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-brand/30 bg-brand/5 p-4 text-center">
      <FileUp size={24} className="text-brand" />
      <span className="text-sm font-semibold">Test faylini tanlang</span>
      <span className="text-xs text-hint">PDF yoki rasmlar (bir nechta). Sahifalar oxiriga qoʻshiladi</span>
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

function PageThumbs({ t, onRemove }: { t: AdminQuickTestDetail; onRemove: (n: number) => void }) {
  return (
    <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {Array.from({ length: t.pageCount }, (_, i) => (
        <li key={`${i}-${t.pageCount}`} className="space-y-1" data-testid="quick-page">
          <ProtectedImage
            path={`/admin/quick-tests/${t.id}/pages/${i + 1}?v=${t.pageCount}`}
            alt={`${i + 1}-sahifa`}
          />
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold">{i + 1}-sahifa</span>
            <button
              type="button"
              onClick={() => onRemove(i + 1)}
              aria-label={`${i + 1}-sahifani oʻchirish`}
              className="tap p-2 text-hint"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </li>
      ))}
    </ol>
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
    <div className="space-y-3">
      <DropZone busy={!!busy} onFiles={(f) => void upload(f)} />
      {busy && (
        <p className="text-sm text-hint" aria-live="polite">
          {busy}
        </p>
      )}
      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
      {t.pageCount === 0 && !busy && <p className="text-sm text-hint">Hali sahifa yoʻq.</p>}
      <PageThumbs t={t} onRemove={(n) => void remove(n)} />
    </div>
  );
}
