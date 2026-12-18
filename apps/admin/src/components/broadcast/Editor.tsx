import { BROADCAST_MAX, BROADCAST_PHOTO_MAX, compressImage, NAME_TAG } from "@samarqand/shared";
import { useMutation } from "@tanstack/react-query";
import { Bold, ImagePlus, Italic, UserRound, X, type LucideIcon } from "lucide-react";
import { useRef } from "react";
import { api } from "../../lib/api";
import { Button } from "../ui";
import { TEMPLATES, wrap, type Draft } from "./draft";

type Change = (d: Draft) => void;

function Tool({ Icon, label, onClick }: { Icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="tap flex min-h-[38px] items-center gap-1 rounded-full bg-soft px-[13px] text-sub font-semibold"
    >
      <Icon size={16} aria-hidden="true" /> {label}
    </button>
  );
}

/** Rasm: siqilib yuklanadi, e'longa fayl nomi biriktiriladi */
function PhotoPick({ d, onChange }: { d: Draft; onChange: Change }) {
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(d);
  latest.current = d;
  const up = useMutation({
    mutationFn: async (file: File) => {
      const blob = await compressImage(file);
      return api.upload<{ photo: string }>("/admin/broadcast/photo", blob, blob.type || "image/jpeg");
    },
    onSuccess: (r) => onChange({ ...latest.current, photo: r.photo }),
  });
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        aria-label="Eʼlon rasmi"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) up.mutate(file);
          e.target.value = "";
        }}
      />
      <Button variant="secondary" busy={up.isPending} onClick={() => input.current?.click()}>
        <ImagePlus size={16} aria-hidden="true" /> {d.photo ? "Rasmni almashtirish" : "Rasm qoʻshish"}
      </Button>
      {d.photo && (
        <Button variant="ghost" onClick={() => onChange({ ...d, photo: null })}>
          <X size={16} aria-hidden="true" /> Rasmni olib tashlash
        </Button>
      )}
      {up.error && <p className="w-full text-sm text-danger">{up.error.message}</p>}
    </>
  );
}

function Templates({ d, onChange }: { d: Draft; onChange: Change }) {
  if (d.text.trim()) return null;
  return (
    <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Tayyor matnlar">
      {TEMPLATES.map((t) => (
        <Button
          key={t.title}
          variant="secondary"
          className="shrink-0"
          onClick={() => onChange({ ...d, text: t.text })}
        >
          {t.title}
        </Button>
      ))}
    </div>
  );
}

export const maxOf = (d: Draft) => (d.photo ? BROADCAST_PHOTO_MAX : BROADCAST_MAX);

/** E'lon matni (T-363): qalin, kursiv, ism, rasm va tayyor matnlar */
export function Editor({ d, onChange }: { d: Draft; onChange: Change }) {
  const box = useRef<HTMLTextAreaElement>(null);
  const max = maxOf(d);
  const put = (edit: (from: number, to: number) => { text: string; from: number; to: number }) => {
    const el = box.current;
    if (!el) return;
    const r = edit(el.selectionStart, el.selectionEnd);
    onChange({ ...d, text: r.text });
    // React matnni yozgandan keyin tanlov joyiga qaytadi
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(r.from, r.to);
    });
  };
  const addName = () =>
    put((from, to) => {
      const end = from + NAME_TAG.length;
      return { text: d.text.slice(0, from) + NAME_TAG + d.text.slice(to), from: end, to: end };
    });
  return (
    <div className="space-y-2">
      <Templates d={d} onChange={onChange} />
      <label className="block space-y-1">
        <span className="text-sm font-semibold">Eʼlon matni</span>
        <textarea
          ref={box}
          value={d.text}
          onChange={(e) => onChange({ ...d, text: e.target.value })}
          maxLength={BROADCAST_MAX}
          rows={6}
          placeholder="Masalan: Ertaga dars soat 15:00 da boshlanadi"
          className="w-full rounded-ctl border border-field bg-section p-3 text-base outline-none focus:border-link"
        />
        <span
          className={`block text-right text-xs ${d.text.length > max ? "font-semibold text-danger" : "text-hint"}`}
        >
          {d.photo && "Rasm bilan: "}
          {d.text.length}/{max}
        </span>
      </label>
      <div className="flex flex-wrap gap-2">
        <Tool Icon={Bold} label="Qalin" onClick={() => put((a, b) => wrap(d.text, a, b, "**"))} />
        <Tool Icon={Italic} label="Kursiv" onClick={() => put((a, b) => wrap(d.text, a, b, "__"))} />
        <Tool Icon={UserRound} label="Ismi" onClick={addName} />
        <PhotoPick d={d} onChange={onChange} />
      </div>
    </div>
  );
}
