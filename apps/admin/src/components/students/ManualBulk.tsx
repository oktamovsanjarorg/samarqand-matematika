import { MANUAL_MAX_LINES, parseStudentLine, type StudentBulkResult } from "@samarqand/shared";
import { useMutation } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { api } from "../../lib/api";
import { Button } from "../ui";
import { field } from "./ManualFields";

type Bad = { line: number; text: string; reason: string };

/** T-297: yozayotganda tekshiruv: nechta qo'shiladi, qaysi qatorda xato (serverdagi bilan bir xil parser) */
export function checkLines(text: string): { ok: number; bad: Bad[] } {
  const lines = text
    .split(/\r?\n/)
    .map((t, i) => ({ line: i + 1, text: t.trim() }))
    .filter((l) => l.text)
    .slice(0, MANUAL_MAX_LINES);
  const bad: Bad[] = [];
  for (const l of lines) {
    const p = parseStudentLine(l.text);
    if ("error" in p) bad.push({ ...l, reason: p.error });
  }
  return { ok: lines.length - bad.length, bad };
}

function BadList({ rows }: { rows: Bad[] }) {
  if (!rows.length) return null;
  return (
    <ul className="space-y-0.5 text-sm text-danger">
      {rows.map((s) => (
        <li key={s.line}>
          {s.line}-qator «{s.text}»: {s.reason}
        </li>
      ))}
    </ul>
  );
}

/**
 * Ko'p o'quvchini ro'yxat bilan qo'shish (T-186, T-297): har qatorda "Ism Familiya" va xohlasa telefon.
 * Excel'dan nusxa (ustunlar tab bilan) va "1." kabi tartib raqami ham bo'ladi. Qo'shilmagan qatorlar
 * maydonda qoladi: tuzatib qayta yuborish mumkin
 */
export function ManualBulk({ groupId, onDone }: { groupId: string; onDone: () => Promise<unknown> }) {
  const [text, setText] = useState("");
  const check = useMemo(() => checkLines(text), [text]);
  const add = useMutation({
    mutationFn: () => api.post<StudentBulkResult>("/admin/students/bulk", { text, groupId: groupId || null }),
    onSuccess: (r) => {
      setText(r.skipped.map((s) => s.text).join("\n"));
      return onDone();
    },
  });
  return (
    <div className="space-y-2">
      <p className="text-sm text-hint">
        Har qatorga bitta oʻquvchi: ism familiya, xohlasangiz vergul bilan telefon. Excelʼdan ustunlarni
        nusxalab qoʻyish ham mumkin.
      </p>
      <textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (add.data) add.reset();
        }}
        rows={8}
        aria-label="Oʻquvchilar roʻyxati"
        placeholder={"Karimov Aziz, 90 123 45 67\nErgasheva Lola\nToshev Gʻulom, +998 93 765 43 21"}
        className={`${field} py-2`}
      />
      {text.trim() && !add.data && (
        <div className="space-y-1" data-testid="manual-check">
          <p className="text-sm">
            <b>{check.ok}</b> ta oʻquvchi qoʻshiladi
            {check.bad.length > 0 && (
              <span className="text-danger">, {check.bad.length} ta qatorda xato</span>
            )}
          </p>
          <BadList rows={check.bad} />
        </div>
      )}
      <Button onClick={() => add.mutate()} busy={add.isPending} disabled={!check.ok}>
        {check.ok ? `${check.ok} ta oʻquvchini qoʻshish` : "Qoʻshish"}
      </Button>
      {add.data && (
        <div className="space-y-1 text-sm" data-testid="manual-result">
          <p className="font-semibold text-success">{add.data.created.length} ta oʻquvchi qoʻshildi</p>
          {add.data.skipped.length > 0 && (
            <p className="text-hint">Qoʻshilmaganlari maydonda qoldi: tuzatib yana yuboring.</p>
          )}
          <BadList rows={add.data.skipped} />
        </div>
      )}
      {add.error && <p className="text-sm text-danger">{add.error.message}</p>}
    </div>
  );
}
