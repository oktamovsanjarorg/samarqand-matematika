import { type ReviewItem } from "@samarqand/shared";
import { Avatar, Block, List, Row, Tag } from "@samarqand/ui";

/** Qator tagi: qaysi signal bo'yicha shubhali */
function flagLabel(i: ReviewItem): string | null {
  if (i.ai?.suspected) return "shubhali";
  if (i.signals.sameWrong > 0) return "bir xil xato";
  if (i.signals.historyJump) return "tarixdan farq";
  if (i.signals.away) return "ilovadan chiqqan";
  return null;
}

const OUTCOME = { CORRECT: "javobi toʻgʻri", WRONG: "javobi xato", MANUAL: "" } as const;
const outcome = (i: ReviewItem) => (i.autoResult ? OUTCOME[i.autoResult] : "");

/** Tekshiriladigan javoblar: ism, savol raqami va nima uchun e'tibor kerak */
export function ReviewList(p: { items: ReviewItem[]; onOpen: (i: ReviewItem) => void }) {
  return (
    <Block flush>
      <List label="Javoblar">
        {p.items.map((i) => (
          <Row
            key={`${i.attemptId}:${i.questionId}`}
            icon={<Avatar id={i.student.userId} name={i.student.name} />}
            title={i.student.name}
            sub={[`${i.order + 1}-savol`, outcome(i)].filter(Boolean).join(", ")}
            value={
              i.decision ? (
                <Tag tone="ok">{i.decision.points} ball</Tag>
              ) : (
                flagLabel(i) && <Tag tone="warn">{flagLabel(i)}</Tag>
              )
            }
            onClick={() => p.onOpen(i)}
            testId="review-row"
          />
        ))}
      </List>
    </Block>
  );
}
