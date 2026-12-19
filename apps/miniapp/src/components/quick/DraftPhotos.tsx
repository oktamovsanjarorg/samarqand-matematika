import { MAX_DRAFT_PHOTOS } from "@samarqand/shared";
import { Block } from "@samarqand/ui";
import { Camera, Images } from "lucide-react";
import { draftPhotoPath, type DraftPhotos as Draft } from "../../lib/draft-photos";
import { PhotoThumb } from "../weekly/SolutionPhotos";

const BTN =
  "tap flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-brand/40 px-3 text-sm font-semibold text-brand";

function Pickers({ busy, onPick }: { busy: boolean; onPick: (files: File[]) => void }) {
  const pick = (input: HTMLInputElement) => {
    const list = input.files ? Array.from(input.files) : [];
    input.value = "";
    if (list.length) onPick(list);
  };
  return (
    <div className="flex gap-2">
      <label className={BTN}>
        <Camera size={20} />
        Kamera
        <input
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          aria-label="Qoralamani suratga olish"
          disabled={busy}
          onChange={(e) => pick(e.target)}
        />
      </label>
      <label className={BTN}>
        <Images size={20} />
        Galereya
        <input
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          aria-label="Qoralamani galereyadan tanlash"
          disabled={busy}
          onChange={(e) => pick(e.target)}
        />
      </label>
    </div>
  );
}

/** T-404: testni yechgandagi qoralama (chernovik) rasmlari, kamera yoki galereyadan, bir nechta */
export function DraftPhotos({ draft, required }: { draft: Draft; required: boolean }) {
  const busy = draft.add.isPending;
  const error = draft.add.error ?? draft.remove.error;
  return (
    <Block title={`Qoralama (${draft.ids.length}/${MAX_DRAFT_PHOTOS})`}>
      <div className="space-y-3 px-4 pb-4" data-testid="draft-photos">
        <p className="text-sub text-hint">
          Testni yechgandagi qoralamangizni (chernovik) yuklang. Ustoz va AI yechim yoʻlingizni koʻradi.{" "}
          {required ? "Bu testda qoralama majburiy." : "Majburiy emas, lekin yuklash tavsiya etiladi."}
        </p>
        {draft.ids.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {draft.ids.map((id, i) => (
              <PhotoThumb
                key={id}
                id={id}
                n={i + 1}
                path={draftPhotoPath(id)}
                onRemove={() => draft.remove.mutate(id)}
              />
            ))}
          </div>
        )}
        {!draft.full && <Pickers busy={busy} onPick={(list) => draft.add.mutate(list)} />}
        {busy && <p className="text-sub text-hint">Yuklanmoqda…</p>}
        {error && (
          <p className="text-sub text-danger" role="alert">
            {error.message}
          </p>
        )}
      </div>
    </Block>
  );
}
