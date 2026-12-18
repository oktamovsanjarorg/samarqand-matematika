import { ChevronDown } from "lucide-react";
import { FAQ } from "../content";

export function Faq() {
  return (
    <section id="savollar" aria-labelledby="q-h" className="mt-2.5 bg-section">
      <div className="wrap py-3.5 md:py-[38px]">
        <h2 id="q-h" className="text-block md:text-title">
          Koʻp beriladigan savollar
        </h2>
        <div className="mt-2 max-w-3xl">
          {FAQ.map(({ q, a }) => (
            <details key={q} className="group border-t border-line first:border-t-0">
              <summary className="flex min-h-row cursor-pointer list-none items-center justify-between gap-4 font-[550]">
                {q}
                <ChevronDown size={20} className="shrink-0 transition group-open:rotate-180" aria-hidden />
              </summary>
              <p className="pb-3.5 text-hint">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
