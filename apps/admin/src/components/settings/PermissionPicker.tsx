import { STAFF_PERMISSION_LABELS, STAFF_PERMISSIONS, type StaffPermission } from "@samarqand/shared";
import { paymentsState, setPayments, togglePermission } from "../../lib/permissions";

/** Belgilanadigan bo'limlar: CASH alohida belgi emas, "To'lovlar" ichidagi "yashirish" tanlovi (t1218) */
const SECTIONS = STAFF_PERMISSIONS.filter((p) => p !== "CASH");

function Check(p: { checked: boolean; onChange: (on: boolean) => void; title: string; hint: string }) {
  return (
    <label className="tap flex min-h-row cursor-pointer items-start gap-3 px-4 py-2.5">
      <input
        type="checkbox"
        checked={p.checked}
        onChange={(e) => p.onChange(e.target.checked)}
        className="mt-0.5 h-5 w-5 shrink-0 accent-brand"
      />
      <span className="min-w-0">
        <span className="block font-[550] leading-snug">{p.title}</span>
        <span className="block text-sub text-hint">{p.hint}</span>
      </span>
    </label>
  );
}

/** t1218: to'lov bo'limi va ichida "statistikani yashirish" (faqat naqd qabul qiladi, pulni ko'rmaydi) */
function PaymentsCheck({
  value,
  onChange,
}: {
  value: StaffPermission[];
  onChange: (v: StaffPermission[]) => void;
}) {
  const s = paymentsState(value);
  return (
    <div>
      <Check
        checked={s.on}
        onChange={(on) => onChange(setPayments(value, on, s.hidden))}
        {...STAFF_PERMISSION_LABELS.PAYMENTS}
      />
      {s.on && (
        <div className="ml-9 border-l border-line">
          <Check
            checked={s.hidden}
            onChange={(hidden) => onChange(setPayments(value, true, hidden))}
            title="Toʻlov statistikasini yashirish"
            hint="Faqat naqd qabul qiladi: tushum, cheklar va qarzdorlar koʻrinmaydi"
          />
        </div>
      )}
    </div>
  );
}

/** Yordamchi bo'limlarini belgilash (T-199): qator-qator, har biri nomi va qisqa izohi bilan */
export function PermissionPicker({
  value,
  onChange,
  label = "Huquqlar",
}: {
  value: StaffPermission[];
  onChange: (next: StaffPermission[]) => void;
  label?: string;
}) {
  return (
    <fieldset data-testid="permission-picker">
      <legend className="sr-only">{label}</legend>
      <div className="flex flex-col divide-y divide-line">
        {SECTIONS.map((p) =>
          p === "PAYMENTS" ? (
            <PaymentsCheck key={p} value={value} onChange={onChange} />
          ) : (
            <Check
              key={p}
              checked={value.includes(p)}
              onChange={(on) => onChange(togglePermission(value, p, on))}
              {...STAFF_PERMISSION_LABELS[p]}
            />
          ),
        )}
      </div>
      {value.length === 0 && (
        <p className="px-4 py-2.5 text-sub text-hint">
          Hech biri belgilanmasa, faqat bosh sahifa va statistika ochiladi.
        </p>
      )}
    </fieldset>
  );
}

/** Ro'yxatda qisqa ko'rinish: berilgan bo'limlar nomlari (to'liq to'lov huquqida CASH alohida aytilmaydi) */
export function permissionSummary(list: StaffPermission[]): string {
  if (SECTIONS.every((p) => list.includes(p))) return "Hamma boʻlimlar";
  if (!list.length) return "Faqat bosh sahifa";
  const shown = list.includes("PAYMENTS") ? list.filter((p) => p !== "CASH") : list;
  return shown.map((p) => STAFF_PERMISSION_LABELS[p].title).join(", ");
}
