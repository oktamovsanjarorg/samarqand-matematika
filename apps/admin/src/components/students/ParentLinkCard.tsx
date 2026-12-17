import { PARENT_FLAGS, type AdminParentLink } from "@samarqand/shared";
import { Avatar, Button, Note } from "@samarqand/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MessageCircle, Phone } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/labels";
import { StudentLink } from "../BackNav";
import { ConfirmDelete } from "../ConfirmDelete";
import { RejectForm } from "../ReviewParts";

const ICON = "tap grid h-11 w-11 shrink-0 place-items-center text-brand";

/** Tasdiqlangan ota-onani ajratish (T-207, BR-S09) */
function Unlink({ link, onDone }: { link: AdminParentLink; onDone: () => Promise<unknown> }) {
  const qc = useQueryClient();
  return (
    <ConfirmDelete
      label="Ota-onani ajratish"
      testId="unlink-parent"
      path={`/admin/parent-links/${link.id}`}
      final={false}
      confirmLabel="Ha, ajratish"
      warning={
        <>
          {link.parentName} va «{link.studentName}» ulanishi uziladi: ota-ona farzandining natija va
          toʻlovlarini endi koʻrmaydi. Qayta soʻrov yuborsa, yana sizning tasdigʻingizga tushadi. Ulanish 30
          kun axlat qutisida turadi.
        </>
      }
      onDone={() =>
        Promise.all([
          onDone(),
          qc.invalidateQueries({ queryKey: ["students"] }),
          qc.invalidateQueries({ queryKey: ["student"] }),
        ])
      }
    />
  );
}

function Head({ link }: { link: AdminParentLink }) {
  return (
    <div className="flex items-center gap-3">
      <Avatar id={link.parentId} name={link.parentName} />
      <div className="min-w-0 flex-1">
        <p className="break-words font-[650]">{link.parentName}</p>
        <p className="text-sub text-hint">
          <StudentLink id={link.studentId} className="font-semibold text-link">
            {link.studentName}
          </StudentLink>
          ning ota-onasi · {formatDate(link.createdAt).slice(0, 10)}
        </p>
        <p className="text-sub text-hint">
          {[link.phone, link.parentUsername && `@${link.parentUsername}`].filter(Boolean).join(" · ")}
        </p>
      </div>
      <Link to={`/messages/${link.parentId}`} aria-label="Xabar yozish" className={ICON}>
        <MessageCircle size={20} aria-hidden="true" />
      </Link>
      <a href={`tel:${link.phone}`} aria-label={link.phone} className={ICON}>
        <Phone size={20} aria-hidden="true" />
      </a>
    </div>
  );
}

/** Kutayotgan so'rov: tasdiqlash yoki sabab bilan rad etish (BR-S05) */
function Decide({ link, done }: { link: AdminParentLink; done: () => Promise<unknown> }) {
  const [rejecting, setRejecting] = useState(false);
  const approve = useMutation({
    mutationFn: () => api.post(`/admin/parent-links/${link.id}/approve`),
    onSuccess: done,
  });
  return (
    <div className="space-y-2">
      <p className="text-sub text-hint">Raqamga qoʻngʻiroq qilib, haqiqatan ota-onasi ekanini tekshiring.</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => approve.mutate()} disabled={approve.isPending}>
          Tasdiqlash
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setRejecting((v) => !v)}>
          Rad etish
        </Button>
      </div>
      {rejecting && (
        <RejectForm
          url={`/admin/parent-links/${link.id}/reject`}
          placeholder="Sabab (ota-onaga yuboriladi)"
          onDone={done}
        />
      )}
      {approve.error && <p className="text-sub text-danger">{approve.error.message}</p>}
    </div>
  );
}

/** Ota-ona so'rovi yoki ulanishi: ko'rib chiqish navbati va ulanishlar sahifasida bir xil */
export function ParentLinkCard({ link }: { link: AdminParentLink }) {
  const qc = useQueryClient();
  const done = () => qc.invalidateQueries({ queryKey: ["parent-links"] });
  return (
    <li className="space-y-2.5 bg-section px-4 py-3.5 md:rounded-block" data-testid="parent-link">
      <Head link={link} />
      {link.flags.map((f) => (
        <Note key={f} tone="bad">
          {PARENT_FLAGS[f]}
        </Note>
      ))}
      {link.status === "APPROVED" && <Unlink link={link} onDone={done} />}
      {link.status === "REJECTED" && link.rejectReason && (
        <p className="text-sub text-hint">Sabab: {link.rejectReason}</p>
      )}
      {link.status === "PENDING" && <Decide link={link} done={done} />}
    </li>
  );
}
