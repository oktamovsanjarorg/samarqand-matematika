import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { BackLink } from "../components/BackNav";
import { QuickForm } from "../components/quick/QuickForm";
import { Button } from "../components/ui";
import { api } from "../lib/api";
import { bodyOf, emptyDraft, type QuickDraft } from "../lib/quick";

/** Yangi test: nom va savollar soni, keyin kalit va fayl (utest "3 daqiqada test") */
export function QuickNewPage() {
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
      <BackLink to="/tests" label="Testlar" />
      <h1 className="text-xl font-extrabold">Yangi test</h1>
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
