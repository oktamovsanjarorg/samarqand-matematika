import { STAFF_PERMISSION_LABELS, STAFF_PERMISSIONS, type StaffPermission } from "@samarqand/shared";
import { togglePermission } from "../../lib/permissions";

/** Yordamchi bo'limlarini belgilash (T-199): har biri nomi va qisqa izohi bilan */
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
    <fieldset className="space-y-1" data-testid="permission-picker">
      <legend className="text-sm font-semibold">{label}</legend>
      <div className="grid gap-1 sm:grid-cols-2">
        {STAFF_PERMISSIONS.map((p) => (
          <label key={p} className="tap flex min-h-11 cursor-pointer items-start gap-3 rounded-lg p-2">
            <input
              type="checkbox"
              checked={value.includes(p)}
              onChange={(e) => onChange(togglePermission(value, p, e.target.checked))}
              className="mt-0.5 h-5 w-5 shrink-0 accent-brand"
            />
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{STAFF_PERMISSION_LABELS[p].title}</span>
              <span className="block text-xs text-hint">{STAFF_PERMISSION_LABELS[p].hint}</span>
            </span>
          </label>
        ))}
      </div>
      {value.length === 0 && (
        <p className="text-xs text-hint">Hech biri belgilanmasa, faqat bosh sahifa va statistika ochiladi.</p>
      )}
    </fieldset>
  );
}

/** Ro'yxatda qisqa ko'rinish: berilgan bo'limlar nomlari */
export function permissionSummary(list: StaffPermission[]): string {
  if (list.length === STAFF_PERMISSIONS.length) return "Hamma boʻlimlar";
  if (!list.length) return "Faqat bosh sahifa";
  return list.map((p) => STAFF_PERMISSION_LABELS[p].title).join(", ");
}
