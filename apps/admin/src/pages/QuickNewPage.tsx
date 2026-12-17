import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { BackLink } from "../components/BackNav";
import { BankForm } from "../components/quick/BankForm";
import { QuickForm } from "../components/quick/QuickForm";
import { Button } from "../components/ui";
import { api } from "../lib/api";
import { bodyOf, emptyDraft, type QuickDraft } from "../lib/quick";

/** Fayl testi: nom va savollar soni, keyin kalit va fayl (utest "3 daqiqada test") */
function FileForm() {
  const [d, setD] = useState<QuickDraft>(emptyDraft);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const create = useMutation({
    mutationFn: () => {
      const r = bodyOf(d);
      if ("error" in r) throw new Error(r.error);
      return api.post<{ id: string }>("/admin/quick-tests", r.body);
    },
    onSuccess: ({ id }) => {
      void qc.invalidateQueries({ queryKey: ["quick-tests"] });
      navigate(`/tests/${id}`);
    },
  });
  return (
    <div className="space-y-4">
      <QuickForm d={d} set={(p) => setD((prev) => ({ ...prev, ...p }))} />
      <Button onClick={() => create.mutate()} busy={create.isPending} disabled={d.title.trim().length < 2}>
        Davom etish: kalit va fayl
      </Button>
      {create.error && (
        <p className="text-sm text-danger" role="alert">
          {create.error.message}
        </p>
      )}
    </div>
  );
}

const SOURCES = [
  { id: "file", label: "Fayl va kalit" },
  { id: "bank", label: "Savollar bankidan" },
] as const;

/** Yangi test: fayl + kalit yoki savollar bankidan (T-343, `?from=bank`) */
export function QuickNewPage() {
  const [params, setParams] = useSearchParams();
  const bank = params.get("from") === "bank";
  return (
    <div className="space-y-4">
      <BackLink to="/tests" label="Testlar" />
      <h1 className="text-xl font-extrabold">Yangi test</h1>
      <div
        className="flex w-max max-w-full gap-1 rounded-xl bg-hint/10 p-1"
        role="tablist"
        aria-label="Test turi"
      >
        {SOURCES.map((x) => {
          const on = (x.id === "bank") === bank;
          return (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setParams(x.id === "bank" ? { from: "bank" } : {}, { replace: true })}
              className={`min-h-10 whitespace-nowrap rounded-lg px-3.5 text-sm font-bold ${on ? "bg-section shadow-sm" : "text-hint"}`}
            >
              {x.label}
            </button>
          );
        })}
      </div>
      {bank ? <BankForm /> : <FileForm />}
    </div>
  );
}
