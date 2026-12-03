import type { StudentBulkResult } from "@samarqand/shared";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../lib/api";
import { Button } from "../ui";
import { field } from "./ManualFields";

function Result({ r }: { r: StudentBulkResult }) {
  return (
    <div className="space-y-1 text-sm" data-testid="manual-result">
      <p className="font-semibold text-success">{r.created.length} ta oʻquvchi qoʻshildi</p>
      {r.skipped.length > 0 && (
        <ul className="space-y-0.5 text-danger">
          {r.skipped.map((s) => (
            <li key={s.line}>
              {s.line}-qator «{s.text}»: {s.reason}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Ko'p o'quvchini ro'yxat bilan qo'shish (T-186): har qatorda "Ism Familiya, telefon" */
export function ManualBulk({ groupId, onDone }: { groupId: string; onDone: () => Promise<unknown> }) {
  const [text, setText] = useState("");
  const add = useMutation({
    mutationFn: () => api.post<StudentBulkResult>("/admin/students/bulk", { text, groupId: groupId || null }),
    onSuccess: (r) => {
      if (!r.skipped.length) setText("");
      return onDone();
    },
  });
  return (
    <div className="space-y-2">
      <p className="text-xs text-hint">Har qatorga bitta oʻquvchi: «Ism Familiya, telefon».</p>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={5}
        aria-label="Oʻquvchilar roʻyxati"
        placeholder={"Karimov Aziz, 90 123 45 67\nErgasheva Lola, +998 93 765 43 21"}
        className={`${field} py-2`}
      />
      <Button onClick={() => add.mutate()} busy={add.isPending} disabled={!text.trim()}>
        Qoʻshish
      </Button>
      {add.data && <Result r={add.data} />}
      {add.error && <p className="text-sm text-danger">{add.error.message}</p>}
    </div>
  );
}
