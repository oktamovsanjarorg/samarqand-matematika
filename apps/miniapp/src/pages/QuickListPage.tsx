import { Block } from "@samarqand/ui";
import { QuickRow } from "../components/quick/QuickRow";
import { EmptyState, ErrorState, TestSkeleton } from "../components/states";
import { useBackButton } from "../hooks/useBackButton";
import { useQuickList } from "../lib/quick";

/** Ustoz yuborgan testlar (fayl + javob varaqasi) */
export function QuickListPage() {
  useBackButton("/");
  const list = useQuickList();
  if (list.error) return <ErrorState message={list.error.message} onRetry={() => list.refetch()} />;
  if (!list.data) return <TestSkeleton />;
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-extrabold">Testlar</h1>
      {list.data.length === 0 && (
        <EmptyState title="Hozircha test yoʻq" hint="Ustoz test yuborsa botda xabar keladi" />
      )}
      {list.data.length > 0 && (
        <Block flush>
          {list.data.map((t) => (
            <QuickRow key={t.id} t={t} />
          ))}
        </Block>
      )}
    </div>
  );
}
