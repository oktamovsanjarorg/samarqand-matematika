import type { AdminStudentRow } from "@samarqand/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ConfirmDelete } from "../ConfirmDelete";

/** O'quvchini o'chirish (T-201, BR-S08, faqat ustoz): oqibatlari tasdiqdan oldin aytiladi */
export function DeleteStudent({ s }: { s: AdminStudentRow }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return (
    <ConfirmDelete
      label="Oʻquvchini oʻchirish"
      testId="delete-student"
      path={`/admin/students/${s.id}`}
      warning={
        <>
          «{s.fullName ?? s.telegramName}» butunlay oʻchiriladi: test natijalari, toʻlov cheklari, obunasi,
          davomati va ota-ona ulanishlari ham oʻchadi. Offline test natijalari ismsiz saqlanadi. Faqat ilovaga
          kirishini yopish kerak boʻlsa, bloklang.
        </>
      }
      onDone={async () => {
        qc.removeQueries({ queryKey: ["student", s.id] });
        await qc.invalidateQueries({ queryKey: ["students"] });
        navigate("/students", { replace: true });
      }}
    />
  );
}
