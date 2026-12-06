import type { ParentApproveResult } from "@samarqand/shared";
import type { PickOutcome } from "./student-pick";

/** T-305: "Tasdiqlash" tugmasi natijasi. result null: API javob bermadi (tugma qoladi, qayta bosish mumkin) */
export function approveOutcome(result: ParentApproveResult | null): PickOutcome {
  if (!result) return { toast: "Xatolik. Birozdan keyin qayta bosing", note: null };
  switch (result.status) {
    case "done":
      return { toast: "Tasdiqlandi", note: `✅ Tasdiqlandi: ${result.parent} → ${result.student}` };
    case "already":
      return {
        toast: "Avval koʻrib chiqilgan",
        note:
          result.current === "APPROVED"
            ? `ℹ️ Avval tasdiqlangan: ${result.parent} → ${result.student}`
            : `ℹ️ Avval rad etilgan: ${result.parent} → ${result.student}`,
      };
    case "missing":
      return { toast: "Soʻrov topilmadi: oʻchirilgan boʻlishi mumkin", note: "ℹ️ Soʻrov endi yoʻq" };
    case "forbidden":
      return { toast: "Bu tugma faqat ustoz va yordamchi uchun", note: null };
  }
}
