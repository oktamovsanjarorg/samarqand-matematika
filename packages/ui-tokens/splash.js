import { readFileSync } from "node:fs";
import { URL } from "node:url";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const squeeze = (s) =>
  s
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .trim();

/** Birinchi ekran fayllarida (index va u statik import qilganlar) zod bormi */
function zodInEntry(bundle) {
  const seen = new Set();
  const queue = Object.values(bundle).filter((c) => c.type === "chunk" && c.isEntry);
  for (const chunk of queue) {
    if (seen.has(chunk.fileName)) continue;
    seen.add(chunk.fileName);
    if (Object.keys(chunk.modules).some((id) => id.includes("/node_modules/zod/"))) return chunk.fileName;
    queue.push(...chunk.imports.map((f) => bundle[f]).filter((c) => c?.type === "chunk"));
  }
  return null;
}

/**
 * T-365: tez birinchi ekran (Mini App va admin).
 * 1. Logotip, uslubi va tokenlar index.html ichida: tarmoqdan hech narsa kutmay chiziladi.
 * 2. Asosiy CSS havolasi logotipdan keyin turadi: head'dagi CSS butun sahifani, shu jumladan logotipni to'sardi.
 *    Modul skripti baribir CSS'ni kutadi, shuning uchun uslubsiz sahifa ko'rinmaydi.
 * 3. zod birinchi ekran fayliga qaytib tushsa (~90 KB), build to'xtaydi.
 */
export function splash() {
  return {
    name: "splash",
    transformIndexHtml: {
      order: "post",
      handler(html) {
        const css = html.match(/\s*<link rel="stylesheet"[^>]*>/g) ?? [];
        const rest = css.reduce((h, link) => h.replace(link, ""), html);
        const style = `<style>${squeeze(read("./tokens.css"))} ${squeeze(read("./splash.css"))}</style>`;
        return rest
          .replace(/<title>/, () => `${style}\n    <title>`)
          .replace(
            '<div id="root">',
            () => `${squeeze(read("./splash.html"))}${css.join("")}\n    <div id="root">`,
          );
      },
    },
    generateBundle(_options, bundle) {
      const file = zodInEntry(bundle);
      if (file)
        this.error(
          `T-365: zod birinchi ekran fayliga tushdi (${file}). O'zgarmasni shared'da sxemadan ajrating: *-consts.ts`,
        );
    },
  };
}
