import { SEES } from "../content";

/** Ota-ona va o'quvchi nimani ko'radi (sayt-01). Xodim paneli haqida gap yo'q (T-174) */
export function Seen() {
  return (
    <section id="ota-onalar" aria-labelledby="ota-onalar-h" className="mt-2.5 bg-section">
      <div className="wrap py-3.5 md:py-[38px]">
        <h2 id="ota-onalar-h" className="text-block md:text-title">
          Ota-ona va oʻquvchi nimani koʻradi
        </h2>
        <ul className="mt-1 grid gap-0 md:mt-6 md:grid-cols-3 md:gap-9">
          {SEES.map(({ Icon, title, text }) => (
            <li key={title} className="flex items-center gap-3 py-3 md:items-start md:py-0">
              <span className="grid h-8 w-8 shrink-0 place-items-center text-brand">
                <Icon size={22} aria-hidden />
              </span>
              <div>
                <h3 className="font-[550] md:text-xl md:font-semibold">{title}</h3>
                <p className="text-sub text-hint md:mt-1.5 md:text-base">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
