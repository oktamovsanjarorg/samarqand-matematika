import { Download, FileText } from "lucide-react";
import type { ExportFormat } from "../lib/download";

const cls = "tap inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-link";

/**
 * Natijalarni yuklab olish tugmalari: Excel (.xlsx, T-076, T-154) va PDF (T-389). Ikkalasi ham bot orqali
 * xodimning Telegram chatiga ham boradi (Telegram ichida brauzer yuklab olishi ishlamaydi)
 */
export function ExportButton({ onExport }: { onExport: (format: ExportFormat) => void }) {
  return (
    <span className="inline-flex items-center">
      <button
        type="button"
        onClick={() => onExport("xlsx")}
        aria-label="Excelʼga yuklab olish"
        className={cls}
      >
        <Download size={16} /> Excel
      </button>
      <button
        type="button"
        onClick={() => onExport("pdf")}
        aria-label="PDF qilib yuklab olish"
        className={cls}
      >
        <FileText size={16} /> PDF
      </button>
    </span>
  );
}
