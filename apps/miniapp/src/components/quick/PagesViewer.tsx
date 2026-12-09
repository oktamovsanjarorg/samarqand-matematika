import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { apiBlob } from "../../lib/api";
import { useAuth } from "../../store/auth";

function Page({ testId, n, mark }: { testId: string; n: number; mark: string }) {
  const blob = useQuery({
    queryKey: ["quick-page", testId, n],
    queryFn: () => apiBlob(`/quick-tests/${testId}/pages/${n}`),
    staleTime: Infinity,
  });
  const [url, setUrl] = useState<string | null>(null);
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
      <img src={url} alt={`${n}-sahifa`} className="block w-full select-none" draggable={false} />
      {/* Suvli belgi: rasm tarqatilsa kimdan chiqqani ko'rinadi */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 flex items-center justify-center text-2xl font-bold text-black/10 [transform:rotate(-30deg)]"
      >
        {mark}
      </span>
      <figcaption className="absolute bottom-1 right-2 rounded bg-black/50 px-1.5 text-xs text-white">
        {n}
      </figcaption>
    </figure>
  );
}

/** Test fayli: sahifalar ketma-ket, telefonda barmoq bilan kattalashtiriladi */
export function PagesViewer({ testId, count }: { testId: string; count: number }) {
  const user = useAuth((s) => s.user);
  const mark = [user?.firstName, user?.lastName].filter(Boolean).join(" ");
  if (!count) return <p className="card text-sm text-hint">Test fayli yoʻq: savollarni ustozdan oling</p>;
  return (
    <div className="space-y-3" data-testid="quick-pages">
      {Array.from({ length: count }, (_, i) => (
        <Page key={i} testId={testId} n={i + 1} mark={mark} />
      ))}
    </div>
  );
}
