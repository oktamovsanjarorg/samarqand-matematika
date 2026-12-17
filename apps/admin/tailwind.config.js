import preset from "@samarqand/ui-tokens/preset";

/** @type {import('tailwindcss').Config} */
export default {
  presets: [preset],
  // R-01: umumiy komponentlar klasslari ham shu ilovaning CSS'iga tushadi
  content: ["./index.html", "./src/**/*.{ts,tsx}", "../../packages/ui/src/**/*.tsx"],
};
