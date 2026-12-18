import { Hero } from "@samarqand/ui";
import type { ReactNode } from "react";
import { LogoMark } from "../LogoMark";
import { Screen, ScreenHead } from "../Screen";

/** Natija, hamma test turi uchun bitta ko'rinish (ilova-07): nom, ball, keyin panjara, bo'limlar, amallar */
export function ResultScreen(p: { title: string; sub: string; children: ReactNode }) {
  return (
    <Screen>
      <ScreenHead title={p.title} sub={p.sub} />
      {p.children}
    </Screen>
  );
}

/** Ball bloki: "21/30", ostida o'rin va boshqa qisqa ma'lumot */
export function ScoreHero(p: {
  value: string;
  max?: string;
  label?: string;
  testId: string;
  children?: ReactNode;
}) {
  return (
    <Hero
      label={p.label ?? "Sizning ballingiz"}
      testId={p.testId}
      value={
        <span className="text-[52px] leading-[1.1] tabular-nums">
          {p.value}
          {p.max && <span className="text-2xl text-white/80">/{p.max}</span>}
        </span>
      }
    >
      <LogoMark className="pointer-events-none absolute -bottom-6 -right-4 -z-10 w-52 text-white/15" />
      {p.children}
    </Hero>
  );
}
