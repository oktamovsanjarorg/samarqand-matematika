import type { AdminParentLink, AdminStudentRow } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { Inbox as InboxIcon } from "lucide-react";
import { api } from "../../lib/api";
import { LinkRow } from "../today/LinkRow";

export const REVIEW_PATH = "/students/review";

/** Ko'rib chiqish navbati (T-185): botdan yangi kirganlar va ota-ona so'rovlari */
export function useReviewQueue() {
  const news = useQuery({
    queryKey: ["students", "new", ""],
    queryFn: () => api.get<AdminStudentRow[]>("/admin/students?filter=new&q="),
    refetchInterval: 30_000,
  });
  const parents = useQuery({
    queryKey: ["parent-links", "PENDING"],
    queryFn: () => api.get<AdminParentLink[]>("/admin/parent-links?status=PENDING"),
    refetchInterval: 30_000,
  });
  return { news, parents };
}

/** R-08 (panel-07): ro'yxat tepasida bitta qator; navbat alohida sahifada. Navbat bo'sh bo'lsa chiqmaydi */
export function Inbox() {
  const { news, parents } = useReviewQueue();
  const n = news.data?.length ?? 0;
  const p = parents.data?.length ?? 0;
  if (!n && !p) return null;
  const title = [n && `${n} ta yangi oʻquvchi`, p && `${p} ta ota-ona soʻrovi`].filter(Boolean).join(", ");
  return (
    <ul className="bg-section md:rounded-block">
      <LinkRow
        to={REVIEW_PATH}
        testId="inbox"
        title={title}
        sub="Koʻrib chiqing"
        icon={<InboxIcon size={20} aria-hidden="true" />}
      />
    </ul>
  );
}
