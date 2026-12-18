import { describeResponse, type ReviewItem, awayLabel } from "@samarqand/shared";
import { Block, Button, Tag } from "@samarqand/ui";
import { useState } from "react";
import { useGrade } from "../../lib/review";
import { Foot } from "../offline/paper/Foot";
import { MathText } from "../MathText";
import { ProtectedImage } from "../ProtectedImage";
import { AiBox } from "./AiBox";
import { StudentLink } from "../BackNav";

function Line({ label, text }: { label: string; text: string | null }) {
  return (
    <p>
      <span className="text-hint">{label}: </span>
      {text ? (
        <MathText text={text} className="inline" />
      ) : (
        <span className="text-hint">javob berilmagan</span>
      )}
    </p>
  );
}

/** Belgilar: faqat e'tibor kerak bo'lsa (shubha, bir xil xato, tarixdan farq, ilovadan chiqish) */
export function Flags({ item }: { item: ReviewItem }) {
  const { signals: s } = item;
  return (
    <div className="flex flex-wrap gap-1">
      {item.ai?.suspected && <Tag tone="bad">Shubha</Tag>}
      {s.sameWrong > 0 && <Tag tone="warn">Bir xil xato: yana {s.sameWrong} kishi</Tag>}
      {s.historyJump && <Tag tone="warn">Tarixdan keskin farq</Tag>}
      {s.away && <Tag tone="warn">Ilovadan chiqqan: {awayLabel(s.away)}</Tag>}
      {item.decision && <Tag tone="ok">Ustoz: {item.decision.points} ball</Tag>}
    </div>
  );
}

/** Ball qo'yish: 1 yoki 0, ixtiyoriy izoh (o'quvchi oyna yopilgach ko'radi). Saqlangach `onDone` */
function GradeFoot({ item, testId, onDone }: { item: ReviewItem; testId: string; onDone: () => void }) {
  const [note, setNote] = useState(item.decision?.note ?? "");
  const grade = useGrade(testId);
  return (
    <Foot>
      <div className="flex gap-2">
        {([1, 0] as const).map((points) => (
          <Button
            key={points}
            wide
            variant={points ? "primary" : "secondary"}
            disabled={grade.isPending}
            onClick={() => grade.mutate({ item, points, note }, { onSuccess: onDone })}
          >
            {points} ball
          </Button>
        ))}
      </div>
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Oʻquvchiga izoh, ixtiyoriy"
        aria-label="Izoh"
        className="min-h-btn w-full rounded-ctl border border-field bg-section px-3 text-base"
      />
      {grade.error && (
        <p className="text-sub text-danger" role="alert">
          {grade.error.message}
        </p>
      )}
    </Foot>
  );
}

/** panel-17: bitta ekranda bitta yechim: savol, javob, rasm, AI fikri; pastda ball */
export function ReviewCard({
  item,
  testId,
  onDone,
}: {
  item: ReviewItem;
  testId: string;
  onDone: () => void;
}) {
  return (
    <>
      <div className="flex flex-col gap-2.5" data-testid="review-item">
        <Block
          title={item.student.name}
          action={
            <StudentLink id={item.student.userId} className="text-sub font-semibold text-link">
              Kartasi
            </StudentLink>
          }
        >
          <p className="mb-1.5 font-semibold">{item.order + 1}-savol</p>
          <MathText text={item.question.text} className="text-sm" />
          <div className="mt-2 space-y-1">
            <Line label="Javob" text={describeResponse(item.question, item.response)} />
            {item.correctAnswer !== null && (
              <Line label="Toʻgʻri javob" text={describeResponse(item.question, item.correctAnswer)} />
            )}
          </div>
          <p className="mt-2 text-sub text-hint">
            Avtomatik: {item.autoPoints} ball{item.photos.length === 0 ? " (yechim rasmi yoʻq)" : ""}
          </p>
          <div className="mt-2">
            <Flags item={item} />
          </div>
        </Block>
        {item.photos.length > 0 && (
          <Block title="Yechim rasmi">
            <div className="flex flex-wrap gap-2">
              {item.photos.map((id, i) => (
                <ProtectedImage key={id} path={`/admin/weekly/photos/${id}`} alt={`Yechim rasmi ${i + 1}`} />
              ))}
            </div>
          </Block>
        )}
        <Block title="AI fikri">
          <AiBox ai={item.ai} />
        </Block>
      </div>
      <GradeFoot key={`${item.attemptId}:${item.questionId}`} item={item} testId={testId} onDone={onDone} />
    </>
  );
}
