import type { StudentQuickRow } from "@samarqand/shared";
import { Block, Button, List, Note, Row } from "@samarqand/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, ListOrdered, Save, Timer } from "lucide-react";
import { QUICK_LIST, startQuick } from "../../lib/quick";
import { formatStamp } from "../../lib/time";
import { Foot } from "../Foot";
import { Screen, ScreenHead } from "../Screen";

function Facts({ t }: { t: StudentQuickRow }) {
  return (
    <Block flush>
      <List>
        <Row icon={<ListOrdered size={22} aria-hidden />} title={`${t.questionCount} ta savol`} />
        <Row
          icon={<Timer size={22} aria-hidden />}
          title={t.durationMin ? `${t.durationMin} daqiqa` : "Vaqt cheklanmagan"}
          sub={t.durationMin ? "Boshlagan zahoti vaqt ketadi" : undefined}
        />
        {t.closesAt && (
          <Row
            icon={<CalendarClock size={22} aria-hidden />}
            title={`${formatStamp(t.closesAt)} gacha ochiq`}
          />
        )}
        <Row
          icon={<Save size={22} aria-hidden />}
          title="Bir marta topshiriladi"
          sub="Ilova yopilsa ham javoblar saqlanadi"
        />
      </List>
    </Block>
  );
}

/** Boshlashdan oldin (ilova-05): nima kutilyapti va bitta tugma */
export function QuickIntro({ t }: { t: StudentQuickRow }) {
  const qc = useQueryClient();
  const start = useMutation({
    mutationFn: () => startQuick(t.id),
    onSuccess: () => qc.invalidateQueries({ queryKey: QUICK_LIST }),
  });
  return (
    <Screen>
      <ScreenHead title={t.title} />
      <Facts t={t} />
      <div className="px-4">
        {t.window === "upcoming" && t.opensAt && <Note>Test {formatStamp(t.opensAt)} da ochiladi</Note>}
        {t.window === "closed" && <Note tone="warn">Test yopilgan</Note>}
        {start.error && <Note tone="bad">{start.error.message}</Note>}
      </div>
      {t.window === "open" && (
        <Foot>
          <Button wide disabled={start.isPending} onClick={() => start.mutate()}>
            Boshlash
          </Button>
        </Foot>
      )}
    </Screen>
  );
}
