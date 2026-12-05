import { scheduleHint } from "@samarqand/shared";
import { CalendarCheck, CircleAlert } from "lucide-react";

/** T-269: jadval matnini tizim qanday tushungani (yozayotganda yangilanadi) */
export function ScheduleHint({ schedule }: { schedule: string }) {
  const h = scheduleHint(schedule);
  const Icon = h.ok ? CalendarCheck : CircleAlert;
  return (
    <p
      className={`flex items-center gap-1.5 text-xs ${h.ok ? "text-hint" : "text-accent"}`}
      data-testid="schedule-hint"
      aria-live="polite"
    >
      <Icon size={14} className="shrink-0" /> {h.text}
    </p>
  );
}
