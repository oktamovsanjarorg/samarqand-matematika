import type { ReactNode } from "react";

/** Kirish sahifalari (panel-24): logotip, nom va ostida oq blok */
export function CenteredCard(p: { title: string; sub?: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-sm flex-col justify-center gap-4 py-8">
      <div className="space-y-2 px-6 text-center">
        <img src="/admin/logo.jpg" alt="Samarqand matematika maktabi" className="mx-auto h-32 w-32" />
        <h1 className="text-title">{p.title}</h1>
        {p.sub && <p className="text-hint">{p.sub}</p>}
      </div>
      <div className="space-y-3 bg-section px-4 py-4 md:rounded-block">{p.children}</div>
    </main>
  );
}
