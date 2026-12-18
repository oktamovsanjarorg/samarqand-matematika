import type { ChildResultRow } from "@samarqand/shared";
import { Row } from "@samarqand/ui";
import { ChevronRight, FileCheck, Smartphone } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { scoreText } from "./results";

/** Bitta test qatori. Qog'ozda yozilgani (offline) javob varaqasini ochadi */
export function TestRow({ r, sub }: { r: ChildResultRow; sub: string }) {
  const navigate = useNavigate();
  const paper = r.kind === "offline";
  const Icon = paper ? FileCheck : Smartphone;
  return (
    <Row
      testId={r.kind === "mock" ? "child-mock" : "child-test"}
      icon={<Icon size={20} aria-hidden />}
      title={r.title}
      sub={sub}
      value={
        <span className="flex items-center gap-1 tabular-nums">
          {scoreText(r)}
          {paper && <ChevronRight size={18} className="text-hint" aria-hidden />}
        </span>
      }
      onClick={paper ? () => navigate(`/offline/${r.key.slice("offline-".length)}`) : undefined}
    />
  );
}
