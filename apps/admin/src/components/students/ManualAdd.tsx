import { ERROR_CODES, type AdminGroupRow, type StudentAddResult } from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, UserPlus } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { api, ApiError } from "../../lib/api";
import { Button } from "../ui";
import { ManualBulk } from "./ManualBulk";
import { field, GroupSelect } from "./ManualFields";
import { PhoneTaken } from "./PhoneTaken";

function AddedList({ added }: { added: StudentAddResult[] }) {
  if (!added.length) return null;
  return (
    <ul className="space-y-0.5 text-sm text-success" data-testid="manual-added">
      {added.map((a) => (
        <li key={a.id} className="flex items-center gap-1">
          <Check size={14} /> {a.fullName} qoʻshildi
        </li>
      ))}
    </ul>
  );
}

function PhoneField(p: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="block space-y-1 text-sm font-semibold">
      <span>Telefon (ixtiyoriy)</span>
      <input
        value={p.value}
        onChange={(e) => p.onChange(e.target.value)}
        inputMode="tel"
        placeholder="90 123 45 67"
        className={`${field} font-normal`}
      />
    </label>
  );
}

/** Bittalab qo'shish (T-240): ism, telefon (ixtiyoriy), guruh. Guruh keyingisi uchun saqlanadi */
function OneForm({ groupId, onDone }: { groupId: string; onDone: () => Promise<unknown> }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [added, setAdded] = useState<StudentAddResult[]>([]);
  const nameRef = useRef<HTMLInputElement>(null);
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
    nameRef.current?.focus();
    return onDone();
  };
  // T-247: raqam boshqa o'quvchida bor: xato o'rniga tanlov
  const taken = add.error instanceof ApiError && add.error.code === ERROR_CODES.PHONE_TAKEN;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) add.mutate();
  };
  return (
    <form onSubmit={submit} className="space-y-2">
      <label className="block space-y-1 text-sm font-semibold">
        <span>Ism familiya</span>
        <input
          ref={nameRef}
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Karimov Aziz"
          className={`${field} font-normal`}
        />
      </label>
      <PhoneField value={phone} onChange={setPhone} />
      <Button type="submit" busy={add.isPending} disabled={!name.trim()}>
        Qoʻshish
      </Button>
      {taken && (
        <PhoneTaken name={name} phone={phone} groupId={groupId} onAdded={done} onCancel={() => add.reset()} />
      )}
      {add.error && !taken && <p className="text-sm text-danger">{add.error.message}</p>}
      <AddedList added={added} />
    </form>
  );
}

/**
 * O'quvchi qo'shish (T-186, T-240): odatda bittalab oddiy forma; ko'pini ro'yxat bilan ham bo'ladi.
 * O'quvchi botga kirib shu raqamni ulashganda hisobi shu yozuvga bog'lanadi.
 */
export function ManualAdd(p: { groups: AdminGroupRow[]; defaultGroup?: string; startOpen?: boolean }) {
  const { groups, defaultGroup = "" } = p;
  // T-274: bosh sahifadagi "O'quvchi qo'shish" (?add=1) forma ochiq holda keladi
  const [open, setOpen] = useState(p.startOpen ?? false);
  const [bulk, setBulk] = useState(false);
  const [groupId, setGroupId] = useState(defaultGroup);
  const qc = useQueryClient();
  const refresh = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["students"] }),
      qc.invalidateQueries({ queryKey: ["groups"] }),
    ]);
  if (!open)
    return (
      <Button
        variant="secondary"
        onClick={() => {
          setGroupId(defaultGroup);
          setOpen(true);
        }}
      >
        <UserPlus size={16} /> Oʻquvchi qoʻshish
      </Button>
    );
  return (
    <section className="card space-y-3" data-testid="manual-add">
      <h2 className="font-extrabold">Oʻquvchi qoʻshish</h2>
      <GroupSelect groups={groups} value={groupId} onChange={setGroupId} />
      {bulk ? (
        <ManualBulk groupId={groupId} onDone={refresh} />
      ) : (
        <OneForm groupId={groupId} onDone={refresh} />
      )}
      <div className="flex flex-wrap gap-2 border-t border-hint/15 pt-2">
        <Button variant="ghost" onClick={() => setBulk(!bulk)}>
          {bulk ? "Bittalab qoʻshish" : "Roʻyxat bilan qoʻshish"}
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Yopish
        </Button>
      </div>
    </section>
  );
}
