import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { apiBlob } from "../../lib/api";
import { useAuth } from "../../store/auth";
import { ImageViewer } from "../ImageViewer";

/** Sahifa rasmi va suvli belgi: rasm tarqatilsa kimdan chiqqani ko'rinadi (kattalashganda ham) */
function Marked({ url, alt, mark }: { url: string; alt: string; mark: string }) {
  return (
    <span className="relative block bg-white">
      <img src={url} alt={alt} className="block w-full select-none" draggable={false} />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 flex items-center justify-center text-2xl font-bold text-black/10 [transform:rotate(-30deg)]"
      >
        {mark}
      </span>
    </span>
  );
}

function Page({ testId, n, mark }: { testId: string; n: number; mark: string }) {
  const blob = useQuery({
    queryKey: ["quick-page", testId, n],
    queryFn: () => apiBlob(`/quick-tests/${testId}/pages/${n}`),
    staleTime: Infinity,
  });
  const [url, setUrl] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!blob.data) return;
    const u = URL.createObjectURL(blob.data);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob.data]);
  if (blob.isError) return <p className="card text-sm text-danger">{n}-sahifani yuklab boʻlmadi</p>;
  if (!url) return <div className="skeleton h-96" aria-busy="true" />;
  return (
    <figure className="relative overflow-hidden rounded-xl bg-white">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${n}-sahifani kattalashtirish`}
        className="block w-full"
      >
        <Marked url={url} alt={`${n}-sahifa`} mark={mark} />
      </button>
      <figcaption className="absolute bottom-1 right-2 rounded bg-black/50 px-1.5 text-xs text-white">
        {n}
      </figcaption>
      {open && (
        <ImageViewer title={`${n}-sahifa`} onClose={() => setOpen(false)}>
          <Marked url={url} alt="" mark={mark} />
        </ImageViewer>
      )}
    </figure>
  );
}

/** Test fayli: sahifalar ketma-ket, bosilsa to'liq ekranda kattalashtiriladi (T-356) */
export function PagesViewer({ testId, count }: { testId: string; count: number }) {
  const user = useAuth((s) => s.user);
  const mark = [user?.firstName, user?.lastName].filter(Boolean).join(" ");
  if (!count) return <p className="px-4 text-sub text-hint">Test fayli yoʻq: savollarni ustozdan oling</p>;
  return (
    <div
      className="mx-4 max-h-[42vh] space-y-3 overflow-y-auto overscroll-contain rounded-ctl border border-line bg-section md:mx-0"
      data-testid="quick-pages"
      role="region"
      aria-label="Test fayli"
      tabIndex={0}
    >
      {Array.from({ length: count }, (_, i) => (
        <Page key={i} testId={testId} n={i + 1} mark={mark} />
      ))}
      <p className="pb-2 text-center text-cap text-hint">Kattalashtirish uchun sahifani bosing</p>
    </div>
  );
}
