import type { AdminOfflineTestDetail } from "@samarqand/shared";
import { Copy, Image as ImageIcon } from "lucide-react";
import { useState } from "react";
import { downloadPng } from "../../lib/canvas";
import { postText, rankingImage, TOPS, type Top } from "../../lib/offline-image";
import { Button } from "../ui";

const TOP_LABEL: Record<Top, string> = { 10: "Top 10", 20: "Top 20", 0: "Hammasi" };

/**
 * T-266: kanal uchun reyting rasmi (PNG, familiya va ism bosh harfi) va tayyor post matni.
 * Rasm brauzerda chiziladi, serverga hech narsa yuborilmaydi
 */
export function ShareImages({ t }: { t: AdminOfflineTestDetail }) {
  const [top, setTop] = useState<Top>(10);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!t.rows.length) return null;
  const image = async () => {
    setBusy(true);
    setError(null);
    try {
      downloadPng(await rankingImage(t, top), `${t.title} ${TOP_LABEL[top]}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Rasm chizilmadi");
    } finally {
      setBusy(false);
    }
  };
  const copy = async () => {
    await navigator.clipboard.writeText(postText(t, top)).catch(() => setError("Nusxalab boʻlmadi"));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <section className="card space-y-3" data-testid="offline-share">
      <div>
        <h2 className="font-bold">Kanal uchun</h2>
        <p className="text-xs text-hint">Reyting rasmi va post matni: familiya va ism bosh harfi bilan</p>
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Nechtasi">
        {TOPS.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={top === n}
            onClick={() => setTop(n)}
            className={`min-h-9 rounded-full px-3 text-sm font-semibold ${top === n ? "bg-brand text-white" : "bg-section text-hint"}`}
          >
            {TOP_LABEL[n]}
          </button>
        ))}
      </div>
      <pre
        className="max-h-48 overflow-auto whitespace-pre-wrap rounded-xl bg-hint/5 p-3 text-xs"
        data-testid="post-text"
      >
        {postText(t, top)}
      </pre>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void image()} busy={busy}>
          <ImageIcon size={16} /> Rasmni yuklab olish
        </Button>
        <Button variant="secondary" onClick={() => void copy()}>
          <Copy size={16} /> {copied ? "Nusxalandi" : "Matnni nusxalash"}
        </Button>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
    </section>
  );
}
