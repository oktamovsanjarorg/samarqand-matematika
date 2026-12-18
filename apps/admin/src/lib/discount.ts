import { formatSum, type StudentDiscount } from "@samarqand/shared";

/** T-398: ro'yxatdagi kichik belgi: "−20%" yoki "−50 000 soʻm" */
export function discountText(d: StudentDiscount | null): string | null {
  if (!d) return null;
  if (d.pct !== null) return `−${d.pct}%`;
  return d.uzs ? `−${formatSum(d.uzs)} soʻm` : null;
}
