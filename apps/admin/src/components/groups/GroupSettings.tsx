import { formatSum, groupInput, parseSchedule, type AdminGroupDetail } from "@samarqand/shared";
import { Block, Button, Field, Note } from "@samarqand/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Archive, ArchiveRestore, Megaphone } from "lucide-react";
import { useState } from "react";
import { api } from "../../lib/api";
import { buildSchedule, scheduleParts } from "../../lib/group-schedule";
import { loadSession } from "../../lib/session";
import { LinkRow } from "../today/LinkRow";
import { DeleteGroup } from "./DeleteGroup";
import { GroupBillingBlock } from "./GroupBillingBlock";
import { ScheduleFields } from "./ScheduleFields";

const digits = (v: string) => v.replace(/[^\d\s]/g, "");
const priceText = (n: number | null) => (n ? String(n) : "");

/** Guruh o'zgarganda ro'yxat va sahifa yangilanadi */
function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["groups"] });
}

/** Eski erkin jadval tizimga tushunilmagan bo'lsa o'sha matn */
const unparsed = (s: string | null) => (s?.trim() && !parseSchedule(s).days ? s : null);

/** Nomi va jadval; narx faqat o'zgargan bo'lsa (null: ustoz emas) */
function useSave(g: AdminGroupDetail, v: { name: string; schedule: string | null; price: string | null }) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async () => {
      await api.patch(`/admin/groups/${g.id}`, { name: v.name, schedule: v.schedule });
      if (v.price === null || v.price === priceText(g.priceUzs)) return;
      const n = Number(v.price.replace(/\s/g, ""));
      await api.put(`/admin/groups/${g.id}/price`, { priceUzs: v.price.trim() ? n : null });
    },
    onSuccess: refresh,
  });
}

/**
 * Nomi, dars kunlari, vaqti va (ustozga, T-291, BR-B05) oylik narx bitta formada. Eski erkin jadval
 * tushunilmagan bo'lsa ko'rsatiladi va kun tanlanmaguncha o'zgarmaydi
 */
function SettingsForm({ g, teacher }: { g: AdminGroupDetail; teacher: boolean }) {
  const [name, setName] = useState(g.name);
  const [when, setWhen] = useState(() => scheduleParts(g.schedule));
  const [touched, setTouched] = useState(false);
  const [price, setPrice] = useState(priceText(g.priceUzs));
  const old = unparsed(g.schedule);
  const schedule = buildSchedule(when.days, when.time) ?? (touched ? null : old);
  const save = useSave(g, { name, schedule, price: teacher ? price : null });
  return (
    <Block testId="group-settings">
      <div className="flex flex-col gap-3.5">
        <Field label="Guruh nomi" value={name} onChange={(e) => setName(e.target.value)} />
        {old && (
          <Note tone="warn">
            Hozirgi jadval: «{old}». Tizim kunlarni tushunmadi: kunlarni tanlang, davomat eslatmasi shunga
            qaraydi.
          </Note>
        )}
        <ScheduleFields
          value={when}
          onChange={(v) => {
            setWhen(v);
            setTouched(true);
          }}
        />
        {teacher && (
          <Field
            label="Oylik narx, soʻm"
            hint="Ixtiyoriy. Naqd toʻlov summasi shu boʻladi; boʻsh qolsa tarif narxi"
            inputMode="numeric"
            value={price}
            onChange={(e) => setPrice(digits(e.target.value))}
          />
        )}
        <Button
          wide
          onClick={() => save.mutate()}
          disabled={!groupInput.safeParse({ name, schedule }).success || save.isPending}
        >
          Saqlash
        </Button>
        {save.isSuccess && (
          <p role="status" className="text-sub text-success">
            Saqlandi{teacher && g.priceUzs ? `: oylik narx ${formatSum(g.priceUzs)} soʻm` : ""}
          </p>
        )}
        {save.error && <p className="text-sub text-danger">{save.error.message}</p>}
      </div>
    </Block>
  );
}

/** Tugatish yoki qayta ochish (T-296): tanlovlarda chiqmaydi, tarixi qoladi */
function ToggleActive({ g }: { g: AdminGroupDetail }) {
  const refresh = useRefresh();
  const toggle = useMutation({
    mutationFn: () => api.patch(`/admin/groups/${g.id}`, { isActive: !g.isActive }),
    onSuccess: refresh,
  });
  const Icon = g.isActive ? Archive : ArchiveRestore;
  return (
    <li className="relative before:absolute before:left-[60px] before:right-0 before:top-0 before:h-px before:bg-line before:content-[''] first:before:hidden">
      <button
        type="button"
        onClick={() => toggle.mutate()}
        disabled={toggle.isPending}
        className="tap flex min-h-row w-full items-center gap-3 px-4 py-2.5 text-left"
      >
        <span className="grid h-8 w-8 shrink-0 place-items-center text-brand">
          <Icon size={20} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-[550]">{g.isActive ? "Guruhni tugatish" : "Qayta ochish"}</span>
          <span className="block text-sub text-hint">
            {g.isActive
              ? "Tanlovlarda chiqmaydi, tarixi qoladi"
              : "Guruh tugatilgan: qayta ochsangiz tanlovlarda chiqadi"}
          </span>
        </span>
      </button>
      {toggle.error && <p className="px-4 pb-2 text-sub text-danger">{toggle.error.message}</p>}
    </li>
  );
}

/** R-07 (panel-06, Sozlash): forma, keyin kamdan-kam amallar; o'chirish eng pastda */
export function GroupSettings({ g }: { g: AdminGroupDetail }) {
  const teacher = loadSession()?.user.role === "TEACHER";
  return (
    <>
      <SettingsForm g={g} teacher={teacher} />
      {teacher && <GroupBillingBlock key={JSON.stringify(g.billing)} g={g} />}
      <Block flush>
        <ul>
          {/* T-119: e'lonni faqat ustoz yuboradi (T-116) */}
          {teacher && (
            <LinkRow
              to={`/broadcast?group=${g.id}`}
              title="Guruhga eʼlon yuborish"
              icon={<Megaphone size={20} aria-hidden="true" />}
            />
          )}
          <ToggleActive g={g} />
        </ul>
        {teacher && (
          <div className="border-t border-line px-2 py-1.5">
            <DeleteGroup g={g} />
          </div>
        )}
      </Block>
    </>
  );
}
