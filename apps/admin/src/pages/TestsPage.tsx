import { Segment } from "@samarqand/ui";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { OfflineFind } from "../components/offline/OfflineFind";
import { OfflineRanking } from "../components/offline/OfflineRanking";
import { SearchBox } from "../components/SearchBox";
import { TestList } from "../components/tests/TestList";
import { Bleed, PageHead } from "../components/today/LinkRow";
import { usePermissions } from "../lib/permissions";

type Tab = "tests" | "ranking";

/** Qog'ozdagi testlardan o'quvchini qidirish (T-267), aks holda ro'yxat */
function Tests({ find }: { find: boolean }) {
  const [q, setQ] = useState("");
  const label = "Oʻquvchini barcha testlardan qidirish";
  return (
    <>
      {find && (
        <div className="px-4 md:px-0">
          <SearchBox value={q} onChange={setQ} placeholder={label} label={label} />
        </div>
      )}
      {q.trim().length >= 2 ? (
        <div className="px-4 md:px-0">
          <OfflineFind q={q} />
        </div>
      ) : (
        <TestList />
      )}
    </>
  );
}

/** R-10 (panel-13): qog'ozdagi va ilovadagi testlar bitta bo'limda, reyting yonida */
export function TestsPage() {
  const paper = usePermissions().includes("GROUPS");
  const [params, setParams] = useSearchParams();
  const tab: Tab = paper && params.get("tab") === "reyting" ? "ranking" : "tests";
  return (
    <Bleed>
      <PageHead title="Testlar">
        <Link
          to="/tests/new"
          aria-label="Yangi test"
          className="tap grid h-11 w-11 place-items-center rounded-full bg-brand text-white"
        >
          <Plus size={22} aria-hidden="true" />
        </Link>
      </PageHead>
      {paper && (
        <Segment
          label="Testlar boʻlimlari"
          options={[
            { value: "tests", label: "Testlar" },
            { value: "ranking", label: "Reyting" },
          ]}
          value={tab}
          onChange={(t) => setParams(t === "ranking" ? { tab: "reyting" } : {}, { replace: true })}
          className="mx-4 md:mx-0"
        />
      )}
      {tab === "tests" ? <Tests find={paper} /> : <OfflineRanking />}
    </Bleed>
  );
}
