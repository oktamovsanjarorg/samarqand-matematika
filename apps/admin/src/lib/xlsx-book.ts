import { strToU8, zipSync } from "fflate";
import { CT, DOC, NS, PKG, REL_NS, escape, letters, type XlsxCell } from "./xlsx";

/** T-408: bir nechta varaqli Excel. date: "2026-12-26" (Excel'da haqiqiy sana, kk.oo.yyyy), percent: 0..1 */
export type BookKind = "text" | "int" | "date" | "percent";
export interface BookColumn {
  title: string;
  kind?: BookKind;
  /** Texnik ustun: o'ng chetda, yashirin */
  hidden?: boolean;
}
export interface BookSheet {
  name: string;
  hidden?: boolean;
  columns: BookColumn[];
  rows: XlsxCell[][];
}

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
/** cellXfs tartibi: 0 oddiy, 1 sarlavha, keyin har tur uchun bittadan */
const STYLE: Record<BookKind, number> = { text: 2, int: 3, date: 4, percent: 5 };
const xf = (numFmt: number, font = 0, fillId = 0) =>
  `<xf numFmtId="${numFmt}" fontId="${font}" fillId="${fillId}" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>`;
const STYLES = `${XML}<styleSheet ${NS}><numFmts count="1"><numFmt numFmtId="164" formatCode="dd\\.mm\\.yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF143F63"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3ECF4"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6">${xf(0)}${xf(49, 1, 2)}${xf(49)}${xf(3)}${xf(164)}${xf(9)}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

const DAY = 86_400_000;
/** Excel sanasi: 1899-12-30 dan beri kunlar */
export const dateSerial = (day: string) => Date.parse(`${day}T00:00:00Z`) / DAY + 25_569;

const textCell = (v: string, ref: string, style: number) =>
  `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escape(v)}</t></is></c>`;

function cell(v: XlsxCell | undefined, ref: string, kind: BookKind): string {
  if (v === null || v === undefined || v === "") return "";
  const value = kind === "date" ? dateSerial(String(v)) : v;
  if (typeof value === "string") return textCell(value, ref, STYLE.text);
  return `<c r="${ref}" s="${STYLE[kind === "text" ? "int" : kind]}"><v>${value}</v></c>`;
}

/** Ustun eni eng uzun qiymatga mos, filtr tugmasi sarlavhani yopmasin */
function widthOf(c: BookColumn, x: number, rows: XlsxCell[][]): number {
  if (c.kind === "date") return Math.max(13, c.title.length + 5);
  const longest = rows.reduce((n, r) => Math.max(n, String(r[x] ?? "").length), 0);
  return Math.min(50, Math.max(c.title.length + 5, longest + 3));
}

/** Jadval to'liq oralig'i: filtr uchun */
const lastCell = (s: BookSheet) => `${letters(s.columns.length - 1)}${s.rows.length + 1}`;
/** Excel filtrni shu yashirin nom bilan ham yozadi; busiz ayrim dasturlar uni ko'rsatmaydi */
const filterName = (s: BookSheet, n: number) => {
  const last = lastCell(s).replace(/([A-Z]+)(\d+)/, "$$$1$$$2");
  return `<definedName name="_xlnm._FilterDatabase" localSheetId="${n - 1}" hidden="1">'${escape(s.name)}'!$A$1:${last}</definedName>`;
};

function sheetXml(sheet: BookSheet, first: boolean): string {
  const { columns, rows } = sheet;
  const cols = columns
    .map((c, x) => {
      const hidden = c.hidden ? ' hidden="1"' : "";
      return `<col min="${x + 1}" max="${x + 1}" width="${widthOf(c, x, rows)}" customWidth="1"${hidden}/>`;
    })
    .join("");
  const head = columns.map((c, x) => textCell(c.title, `${letters(x)}1`, 1)).join("");
  const body = rows
    .map((r, y) => {
      const cells = columns.map((c, x) => cell(r[x], `${letters(x)}${y + 2}`, c.kind ?? "text")).join("");
      return `<row r="${y + 2}">${cells}</row>`;
    })
    .join("");
  const pane = '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>';
  const view = `<sheetView workbookViewId="0"${first ? ' tabSelected="1"' : ""}>${pane}</sheetView>`;
  const page =
    '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>';
  return `${XML}<worksheet ${NS}><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews>${view}</sheetViews><cols>${cols}</cols><sheetData><row r="1">${head}</row>${body}</sheetData><autoFilter ref="A1:${lastCell(sheet)}"/>${page}</worksheet>`;
}

export function writeBook(sheets: BookSheet[]): Uint8Array {
  const each = (fn: (s: BookSheet, n: number) => string) => sheets.map((s, i) => fn(s, i + 1)).join("");
  const override = (part: string, type: string) =>
    `<Override PartName="/xl/${part}.xml" ContentType="${CT}.${type}+xml"/>`;
  const rel = (id: number, type: string, target: string) =>
    `<Relationship Id="rId${id}" Type="${DOC}/${type}" Target="${target}.xml"/>`;
  const files: Record<string, string> = {
    "[Content_Types].xml": `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${override("workbook", "sheet.main")}${each((_, n) => override(`worksheets/sheet${n}`, "worksheet"))}${override("styles", "styles")}</Types>`,
    "_rels/.rels": `${XML}<Relationships xmlns="${PKG}">${rel(1, "officeDocument", "xl/workbook")}</Relationships>`,
    "xl/workbook.xml": `${XML}<workbook ${NS} ${REL_NS}><sheets>${each((s, n) => `<sheet name="${escape(s.name)}" sheetId="${n}"${s.hidden ? ' state="hidden"' : ""} r:id="rId${n}"/>`)}</sheets><definedNames>${each(filterName)}</definedNames></workbook>`,
    "xl/_rels/workbook.xml.rels": `${XML}<Relationships xmlns="${PKG}">${each((_, n) => rel(n, "worksheet", `worksheets/sheet${n}`))}${rel(sheets.length + 1, "styles", "styles")}</Relationships>`,
    "xl/styles.xml": STYLES,
  };
  sheets.forEach((s, i) => (files[`xl/worksheets/sheet${i + 1}.xml`] = sheetXml(s, i === 0)));
  return zipSync(Object.fromEntries(Object.entries(files).map(([path, xml]) => [path, strToU8(xml)])));
}
