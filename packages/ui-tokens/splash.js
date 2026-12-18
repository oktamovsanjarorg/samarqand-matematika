import { createHash } from "node:crypto";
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
 * t1218: asosiy shrift (lotin, variable) HTML bilan birga so'raladi. Aks holda u CSS yuklanib sahifa chizilgandan
 * keyin topiladi: sekin internetda bir aylanish kech keladi va matn chizilgach shrift almashadi.
 */
function fontPreload(bundle, base) {
  const font = Object.keys(bundle ?? {}).find((f) => /-latin-wght-normal-[^/]+\.woff2$/.test(f));
  return font ? `<link rel="preload" href="${base}${font}" as="font" type="font/woff2" crossorigin>` : "";
}

/**
 * T-365: tez birinchi ekran (Mini App va admin).
 * 1. Logotip, uslubi va tokenlar index.html ichida: tarmoqdan hech narsa kutmay chiziladi.
 * 2. Asosiy CSS havolasi logotipdan keyin turadi: head'dagi CSS butun sahifani, shu jumladan logotipni to'sardi.
 *    Modul skripti baribir CSS'ni kutadi, shuning uchun uslubsiz sahifa ko'rinmaydi.
 * 3. zod birinchi ekran fayliga qaytib tushsa (~90 KB), build to'xtaydi.
 * 4. `boot` (T-370): birinchi chizilishdan oldin ishlaydigan skript alohida fayl bo'ladi (nomi hash bilan, bir yil
 *    keshda). Admin CSP'si ichki skriptni to'sadi: index.html da shunday skript qolsa, build to'xtaydi.
 */
export function splash({ boot } = {}) {
  const source = boot && readFileSync(boot, "utf8");
  const file = boot && `assets/boot-${createHash("sha256").update(source).digest("hex").slice(0, 8)}.js`;
  let base = "/";
  return {
    name: "splash",
    configResolved(config) {
      base = config.base;
    },
    configureServer(server) {
      if (!boot) return;
      server.middlewares.use(base + file, (_req, res) => {
        res.setHeader("Content-Type", "text/javascript");
        res.end(source);
      });
    },
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        if (boot && !ctx.server && /<script(?![^>]*\ssrc=)[^>]*>/.test(html))
          throw new Error(
            "T-370: index.html da ichki skript bor: prod'da CSP uni to'sadi. boot.js ga yozing",
          );
        const css = html.match(/\s*<link rel="stylesheet"[^>]*>/g) ?? [];
        const rest = css.reduce((h, link) => h.replace(link, ""), html);
        const style = `<style>${squeeze(read("./tokens.css"))} ${squeeze(read("./splash.css"))}</style>`;
        return rest
          .replace(
            /<title>/,
            () =>
              `${style}\n    ${fontPreload(ctx.bundle, base)}${boot ? `<script src="${base}${file}"></script>\n    ` : ""}<title>`,
          )
          .replace(
            '<div id="root">',
            () => `${squeeze(read("./splash.html"))}${css.join("")}\n    <div id="root">`,
          );
      },
    },
    generateBundle(_options, bundle) {
      if (boot) this.emitFile({ type: "asset", fileName: file, source });
      const heavy = zodInEntry(bundle);
      if (heavy)
        this.error(
          `T-365: zod birinchi ekran fayliga tushdi (${heavy}). O'zgarmasni shared'da sxemadan ajrating: *-consts.ts`,
        );
    },
  };
}
