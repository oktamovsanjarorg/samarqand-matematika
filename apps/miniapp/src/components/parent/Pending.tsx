import type { ChildView } from "@samarqand/shared";
import { Block, List, Row } from "@samarqand/ui";
import { ChevronRight, MessageCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Truss } from "./Truss";

function AskTeacher() {
  const navigate = useNavigate();
  return (
    <Block flush>
      <List>
        <Row
          icon={<MessageCircle size={20} aria-hidden />}
          title="Ustozga yozish"
          sub="Tezroq tasdiqlashini soʻrash"
          value={<ChevronRight size={18} className="text-hint" aria-hidden />}
          onClick={() => navigate("/messages")}
        />
      </List>
    </Block>
  );
}

/** Hali birorta farzand tasdiqlanmagan: nima bo'layotgani va ustozga yozish yo'li */
export function PendingScreen({ rows }: { rows: ChildView[] }) {
  return (
    <>
      <div
        className="flex flex-col items-center gap-2.5 px-8 pb-2.5 pt-10 text-center"
        data-testid="child-pending"
      >
        <Truss width={96} className="text-brand" />
        <h1 className="text-title">Soʻrovingiz ustozda</h1>
        {rows.map((c) => (
          <p key={c.studentId} className="text-hint">
            {c.name}ning ota-onasi sifatida ulanasiz. Ustoz tasdiqlagach bot xabar beradi.
          </p>
        ))}
      </div>
      <AskTeacher />
    </>
  );
}

/** Tasdiqlangan farzand yonida yana bittasi kutilayotgan bo'lsa: qisqa eslatma */
export function PendingNote({ child }: { child: ChildView }) {
  return (
    <Block title={child.name} testId="child-pending">
      <p className="text-hint">
        Ulanish soʻrovi ustoz tasdigʻini kutmoqda. Tasdiqlangach natijalar shu yerda chiqadi.
      </p>
    </Block>
  );
}
