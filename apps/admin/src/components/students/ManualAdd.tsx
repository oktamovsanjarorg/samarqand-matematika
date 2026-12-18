import { ERROR_CODES, type AdminGroupRow, type StudentAddResult } from "@samarqand/shared";
import { Button, Chips, Field, Segment, Sheet } from "@samarqand/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { api, ApiError } from "../../lib/api";
import { activeGroups, byUsage, readGroupUsage } from "../../lib/groups";
import { ManualBulk } from "./ManualBulk";
import { PhoneTaken } from "./PhoneTaken";

function AddedList({ added }: { added: StudentAddResult[] }) {
  if (!added.length) return null;
  return (
    <ul className="space-y-0.5 text-sub text-success" data-testid="manual-added">
      {added.map((a) => (
        <li key={a.id} className="flex items-center gap-1">
          <Check size={14} /> {a.fullName} qoʻshildi
        </li>
      ))}
    </ul>
  );
}

/** Bittalab qo'shish (T-240): ism, telefon (ixtiyoriy). Guruh keyingisi uchun saqlanadi */
function OneForm({ groupId, onDone }: { groupId: string; onDone: () => Promise<unknown> }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [added, setAdded] = useState<StudentAddResult[]>([]);
  const nameRef = useRef<HTMLDivElement>(null);
  const focusName = () => nameRef.current?.querySelector("input")?.focus();
  const add = useMutation({
    mutationFn: () =>
      api.post<StudentAddResult>("/admin/students", {
        fullName: name,
        phone: phone || null,
        groupId: groupId || null,
      }),
    onSuccess: (r) => done(r),
  });
  const done = (r: StudentAddResult) => {
    add.reset();
    setAdded((a) => [r, ...a]);
    setName("");
    setPhone("");
    focusName();
    return onDone();
  };
  // T-247: raqam boshqa o'quvchida bor: xato o'rniga tanlov
  const taken = add.error instanceof ApiError && add.error.code === ERROR_CODES.PHONE_TAKEN;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) add.mutate();
  };
  return (
    <form onSubmit={submit} className="space-y-3">
      <div ref={nameRef}>
        <Field
          label="Ism familiya"
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Karimov Aziz"
        />
      </div>
      <Field
        label="Telefon (ixtiyoriy)"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        inputMode="tel"
        placeholder="90 123 45 67"
      />
      <Button type="submit" wide disabled={!name.trim() || add.isPending}>
        Qoʻshish
      </Button>
      {taken && (
        <PhoneTaken name={name} phone={phone} groupId={groupId} onAdded={done} onCancel={() => add.reset()} />
      )}
      {add.error && !taken && <p className="text-sub text-danger">{add.error.message}</p>}
      <AddedList added={added} />
      <p className="text-sub text-hint">Oʻquvchi botda shu raqamni ulashsa, oʻzi tanib olinadi.</p>
    </form>
  );
}

type Mode = "one" | "bulk";

/** Sheet ochilgandagina chiziladi: har ochilishda tanlangan guruhdan boshlanadi */
function AddBody({ groups, defaultGroup }: { groups: AdminGroupRow[]; defaultGroup: string }) {
  const [mode, setMode] = useState<Mode>("one");
  const [groupId, setGroupId] = useState(defaultGroup);
  const qc = useQueryClient();
  const refresh = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["students"] }),
      qc.invalidateQueries({ queryKey: ["groups"] }),
    ]);
  // T-297: ko'p tanlangan guruh oldinda
  const options = [
    ...byUsage(activeGroups(groups), readGroupUsage()).map((g) => ({ value: g.id, label: g.name })),
    { value: "", label: "Guruhsiz" },
  ];
  return (
    <>
      <Segment
        label="Qanday qoʻshiladi"
        value={mode}
        onChange={setMode}
        options={[
          { value: "one", label: "Bitta" },
          { value: "bulk", label: "Roʻyxat bilan" },
        ]}
      />
      <div>
        <p className="mb-1.5 text-sub font-semibold">Guruhi</p>
        <Chips inBlock label="Qoʻshiladigan guruh" options={options} value={groupId} onChange={setGroupId} />
      </div>
      {mode === "bulk" ? (
        <ManualBulk groupId={groupId} onDone={refresh} />
      ) : (
        <OneForm groupId={groupId} onDone={refresh} />
      )}
    </>
  );
}

/**
 * O'quvchi qo'shish (T-186, T-240, R-08): pastdan oyna, bittalab yoki ro'yxat bilan.
 * O'quvchi botga kirib shu raqamni ulashganda hisobi shu yozuvga bog'lanadi.
 */
export function ManualAdd(p: {
  open: boolean;
  onClose: () => void;
  groups: AdminGroupRow[];
  defaultGroup: string;
}) {
  return (
    <Sheet open={p.open} onClose={p.onClose} title="Oʻquvchi qoʻshish" testId="manual-add">
      <AddBody groups={p.groups} defaultGroup={p.defaultGroup} />
    </Sheet>
  );
}
