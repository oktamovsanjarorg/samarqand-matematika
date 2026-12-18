import type { AdminMockRow, AdminQuickTestRow, AdminWeeklyRow } from "@samarqand/shared";
import { Block, EmptyState, ErrorState, List, Tag } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { FileSpreadsheet, Smartphone } from "lucide-react";
import { api } from "../../lib/api";
import { useOfflineTests } from "../../lib/offline";
import { usePermissions } from "../../lib/permissions";
import { LinkRow } from "../today/LinkRow";
import { SkeletonList } from "../ui";
import {
  inSection,
  mockRow,
  offlineRow,
  quickRow,
  SECTION_TITLES,
  weeklyRow,
  type TestRow,
} from "./test-rows";

function useList<T>(key: string, path: string, enabled: boolean) {
  return useQuery({ queryKey: [key], queryFn: () => api.get<T[]>(path), enabled });
}

/** To'rt xil testni bitta ro'yxatga yig'adi; yordamchida huquqi yo'q manba so'ralmaydi */
function useTestRows() {
  const perms = usePermissions();
  const app = perms.includes("TESTS");
  const paper = perms.includes("GROUPS");
  const offline = useOfflineTests(paper);
  const quick = useList<AdminQuickTestRow>("quick-tests", "/admin/quick-tests", app);
  const weekly = useList<AdminWeeklyRow>("weekly", "/admin/weekly", app);
  const mocks = useList<AdminMockRow>("mocks", "/admin/mocks", app);
  const all = [offline, quick, weekly, mocks];
  const rows: TestRow[] = [
    ...(offline.data ?? []).map(offlineRow),
    ...(quick.data ?? []).map(quickRow),
    ...(weekly.data ?? []).map(weeklyRow),
    ...(mocks.data ?? []).map(mockRow),
  ];
  return {
    rows,
    pending: all.some((q) => q.isLoading),
    error: all.find((q) => q.isError)?.error,
    retry: () => all.filter((q) => q.isError).forEach((q) => void q.refetch()),
  };
}

function Item({ r }: { r: TestRow }) {
  const Icon = r.paper ? FileSpreadsheet : Smartphone;
  return (
    <LinkRow
      to={r.to}
      title={r.title}
      sub={r.sub}
      testId={r.testId}
      icon={<Icon size={22} aria-hidden="true" />}
      value={r.tag && <Tag tone={r.tag.tone}>{r.tag.label}</Tag>}
    />
  );
}

/** panel-13: Tugallash kerak, Hozir ochiq, Tugagan */
export function TestList() {
  const { rows, pending, error, retry } = useTestRows();
  if (pending) return <SkeletonList rows={3} />;
  return (
    <>
      {error && <ErrorState message={error.message} onRetry={retry} />}
      {!error && !rows.length && (
        <EmptyState
          title="Hali test yoʻq"
          hint="Qogʻozdagi natijalarni yuklang yoki ilovada test tuzing: tepadagi + tugmasi"
        />
      )}
      {SECTION_TITLES.map(([section, title]) => {
        const list = inSection(rows, section);
        if (!list.length) return null;
        return (
          <Block key={section} title={title} flush>
            <List label={title}>
              {list.map((r) => (
                <Item key={r.key} r={r} />
              ))}
            </List>
          </Block>
        );
      })}
    </>
  );
}
