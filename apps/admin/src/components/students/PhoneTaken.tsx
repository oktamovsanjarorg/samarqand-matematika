import type { AdminStudentRow, StudentAddResult } from "@samarqand/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { Button } from "../ui";

/** Oxirgi 9 raqam: bazada "+998..." ham, "998..." ham bo'lishi mumkin */
const tail9 = (phone: string) => phone.replace(/\D/g, "").slice(-9);
const nameOf = (s: AdminStudentRow) => s.fullName ?? s.telegramName;

function OwnerLine({ owner }: { owner?: AdminStudentRow }) {
  if (!owner) return <p>Bu raqam bilan oʻquvchi bor</p>;
  const where = [owner.groupName ?? "guruhsiz", owner.acceptedAt ? null : "qabul qilinmagan"];
  return (
    <p>
      Bu raqam bilan oʻquvchi bor: <b>{nameOf(owner)}</b> ({where.filter(Boolean).join(", ")})
    </p>
  );
}

/** Raqam egasining o'zi: shu guruhga qo'shish yoki ko'chirish (qabul qilinmagan bo'lsa qabul qilinadi, T-244) */
function JoinButton(p: {
  owner: AdminStudentRow;
  groupId: string;
  onAdded: (r: StudentAddResult) => unknown;
}) {
  const { owner } = p;
  const join = useMutation({
    mutationFn: () => api.post(`/admin/groups/${p.groupId}/students`, { userIds: [owner.id] }),
    onSuccess: () => p.onAdded({ id: owner.id, fullName: nameOf(owner), phone: owner.phone }),
  });
  if (!p.groupId || owner.groupId === p.groupId || owner.blocked) return null;
  return (
    <>
      <Button onClick={() => join.mutate()} busy={join.isPending}>
        {nameOf(owner)}ni shu guruhga {owner.groupId ? "koʻchirish" : "qoʻshish"}
      </Button>
      {join.error && <p className="w-full text-danger">{join.error.message}</p>}
    </>
  );
}

/**
 * T-247: kiritilgan telefon boshqa o'quvchida bor (409 PHONE_TAKEN). Ikki yo'l: o'sha o'quvchining o'zi
 * bo'lsa uni shu guruhga qo'shish; boshqa bola bo'lsa (aka-uka bitta raqam) raqam yangi o'quvchiga
 * ota-ona raqami deb yoziladi (T-224: shu raqamli odam botga kirsa "ota-onasimisiz?" deb so'raladi)
 */
export function PhoneTaken(p: {
  name: string;
  phone: string;
  groupId: string;
  onAdded: (r: StudentAddResult) => unknown;
  onCancel: () => void;
}) {
  const digits = tail9(p.phone);
  const found = useQuery({
    queryKey: ["students", "all", digits],
    queryFn: () => api.get<AdminStudentRow[]>(`/admin/students?filter=all&q=${digits}`),
  });
  const owner = found.data?.find((s) => s.phone && tail9(s.phone) === digits);
  const sibling = useMutation({
    mutationFn: () =>
      api.post<StudentAddResult>("/admin/students", {
        fullName: p.name,
        parentPhone: p.phone,
        groupId: p.groupId || null,
      }),
    onSuccess: (r) => p.onAdded(r),
  });
  return (
    <div className="space-y-2 rounded-xl bg-accent/10 p-3 text-sm" data-testid="phone-taken">
      <OwnerLine owner={owner} />
      <div className="flex flex-wrap gap-2">
        {owner && <JoinButton owner={owner} groupId={p.groupId} onAdded={p.onAdded} />}
        <Button variant="secondary" onClick={() => sibling.mutate()} busy={sibling.isPending}>
          Boshqa bola: raqam ota-onaniki
        </Button>
        <Button variant="ghost" onClick={p.onCancel}>
          Bekor qilish
        </Button>
      </div>
      {sibling.error && <p className="text-danger">{sibling.error.message}</p>}
    </div>
  );
}
