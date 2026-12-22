import type { AdminStudentRow } from "@samarqand/shared";
import { Button, Note } from "@samarqand/ui";
import { ArchiveRestore } from "lucide-react";
import { archiveText, useRestore } from "../../lib/archive";
import { loadSession } from "../../lib/session";

/** T-406 (BR-S14): arxivdagi o'quvchi kartasida sababi, eski guruhi va tiklash (faqat ustoz) */
export function ArchivedNote({ s }: { s: AdminStudentRow }) {
  const restore = useRestore();
  if (!s.archived) return null;
  const { groupName } = s.archived;
  return (
    <div className="px-4 md:px-0" data-testid="archived-note">
      <Note>
        <p className="font-semibold">{archiveText(s.archived)}</p>
        <p>
          {groupName ? `Guruhi: ${groupName}. ` : ""}Qarzdorlar va oʻquvchilar soniga kirmaydi, toʻlov tarixi
          saqlangan.
        </p>
        {loadSession()?.user.role === "TEACHER" && (
          <Button
            size="sm"
            className="mt-2"
            icon={<ArchiveRestore size={17} />}
            onClick={() => restore.mutate([s.id])}
            disabled={restore.isPending}
          >
            {groupName ? "Tiklash va guruhiga qaytarish" : "Arxivdan tiklash"}
          </Button>
        )}
      </Note>
    </div>
  );
}
