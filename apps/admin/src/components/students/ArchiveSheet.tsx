import { ARCHIVE_REASON_LABELS, ARCHIVE_REASONS, type ArchiveReason } from "@samarqand/shared";
import { Button, Chips, Note, Sheet } from "@samarqand/ui";
import { useState } from "react";
import { useArchive } from "../../lib/archive";

interface Target {
  id: string;
  name: string;
  /** Oxirgi 30 kunda darsga kelgani: adashib arxivlamaslik uchun ogohlantiriladi */
  came30?: number;
}

const REASONS = ARCHIVE_REASONS.map((value) => ({ value, label: ARCHIVE_REASON_LABELS[value] }));

function Body({
  students,
  onClose,
  onDone,
}: {
  students: Target[];
  onClose: () => void;
  onDone?: () => void;
}) {
  const [reason, setReason] = useState<ArchiveReason>("LEFT");
  const archive = useArchive();
  const attending = students.filter((s) => s.came30).length;
  const one = students.length === 1;
  const submit = () =>
    archive.mutate(
      { userIds: students.map((s) => s.id), reason },
      {
        onSuccess: () => {
          onClose();
          onDone?.();
        },
      },
    );
  return (
    <>
      <div>
        <p className="mb-1.5 text-sub font-semibold">Sababi</p>
        <Chips inBlock label="Arxivlash sababi" options={REASONS} value={reason} onChange={setReason} />
      </div>
      {attending > 0 && (
        <Note tone="warn">
          <b>{one ? "Bu oʻquvchi" : `Shulardan ${attending} nafari`} oxirgi 30 kunda darsga kelgan.</b>{" "}
          Rostdan ham ketganini tekshiring.
        </Note>
      )}
      <p data-testid="archive-ask">
        {one ? students[0]?.name : `${students.length} oʻquvchi`} guruhidan chiqadi: qarzdorlar, eslatmalar va
        oʻquvchilar sonida koʻrinmaydi, ilovadagi darslari yopiladi.
      </p>
      <p className="text-sub text-hint">
        Toʻlov tarixi va qarzi saqlanadi, xabar yuborilmaydi. Istalgan payt tiklasa boʻladi.
      </p>
      {archive.error && <p className="text-sub text-danger">{archive.error.message}</p>}
      <div className="flex flex-col gap-2">
        <Button wide onClick={submit} disabled={archive.isPending}>
          {one ? "Arxivlash" : `${students.length} oʻquvchini arxivlash`}
        </Button>
        <Button wide variant="secondary" onClick={onClose}>
          Bekor qilish
        </Button>
      </div>
    </>
  );
}

/** T-406 (BR-S14): arxivlash tasdig'i: sabab va nima bo'lishi. Bo'sh ro'yxat: yopiq */
export function ArchiveSheet(p: { students: Target[]; onClose: () => void; onDone?: () => void }) {
  return (
    <Sheet open={p.students.length > 0} onClose={p.onClose} title="Arxivlash" testId="archive-sheet">
      <Body {...p} />
    </Sheet>
  );
}
