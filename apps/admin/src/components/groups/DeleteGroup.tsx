import type { AdminGroupDetail } from "@samarqand/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ConfirmDelete } from "../ConfirmDelete";

/** Guruhni o'chirish (T-188, faqat ustoz): oqibatlari tasdiqdan oldin aytiladi */
export function DeleteGroup({ g }: { g: AdminGroupDetail }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  return (
    <ConfirmDelete
      label="Guruhni oʻchirish"
      testId="delete-group"
      path={`/admin/groups/${g.id}`}
      warning={
        <>
          «{g.name}» oʻchiriladi.{" "}
          {g.students.length > 0 && `${g.students.length} ta oʻquvchi guruhsiz (online) boʻlib qoladi. `}
          Guruh davomati tarixi ham oʻchadi. Offline test natijalari saqlanadi.
        </>
      }
      onDone={async () => {
        await Promise.all([
          qc.invalidateQueries({ queryKey: ["groups"] }),
          qc.invalidateQueries({ queryKey: ["students"] }),
        ]);
        navigate("/groups", { replace: true });
      }}
    />
  );
}
