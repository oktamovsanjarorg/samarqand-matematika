import type { ReactNode } from "react";
import { LogoMark } from "../../components/LogoMark";

/** Kirish ekrani: peshtoq belgisi, savol va ostida bloklar */
export function Screen(props: { title: string; sub: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-full max-w-xl flex-col gap-2.5 pb-safe-bottom pt-safe-top">
      <header className="flex flex-col items-center gap-2.5 px-6 pb-2.5 pt-8 text-center">
        <LogoMark className="w-[104px] text-brand" />
        <h1 className="text-title">{props.title}</h1>
        <p className="text-hint">{props.sub}</p>
      </header>
      {props.children}
    </main>
  );
}
