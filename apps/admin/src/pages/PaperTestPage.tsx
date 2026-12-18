import { BackLink } from "../components/BackNav";
import { StepFile } from "../components/offline/paper/StepFile";
import { StepNames } from "../components/offline/paper/StepNames";
import { StepPublish } from "../components/offline/paper/StepPublish";
import { usePaper, type Step } from "../components/offline/paper/usePaper";
import { Bleed, PageHead } from "../components/today/LinkRow";

const SUBS: Record<Step, string> = {
  1: "1-qadam: fayl",
  2: "2-qadam: ismlarni tekshirish",
  3: "3-qadam: eʼlon",
};

function Progress({ step }: { step: Step }) {
  return (
    <div className="flex gap-1.5 px-4 md:px-0" aria-hidden="true">
      {[1, 2, 3].map((n) => (
        <span key={n} className={`h-1.5 flex-1 rounded-full ${n <= step ? "bg-brand" : "bg-track"}`} />
      ))}
    </div>
  );
}

/** R-10 (panel-14): qog'ozdagi test uch qadamda; oxirida o'quvchiga boradigan xabar ko'rinadi */
export function PaperTestPage() {
  const p = usePaper();
  return (
    <Bleed>
      <div className="px-4 md:px-0">
        {p.step === 1 ? (
          <BackLink to="/tests/new" label="Yangi test" />
        ) : (
          <button
            type="button"
            className="min-h-11 text-sm font-semibold text-link"
            onClick={() => p.setStep(p.step === 3 ? 2 : 1)}
          >
            ‹ Oldingi qadam
          </button>
        )}
      </div>
      <PageHead title={p.step === 1 ? "Qogʻozdagi test" : p.head.title} sub={SUBS[p.step]} />
      <Progress step={p.step} />
      {/* 1-qadam yashirin turadi: tanlangan fayl nomi orqaga qaytganda yo'qolmasin */}
      <div className={p.step === 1 ? "contents" : "hidden"}>
        <StepFile p={p} />
      </div>
      {p.step === 2 && <StepNames p={p} />}
      {p.step === 3 && <StepPublish p={p} />}
    </Bleed>
  );
}
