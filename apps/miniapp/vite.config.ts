import { splash } from "@samarqand/ui-tokens/splash";
import react from "@vitejs/plugin-react";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

/** Kamdan-kam o'zgaradigan va har sahifada kerak kutubxonalar (pnpm yo'li: node_modules/.pnpm/x/node_modules/x) */
const VENDOR = /node_modules\/(react|react-dom|scheduler|react-router|react-router-dom|@tanstack\/[^/]+)\//;

/**
 * t1218: oxirgi ma'lum holat keshi (lib/query-cache.ts) versiyasi. Kesh faqat ma'lumot shakli o'zgarganda
 * eskiradi: API tiplari (packages/shared) va so'rov kalitlari (src/lib). Avval build hash'i edi va har deploy
 * (kuniga bir necha marta) keshni o'chirardi: ilova keyingi ochilishda yana skelet va kirishni kutardi.
 */
function cacheVersion(): string {
  const hash = createHash("sha256");
  for (const dir of ["../../packages/shared/src", "./src/lib"]) {
    const root = fileURLToPath(new URL(dir, import.meta.url));
    const files = readdirSync(root, { recursive: true, encoding: "utf8" });
    for (const f of files.filter((x) => x.endsWith(".ts") && !x.endsWith(".test.ts")).sort())
      hash.update(f).update(readFileSync(join(root, f)));
  }
  return hash.digest("hex").slice(0, 12);
}

export default defineConfig({
  define: { "import.meta.env.VITE_CACHE_VERSION": JSON.stringify(cacheVersion()) },
  plugins: [react(), splash()],
  build: {
    rollupOptions: {
      output: {
        // T-189: kutubxonalar alohida faylda: deploy'da faqat ilova kodi o'zgaradi, vendor brauzer keshida qoladi
        manualChunks: (id) => (VENDOR.test(id) ? "vendor" : undefined),
      },
    },
  },
  resolve: {
    // shared paketi TS manbasidan olinadi (CJS build'siz)
    alias: {
      "@samarqand/shared": fileURLToPath(new URL("../../packages/shared/src/index.ts", import.meta.url)),
      "@samarqand/math": fileURLToPath(new URL("../../packages/math/src/index.ts", import.meta.url)),
    },
  },
  server: {
    port: 5190,
    host: "127.0.0.1",
    // cloudflared tunnel orqali ochilganda host tekshiruvi to'smasligi uchun
    allowedHosts: true,
    proxy: { "/api": "http://127.0.0.1:4300" },
  },
});
