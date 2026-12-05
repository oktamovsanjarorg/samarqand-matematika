import type { AdminGroupDetail } from "@samarqand/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ConfirmDelete } from "../ConfirmDelete";

/** Guruhni o'chirish (T-188, T-261, faqat ustoz): oqibatlari tasdiqdan oldin aytiladi */
export function DeleteGroup({ g }: { g: AdminGroupDetail }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return (
    <ConfirmDelete
      label="Guruhni oʻchirish"
      testId="delete-group"
      path={`/admin/groups/${g.id}`}
      final={false}
      warning={
        <>
          «{g.name}» oʻchiriladi.{" "}
          {g.students.length > 0 && `${g.students.length} ta oʻquvchi guruhsiz qoladi. `}
          Guruh oʻquvchilari va davomati bilan 30 kun axlat qutisida turadi, shu muddatda tiklash mumkin.
        </>
      }
      onDone={async () => {
        await Promise.all([
          qc.invalidateQueries({ queryKey: ["groups"] }),
          qc.invalidateQueries({ queryKey: ["students"] }),
          qc.invalidateQueries({ queryKey: ["trash"] }),
        ]);
        navigate("/groups", { replace: true });
      }}
    />
  );
}
