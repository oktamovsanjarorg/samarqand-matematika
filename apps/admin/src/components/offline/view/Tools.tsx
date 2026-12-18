import type { AdminOfflineTestDetail } from "@samarqand/shared";
import { Block, List, Row, Sheet } from "@samarqand/ui";
import { useQueryClient } from "@tanstack/react-query";
import { Download, Image as ImageIcon, Trash2, UserX } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { exportOffline } from "../../../lib/offline-export";
import { ConfirmDelete } from "../../ConfirmDelete";
import { ExportButton } from "../../ExportButton";
import { AbsentNotice, useAbsent } from "../AbsentNotice";
import { ShareImages } from "../ShareImages";

type Tool = "absent" | "share" | "export" | null;

const icon = { size: 22, "aria-hidden": true } as const;

function ExportBody({ t }: { t: AdminOfflineTestDetail }) {
  return (
    <div className="space-y-2">
      <ExportButton onExport={(f) => exportOffline(t, f)} />
      <a
        href={`/admin/offline/${t.id}/print`}
        target="_blank"
        rel="noreferrer"
        className="tap flex min-h-10 items-center text-sub font-semibold text-link"
      >
        Chop etish
      </a>
    </div>
  );
}

function ToolSheet({
  t,
  tool,
  onClose,
}: {
  t: AdminOfflineTestDetail;
  tool: Exclude<Tool, null>;
  onClose: () => void;
}) {
  const titles = { absent: "Testga kelmaganlar", share: "Kanal uchun", export: "Excel, PDF, chop etish" };
  const body: Record<typeof tool, ReactNode> = {
    absent: <AbsentNotice t={t} />,
    share: <ShareImages t={t} />,
    export: <ExportBody t={t} />,
  };
  return (
    <Sheet open onClose={onClose} title={titles[tool]}>
      {body[tool]}
    </Sheet>
  );
}

/** Qatorlar: kelmaganlar, kanal uchun rasm, yuklab olish; pastda o'chirish */
export function Tools({ t }: { t: AdminOfflineTestDetail }) {
  const [tool, setTool] = useState<Tool>(null);
  const absent = useAbsent(t).data?.filter((r) => !r.notifiedAt).length ?? 0;
  const qc = useQueryClient();
  const navigate = useNavigate();
  return (
    <>
      <Block flush>
        <List>
          {absent > 0 && (
            <Row
              title={`${absent} kishi yozmagan`}
              sub="Ota-onasiga xabar yuborish"
              icon={<UserX {...icon} />}
              onClick={() => setTool("absent")}
              testId="offline-absent-row"
            />
          )}
          {t.rows.length > 0 && (
            <Row
              title="Kanal uchun reyting rasmi"
              sub="Top 10, 20 yoki hammasi"
              icon={<ImageIcon {...icon} />}
              onClick={() => setTool("share")}
              testId="offline-share-row"
            />
          )}
          <Row
            title="Excel, PDF, chop etish"
            icon={<Download {...icon} />}
            onClick={() => setTool("export")}
          />
        </List>
      </Block>
      <Block>
        <div className="flex items-center gap-2 text-danger">
          <Trash2 size={18} aria-hidden="true" />
          <ConfirmDelete
            label="Testni oʻchirish"
            testId="delete-offline"
            path={`/admin/offline-tests/${t.id}`}
            final={false}
            warning={
              <>
                «{t.title}» natijalari bilan axlat qutisiga tushadi: oʻquvchi va ota-ona uni koʻrmaydi. 30 kun
                ichida «Axlat qutisi»dan tiklash mumkin.
              </>
            }
            onDone={async () => {
              await qc.invalidateQueries({ queryKey: ["offline"] });
              navigate("/tests");
            }}
          />
        </div>
      </Block>
      {tool && <ToolSheet t={t} tool={tool} onClose={() => setTool(null)} />}
    </>
  );
}
