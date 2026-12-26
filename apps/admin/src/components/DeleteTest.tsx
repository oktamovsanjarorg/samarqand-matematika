import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { ConfirmDelete } from "./ConfirmDelete";

const KINDS = {
  weekly: { api: "/admin/weekly", list: "/tests", key: "weekly", label: "Testni oʻchirish" },
  mock: { api: "/admin/mocks", list: "/tests", key: "mocks", label: "Mockni oʻchirish" },
} as const;

/**
 * Haftalik test yoki mockni o'chirish (T-206). Kimdir boshlagan bo'lsa server 409 qaytaradi
 * ("nashrdan oling"), xabar shu yerda chiqadi (BR-W09).
 */
export function DeleteTest({ kind, t }: { kind: keyof typeof KINDS; t: { id: string; title: string } }) {
  const k = KINDS[kind];
  const qc = useQueryClient();
  const navigate = useNavigate();
  return (
    <section className="card">
      <ConfirmDelete
        label={k.label}
        testId="delete-test"
        path={`${k.api}/${t.id}`}
        warning={
          <>
            «{t.title}» axlat qutisiga tushadi, savollar bankda qoladi. Uni ishlaganlar boʻlsa oʻchirilmaydi:
            nashrdan oling.
          </>
        }
        onDone={async () => {
          qc.removeQueries({ queryKey: [k.key, t.id] });
          await qc.invalidateQueries({ queryKey: [k.key] });
          navigate(k.list, { replace: true });
        }}
      />
    </section>
  );
}
