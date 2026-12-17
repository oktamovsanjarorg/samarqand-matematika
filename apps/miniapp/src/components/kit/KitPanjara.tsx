import { Block, Button, EmptyState, Hero, Panjara, PanjaraLegend, type PanjaraCell } from "@samarqand/ui";

const MONTH: PanjaraCell[] = ["full", "half", "full", "miss", "full", "full", "full", "none"];
const TEST: PanjaraCell[] = ["full", "full", "miss", "full", "none", "full", "miss", "full", "full", "full"];

/** Panjara: davomat va test bitta belgida (to'q ko'k fonda va oq fonda) */
export function KitPanjara() {
  return (
    <>
      <Hero label="Keyingi dars" value="Bugun 16:00" testId="kit-hero">
        <p className="mt-1">Panjara toʻq koʻk fonda</p>
        <div className="mt-3.5">
          <Panjara onBrand cells={MONTH} label="Shu oy 7 darsdan 6 tasiga keldi" />
        </div>
        <p className="mt-1.5 text-sub text-white/85">Shu oy 7 darsdan 6 tasiga keldi</p>
      </Hero>
      <Block title="Davomat" testId="kit-panjara">
        <Panjara side={34} cells={MONTH} label="7 darsdan 6 tasiga keldi, bittasiga kechikdi" />
        <p className="mb-2 mt-1.5 text-sub">7 darsdan 6 tasiga keldi, bittasiga kechikdi</p>
        <PanjaraLegend kind="attendance" />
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
