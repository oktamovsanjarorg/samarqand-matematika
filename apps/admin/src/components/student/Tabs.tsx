export type StudentTab = "overview" | "results" | "attendance" | "billing" | "family";

/** Bo'limlar (T-299, R-08 panel-08): beshta; ota-ona va sozlash bitta "Oila"da */
export const STUDENT_TABS: { value: StudentTab; label: string }[] = [
  { value: "overview", label: "Umumiy" },
  { value: "results", label: "Natija" },
  { value: "attendance", label: "Davomat" },
  { value: "billing", label: "Toʻlov" },
  { value: "family", label: "Oila" },
];

/** Eski havolalar (?tab=parents, ?tab=settings) "Oila"ga o'tadi */
export function tabOf(asked: string | null): StudentTab {
  if (asked === "parents" || asked === "settings") return "family";
  return STUDENT_TABS.find((t) => t.value === asked)?.value ?? "overview";
}
