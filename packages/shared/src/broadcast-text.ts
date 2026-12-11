/** E'lon matni (T-362): **qalin**, __kursiv__ va {ism}. Bot HTML'i ham, paneldagi ko'rinish ham shundan */
export const NAME_TAG = "{ism}";
export interface TextPart {
  text: string;
  bold: boolean;
  italic: boolean;
}

/** Juft belgi ichidagisi belgilanadi; jufti yo'q belgi oddiy matn bo'lib qoladi */
function cut(s: string, mark: RegExp): { text: string; on: boolean }[] {
  return s.split(mark).flatMap((text, i) => (text ? [{ text, on: i % 2 === 1 }] : []));
}

/** Qalin ichida kursiv bo'lishi mumkin, teskarisi yo'q: teglar hech qachon kesishmaydi (Telegram rad etardi) */
export function textParts(text: string, name: string): TextPart[] {
  return cut(text, /\*\*(?=\S)([^]+?)(?<=\S)\*\*/).flatMap((b) =>
    cut(b.text, /__(?=\S)([^]+?)(?<=\S)__/).map((i) => ({
      text: i.text.split(NAME_TAG).join(name),
      bold: b.on,
      italic: i.on,
    })),
  );
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Telegram HTML: foydalanuvchi matni teg bo'lib ketmaydi */
export const textHtml = (text: string, name: string) =>
  textParts(text, name)
    .map((p) => {
      const i = p.italic ? `<i>${esc(p.text)}</i>` : esc(p.text);
      return p.bold ? `<b>${i}</b>` : i;
    })
    .join("");
