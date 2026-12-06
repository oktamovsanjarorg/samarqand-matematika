import { DOCX_TYPE, WORD_MAX_BYTES, type QuestionImportResult } from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Download, FileText, FileUp } from "lucide-react";
import { useState } from "react";
import { api } from "../lib/api";
import { downloadExcel } from "../lib/download";
import { TYPE_LABELS } from "../lib/questions";
import { TablePicker } from "./TablePicker";
import { MathText } from "./MathText";
import { Button } from "./ui";

/** Ustunlar namunasi: har tur uchun bitta qator (faqat format ko'rsatmasi, bazaga yozilmaydi) */
const TEMPLATE = [
  ["Tur", "Savol", "A", "B", "C", "D", "Javob", "Yechim", "Qiyinlik", "Teglar"],
  ["bitta", "$2+3$ nechaga teng?", "4", "5", "6", "", "B", "", "oson", "arifmetika"],
  ["bir nechta", "Qaysilari juft son?", "2", "3", "4", "", "A, C", "", "", ""],
  ["son", "$\\frac{1}{2}+\\frac{1}{4}$ ni hisoblang", "", "", "", "", "3/4", "", "", "kasrlar"],
  ["ifoda", "$2(x+1)$ ni soddalashtiring", "", "", "", "", "2x+2", "", "", ""],
  ["yozma", "$\\sqrt{2}$ irratsional ekanini isbotlang", "", "", "", "", "", "", "qiyin", ""],
];

function Preview({ r }: { r: QuestionImportResult }) {
  return (
    <div className="space-y-2" data-testid="import-preview">
      {r.errors.length > 0 && (
        <ul className="space-y-1 text-sm text-danger" role="alert">
          {r.errors.map((e) => (
            <li key={`${e.line}-${e.message}`}>
              {e.line}-qator: {e.message}
            </li>
          ))}
        </ul>
      )}
      <p className="text-sm font-semibold">{r.ready.length} ta savol tayyor</p>
      <ol className="space-y-1">
        {r.ready.map((q) => (
          <li key={q.line} className="rounded-lg border border-hint/15 p-2 text-sm">
            <MathText text={q.text} className="line-clamp-2" />
            <p className="text-xs text-hint">
              {q.line}-qator · {TYPE_LABELS[q.type]}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}

const importNote = (toTest: boolean) =>
  toTest
    ? "Savollar shu mavzuga qoralama boʻlib saqlanadi (mashqda koʻrinmaydi) va testga qoʻshiladi."
    : "Savollar qoralama boʻlib tushadi: koʻrib chiqib nashr qiling.";

function Saved({ count, toTest }: { count: number; toTest: boolean }) {
  return (
    <p className="text-sm font-semibold text-success" role="status">
      {count} ta savol qoralama sifatida qoʻshildi{toTest ? " va testga kiritildi" : ""}
    </p>
  );
}

/** T-026: Word (.docx) fayl: raqamlangan savollar, A) B) variantlar, «Javob:» qatori; formulalar saqlanadi */
function WordPick({ onFile }: { onFile: (f: File | null, error: string) => void }) {
  const [name, setName] = useState("");
  return (
    <div className="space-y-1 text-sm">
      <label className="tap inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-hint/40 px-4 font-semibold focus-within:ring-2 focus-within:ring-brand">
        <FileText size={16} /> {name || "Word (.docx) faylni tanlang"}
        <input
          type="file"
          accept=".docx"
          aria-label="Word fayl"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            setName(f?.name ?? "");
            onFile(f, f && f.size > WORD_MAX_BYTES ? "Fayl 5 MB dan katta" : "");
          }}
        />
      </label>
      <p className="text-xs text-hint">
        Word'da har savol «1.», «2.» bilan, variantlar «A)», «B)», javob «Javob: B» qatorida. Formulalar
        saqlanadi.
      </p>
    </div>
  );
}

type Source = { csv: string } | { docx: File } | null;

/** Manba (Excel matni yoki Word fayli), tekshirish va saqlash */
function useImport(topicId: string, onSaved?: (r: QuestionImportResult) => void) {
  const qc = useQueryClient();
  const [src, setSrc] = useState<Source>(null);
  const [tooBig, setTooBig] = useState("");
  const base = `/admin/topics/${topicId}/questions`;
  const send = (dryRun: boolean) =>
    src && "docx" in src
      ? api.upload<QuestionImportResult>(
          `${base}/import-word${dryRun ? "?dryRun=1" : ""}`,
          src.docx,
          DOCX_TYPE,
        )
      : api.post<QuestionImportResult>(`${base}/import`, { csv: src?.csv ?? "", dryRun });
  const check = useMutation({ mutationFn: () => send(true) });
  const save = useMutation({
    mutationFn: () => send(false),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: ["questions"] });
      onSaved?.(r);
    },
  });
  const pick = (next: Source, err = "") => {
    setSrc(next);
    setTooBig(err);
    check.reset();
    save.reset();
  };
  const ok = !!check.data && check.data.errors.length === 0 && check.data.ready.length > 0;
  return { src, pick, check, save, ok, error: check.error?.message ?? save.error?.message ?? tooBig };
}

/**
 * Excel (.xlsx yoki CSV) yoki Word (.docx, T-026) dan savollarni qoralama sifatida qo'shish (T-100).
 * onSaved: saqlangan savollar bilan (T-157: haftalik testga darhol qo'shiladi); open: yopilmagan holda
 */
export function QuestionImport(p: {
  topicId: string;
  onSaved?: (r: QuestionImportResult) => void;
  open?: boolean;
}) {
  const { src, pick, check, save, ok, error } = useImport(p.topicId, p.onSaved);
  return (
    <details className="card space-y-3" open={p.open || undefined}>
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
        <FileUp size={16} /> Excel yoki Word'dan import
      </summary>
      <p className="text-sm text-hint">
        Excel (.xlsx, .xls) yoki CSV fayl. Ustunlar: Tur, Savol, A–H variantlar, Javob, Yechim, Qiyinlik,
        Teglar. Faqat «Savol» majburiy. {importNote(!!p.onSaved)}
      </p>
      <Button variant="secondary" onClick={() => downloadExcel("Savollar namunasi", TEMPLATE)}>
        <Download size={16} /> Namuna fayl
      </Button>
      <TablePicker onText={(csv) => pick({ csv })} />
      <WordPick onFile={(f, err) => pick(f && !err ? { docx: f } : null, err)} />
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => check.mutate()} busy={check.isPending} disabled={!src}>
          Tekshirish
        </Button>
        <Button onClick={() => save.mutate()} busy={save.isPending} disabled={!ok || !!save.data}>
          {ok ? `${check.data?.ready.length ?? 0} ta savolni qoʻshish` : "Qoʻshish"}
        </Button>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      {save.data && <Saved count={save.data.created} toTest={!!p.onSaved} />}
      {check.data && !save.data && <Preview r={check.data} />}
    </details>
  );
}
