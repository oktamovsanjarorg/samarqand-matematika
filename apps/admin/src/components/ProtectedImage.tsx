import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { ImageViewer } from "./ImageViewer";

/** Himoyalangan rasm (chek, yechim): token bilan olinadi, blob URL; bosilsa to'liq ekranda (T-356) */
export function ProtectedImage({ path, alt }: { path: string; alt: string }) {
  const blob = useQuery({ queryKey: ["image", path], queryFn: () => api.blob(path), staleTime: Infinity });
  const [url, setUrl] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  useEffect(() => {
    if (!blob.data) return;
    const u = URL.createObjectURL(blob.data);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob.data]);

  if (blob.isError) return <p className="text-sm text-danger">Rasmni yuklab boʻlmadi</p>;
  if (!url) return <div className="skeleton h-40 w-32" aria-busy="true" />;
  return (
    <>
      <button
        type="button"
        onClick={() => setFull(true)}
        aria-label={`${alt}: kattalashtirish`}
        className="block"
      >
        <img
          src={url}
          alt={alt}
          className="h-40 w-32 rounded-xl border border-hint/25 bg-hint/5 object-cover"
        />
      </button>
      {full && (
        <ImageViewer title={alt} onClose={() => setFull(false)}>
          <img src={url} alt="" className="block w-full" />
        </ImageViewer>
      )}
    </>
  );
}
