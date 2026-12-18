import { Block, Button, Chips, Field, List, Note, Row, Segment, Sheet, Skeleton, Tag } from "@samarqand/ui";
import { CalendarCheck, ChevronRight, Wallet } from "lucide-react";
import { useCallback, useState } from "react";

const TABS = [
  { value: "tests", label: "Testlar" },
  { value: "att", label: "Davomat" },
] as const;
type Tab = (typeof TABS)[number]["value"];

const FILTERS = [
  { value: "all", label: "Hammasi" },
  { value: "absent", label: "Kelmagan", count: 2 },
  { value: "hw", label: "Vazifa qilmagan", count: 1 },
] as const;
type Filter = (typeof FILTERS)[number]["value"];

/** Tanlagichlar, ro'yxat va pastdan chiqadigan oyna */
export function KitControls() {
  const [tab, setTab] = useState<Tab>("tests");
  const [filter, setFilter] = useState<Filter>("all");
  const [sheet, setSheet] = useState(false);
  const close = useCallback(() => setSheet(false), []);
  return (
    <>
      <div className="px-4 md:px-0">
        <Segment label="Boʻlim" options={[...TABS]} value={tab} onChange={setTab} />
      </div>
      <Chips label="Filtr" options={[...FILTERS]} value={filter} onChange={setFilter} />
      <Block title="Roʻyxat" flush testId="kit-list">
        <List>
          <Row icon={<CalendarCheck size={22} aria-hidden />} title="Davomatim" sub="Shu oy 6 dars" />
          <Row
            icon={<Wallet size={22} aria-hidden />}
            title="Toʻlov"
            sub="Keyingi toʻlov 5-yanvar"
            value={<Tag tone="warn">3 kun qoldi</Tag>}
          />
          <Row title="Naqd toʻlov oynasi" onClick={() => setSheet(true)} value={<ChevronRight size={20} />} />
        </List>
      </Block>
      <Block title="Yuklanish va eslatma">
        <div className="flex flex-col gap-2.5">
          <Skeleton className="h-10" />
          <Skeleton className="h-10 w-2/3" />
          <Note>Oddiy eslatma</Note>
          <Note tone="warn">Uy vazifasi chala</Note>
          <Note tone="bad">Toʻlov muddati oʻtgan</Note>
        </div>
      </Block>
      <Sheet
        open={sheet}
        onClose={close}
        title="Naqd toʻlov"
        testId="kit-sheet"
        footer={
          <Button wide onClick={close}>
            Saqlash va chek yuborish
          </Button>
        }
      >
        <Field label="Summa" inputMode="numeric" placeholder="0" hint="soʻmda" />
      </Sheet>
    </>
  );
}
