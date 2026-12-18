import { Block, List, Row } from "@samarqand/ui";
import { Copy, FileSpreadsheet, FileUp, Library } from "lucide-react";
import { useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { BackLink } from "../components/BackNav";
import { CopySheet } from "../components/tests/CopySheet";
import { Bleed, LinkRow, PageHead } from "../components/today/LinkRow";
import { usePermissions } from "../lib/permissions";

const icon = { size: 22, "aria-hidden": true } as const;

/** R-10 (panel-13): yangi test bitta savoldan boshlanadi: qayerda ishlanadi? */
export function NewTestPage() {
  const perms = usePermissions();
  const app = perms.includes("TESTS");
  const [copy, setCopy] = useState(false);
  const [params] = useSearchParams();
  // T-343 dagi eski havola: ?from=bank
  if (params.get("from") === "bank") return <Navigate to="/tests/new/bank" replace />;
  return (
    <Bleed>
      <div className="px-4 md:px-0">
        <BackLink to="/tests" label="Testlar" />
      </div>
      <PageHead title="Yangi test" sub="Oʻquvchilar qayerda ishlaydi?" />
      <Block flush>
        <List>
          {perms.includes("GROUPS") && (
            <LinkRow
              to="/tests/new/paper"
              title="Qogʻozda"
              sub="Dars paytida yozilgan. Skaner yoki Excel faylini yuklaysiz"
              icon={<FileSpreadsheet {...icon} />}
            />
          )}
          {app && (
            <>
              <LinkRow
                to="/tests/new/file"
                title="Ilovada, faylim bor"
                sub="PDF yoki rasm yuklab, faqat javoblarini yozasiz"
                icon={<FileUp {...icon} />}
              />
              <LinkRow
                to="/tests/new/bank"
                title="Ilovada, savollar bankidan"
                sub="Haftalik, sinov imtihoni yoki oddiy test"
                icon={<Library {...icon} />}
              />
            </>
          )}
        </List>
      </Block>
      {app && (
        <Block flush>
          <List>
            <Row
              title="Oldingi testdan nusxa"
              sub="Savollar va sozlamalar koʻchadi"
              icon={<Copy {...icon} />}
              onClick={() => setCopy(true)}
            />
          </List>
        </Block>
      )}
      <CopySheet open={copy} onClose={() => setCopy(false)} />
    </Bleed>
  );
}
