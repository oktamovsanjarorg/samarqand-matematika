import type { AdminOfflineTestDetail } from "@samarqand/shared";
import { Block, List, Row } from "@samarqand/ui";
import { fmtScore } from "../../../lib/offline";
import { RaschTable } from "../RaschTable";
import { hardest, QuestionGrid } from "../TestStats";

const sectionOf = (t: AdminOfflineTestDetail, q: number) =>
  t.sections.find((s) => s.questions.includes(q))?.title;

/** panel-16, "Savollar": har savol panjarasi, eng qiyinlari, Rasch tahlili */
export function Questions({ t }: { t: AdminOfflineTestDetail }) {
  return (
    <>
      <Block title="Har savol">
        <QuestionGrid t={t} />
        <p className="mt-2.5 text-sub text-hint">
          Foiz: nechta oʻquvchi toʻgʻri yechgani. Qizil: yarmidan kami.
        </p>
      </Block>
      <Block title="Eng qiyin savollar" flush>
        <List>
          {hardest(t, 8).map((x) => (
            <Row
              key={x.q}
              title={`${x.q}-savol${sectionOf(t, x.q) ? `, ${sectionOf(t, x.q)}` : ""}`}
              sub={x.blankPct ? `${fmtScore(x.blankPct)}% boʻsh qoldirgan` : undefined}
              value={
                <span className={x.correctPct < 50 ? "text-danger" : ""}>{Math.round(x.correctPct)}%</span>
              }
            />
          ))}
        </List>
      </Block>
      {t.scoring === "RASCH" && (
        <Block title="Rasch tahlili">
          <RaschTable t={t} />
        </Block>
      )}
    </>
  );
}
