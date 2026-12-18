import { Panjara, type PanjaraCell } from "@samarqand/ui";
import { HERO_TEXT, HERO_TITLE } from "../content";
import { BotButton } from "./BotButton";
import { Logo } from "./Logo";

/** 16 ta dars: 15 tasiga keldi, bittasiga kechikdi (sayt-01: "Har uchburchak bitta dars") */
const SAMPLE: PanjaraCell[] = Array.from({ length: 16 }, (_, i) => (i === 8 ? "half" : "full"));
const LABEL = "Namuna: 16 ta darsning 15 tasiga oʻz vaqtida keldi, bittasiga kechikdi";

export function Hero() {
  return (
    <section className="relative isolate overflow-hidden bg-brand text-white">
      <Logo
        strokeWidth={7}
        className="absolute -bottom-[60px] right-5 -z-10 hidden w-[560px] opacity-[0.14] md:block"
      />
      <div className="wrap py-[30px] pb-[34px] md:py-16">
        <h1 className="max-w-[720px] text-big font-bold md:text-[60px] md:leading-[1.06]">{HERO_TITLE}</h1>
        <p className="mt-3 max-w-[560px] text-[16.5px] text-white/90 md:mt-[18px] md:text-xl">{HERO_TEXT}</p>
        <BotButton inverse className="mt-5 w-full md:w-auto" />
        <div className="mt-[22px] md:mt-[34px]">
          <div className="md:hidden">
            <Panjara cells={SAMPLE} label={LABEL} side={34} onBrand />
          </div>
          <div className="hidden md:block">
            <Panjara cells={SAMPLE} label={LABEL} side={46} onBrand />
          </div>
        </div>
        <p className="mt-2 text-sub text-white/85">Har uchburchak bitta dars</p>
      </div>
    </section>
  );
}
