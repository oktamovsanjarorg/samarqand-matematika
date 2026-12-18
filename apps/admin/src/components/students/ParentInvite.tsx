import type { ParentInvite as Invite } from "@samarqand/shared";
import { Block } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { ShareLink } from "../ShareLink";

/**
 * T-231: ota-ona havolasi: ustoz nusxalab ota-onaga yuboradi. Ota-ona botda "...ning ota-onasimisiz?"
 * savoliga "Ha" deb raqamini ulashadi (o'quvchining /ota havolasi bilan bir xil)
 */
export function ParentInvite({ studentId, name }: { studentId: string; name: string }) {
  const q = useQuery({
    queryKey: ["parent-invite", studentId],
    queryFn: () => api.get<Invite>(`/admin/students/${studentId}/parent-invite`),
    staleTime: Infinity,
  });
  return (
    <Block title="Ota-onani ulash" testId="parent-invite">
      <div className="space-y-3">
        <p className="text-sm text-hint">
          Havolani ota-onaga yuboring. Ota-ona botda «{name}ning ota-onasimisiz?» savoliga «Ha» deb, raqamini
          ulashadi. Raqam roʻyxatdagi ota-ona raqamiga mos kelsa darhol ulanadi, aks holda «Koʻrib chiqish»da
          tasdiqlaysiz.
        </p>
        <p className="text-sm text-hint" data-testid="parent-invite-phoneless">
          Oʻquvchining telefoni boʻlmasa ham ishlaydi. Ota-ona raqamini yuqorida «Tahrirlash» orqali yozib
          qoʻysangiz, tasdiqsiz ulanadi.
        </p>
        {q.data?.url && (
          <ShareLink
            link={q.data.url}
            text={`${name}ning davomati va natijalarini kuzatish uchun havola`}
            testId="parent-invite-link"
          />
        )}
        {q.data && !q.data.url && (
          <p className="text-sm">
            Bot nomi aniqlanmadi. Ota-ona botga quyidagini yozsin: <code>/start p_{q.data.code}</code>
          </p>
        )}
        {q.error && <p className="text-sm text-danger">{q.error.message}</p>}
      </div>
    </Block>
  );
}
