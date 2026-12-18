import {
  AttendanceChips,
  AttendanceChipsLegend,
  Block,
  Button,
  EmptyState,
  Hero,
  Panjara,
  PanjaraLegend,
  type ChipStatus,
  type PanjaraCell,
} from "@samarqand/ui";

const MONTH: { date: string; status: ChipStatus }[] = [
  { date: "2026-12-02", status: "PRESENT" },
  { date: "2026-12-04", status: "LATE" },
  { date: "2026-12-06", status: "PRESENT" },
  { date: "2026-12-09", status: "ABSENT" },
  { date: "2026-12-11", status: "PRESENT" },
];
const TEST: PanjaraCell[] = ["full", "full", "miss", "full", "none", "full", "miss", "full", "full", "full"];

/** Davomat chiplari va test panjarasi (to'q ko'k fonda va oq fonda) */
export function KitPanjara() {
  return (
    <>
      <Hero label="Keyingi dars" value="Bugun 16:00" testId="kit-hero">
        <p className="mt-1">Panjara toʻq koʻk fonda</p>
        <div className="mt-3.5">
          <AttendanceChips onBrand rows={MONTH} label="Shu oy 5 darsdan 4 tasiga keldi" />
        </div>
        <p className="mt-1.5 text-sub text-white/85">Shu oy 5 darsdan 4 tasiga keldi</p>
      </Hero>
      <Block title="Davomat" testId="kit-panjara">
        <AttendanceChips rows={MONTH} label="5 darsdan 4 tasiga keldi, bittasiga kechikdi" />
        <div className="mt-2.5">
          <AttendanceChipsLegend />
        </div>
      </Block>
      <Block title="Test: 10 savol">
        <Panjara cells={TEST} label="10 savoldan 7 tasi toʻgʻri" />
        <p className="mb-2 mt-1.5 text-sub">10 savoldan 7 tasi toʻgʻri</p>
        <PanjaraLegend kind="test" />
      </Block>
      <Block title="Boʻsh holat">
        <EmptyState
          art={<Panjara side={34} cells={["none", "none", "none", "none", "none"]} label="Boʻsh" />}
          title="Hali natija yoʻq"
          hint="Darsda nazorat yozganingizdan keyin ustoz natijani shu yerda eʼlon qiladi."
          action={
            <Button variant="secondary" size="sm">
              AI bilan mashq qilish
            </Button>
          }
        />
      </Block>
    </>
  );
}
