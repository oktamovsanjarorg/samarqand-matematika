import { TRASH_DAYS, type AdminStudentRow } from "@samarqand/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ConfirmDelete } from "../ConfirmDelete";

/** O'quvchini o'chirish (T-201, BR-S08, faqat ustoz): oqibatlari tasdiqdan oldin aytiladi; T-262: axlat qutisiga */
export function DeleteStudent({ s }: { s: AdminStudentRow }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return (
    <ConfirmDelete
      label="Oʻquvchini oʻchirish"
      testId="delete-student"
      path={`/admin/students/${s.id}`}
      final={false}
      warning={
        <>
          «{s.fullName ?? s.telegramName}» test natijalari, toʻlovlari, davomati va ota-ona ulanishlari bilan
          axlat qutisiga tushadi: {TRASH_DAYS} kun ichida tiklash mumkin, keyin butunlay oʻchadi. Faqat
          ilovaga kirishini yopish kerak boʻlsa, bloklang.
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
