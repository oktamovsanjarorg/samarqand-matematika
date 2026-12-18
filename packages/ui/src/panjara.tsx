import { cx } from "./cx";

/**
 * Panjara holati (docs/redesign/DESIGN.md):
 * - `full`: to'la ko'k: keldi / to'g'ri
 * - `half`: yarim to'la, jigarrang: kechikdi
 * - `miss`: ichi bo'sh, qizil ramka: kelmadi / xato
 * - `none`: och kulrang: belgilanmagan / bo'sh
 * Holat rangdan tashqari shakl bilan ham farqlanadi (rang ajratmaydigan odam uchun).
 */
export type PanjaraCell = "full" | "half" | "miss" | "none";

const PAD = 1.5;
const GAP = 2.2;

type Pt = [number, number];
const fmt = (pts: Pt[]) => pts.map(([x, y]) => `${+x.toFixed(1)},${+y.toFixed(1)}`).join(" ");

/** i-uchburchak: juftlari uchi tepada, toqlari uchi pastda. `side`: tomoni (px) */
export function trianglePoints(i: number, side: number): { outer: string; inner: string } {
  const h = side * 0.866;
  const x = PAD + i * (side / 2 + GAP);
  const [top, bot, mid] = [PAD, PAD + h, PAD + h / 2];
  const up = i % 2 === 0;
  const outer: Pt[] = up
    ? [
        [x, bot],
        [x + side / 2, top],
        [x + side, bot],
      ]
    : [
        [x, top],
        [x + side, top],
        [x + side / 2, bot],
      ];
  // "Yarim": uchiga yaqin yarmi to'la
  const inner: Pt[] = up
    ? [
        [x + side / 4, mid],
        [x + (side * 3) / 4, mid],
        [x + side / 2, top],
      ]
    : [
        [x + side / 4, mid],
        [x + (side * 3) / 4, mid],
        [x + side / 2, bot],
      ];
  return { outer: fmt(outer), inner: fmt(inner) };
}

/** Oq fonda va to'q ko'k (Hero) fonda ranglar */
const TONE = {
  light: {
    full: "fill-brand",
    half: "stroke-accent",
    halfIn: "fill-accent",
    miss: "stroke-danger",
    none: "fill-line",
  },
  brand: {
    full: "fill-white",
    half: "stroke-on-brand-warn",
    halfIn: "fill-on-brand-warn",
    miss: "stroke-on-brand-bad",
    none: "fill-white/25",
  },
} as const;

/**
 * Panjara: logodagi uchburchaklar, har biri bitta dars, savol yoki hafta.
 * `label` ekran o'quvchi uchun so'z bilan xulosa: "7 darsdan 6 tasiga keldi". Yonida doim matn turadi.
 */
export function Panjara(props: { cells: PanjaraCell[]; label: string; side?: number; onBrand?: boolean }) {
  const side = props.side ?? 24;
  const t = TONE[props.onBrand ? "brand" : "light"];
  const n = props.cells.length;
  const width = PAD * 2 + Math.max(0, n - 1) * (side / 2 + GAP) + side;
  const height = PAD * 2 + side * 0.866;
  return (
    <svg
      role="img"
      aria-label={props.label}
      width={+width.toFixed(1)}
      height={+height.toFixed(1)}
      viewBox={`0 0 ${width.toFixed(1)} ${height.toFixed(1)}`}
      className="block max-w-full"
    >
      {props.cells.map((c, i) => {
        const p = trianglePoints(i, side);
        if (c === "full") return <polygon key={i} data-cell={c} points={p.outer} className={t.full} />;
        if (c === "none") return <polygon key={i} data-cell={c} points={p.outer} className={t.none} />;
        const ring = cx("fill-none", c === "half" ? t.half : t.miss);
        return (
          <g key={i} data-cell={c}>
            <polygon points={p.outer} className={ring} strokeWidth={c === "half" ? 1.6 : 2} />
            {c === "half" && <polygon points={p.inner} className={t.halfIn} />}
          </g>
        );
      })}
    </svg>
  );
}

const WORDS = {
  attendance: { full: "Keldi", half: "Kechikdi", miss: "Kelmadi", none: "Belgilanmagan" },
  test: { full: "Toʻgʻri", half: "", miss: "Xato", none: "Boʻsh" },
} as const;

/** Panjara izohi: qaysi shakl nimani bildiradi. Test uchun "yarim" yo'q */
export function PanjaraLegend({ kind }: { kind: keyof typeof WORDS }) {
  const words = WORDS[kind];
  const cells = (["full", "half", "miss", "none"] as const).filter((c) => words[c]);
  return (
    <ul className="flex flex-wrap gap-x-3.5 gap-y-1 text-cap font-normal text-hint">
      {cells.map((c) => (
        <li key={c} className="inline-flex items-center gap-1.5">
          <svg width="13" height="12" viewBox="0 0 13 12" aria-hidden="true">
            <Mini cell={c} />
          </svg>
          {words[c]}
        </li>
      ))}
    </ul>
  );
}

function Mini({ cell }: { cell: PanjaraCell }) {
  const pts = "1,11 6.5,1.5 12,11";
  if (cell === "full") return <polygon points={pts} className="fill-brand" />;
  if (cell === "none") return <polygon points={pts} className="fill-line" />;
  if (cell === "miss") return <polygon points={pts} className="fill-none stroke-danger" strokeWidth={1.6} />;
  return (
    <>
      <polygon points={pts} className="fill-none stroke-accent" strokeWidth={1.4} />
      <polygon points="3.75,6.25 9.25,6.25 6.5,1.5" className="fill-accent" />
    </>
  );
}
