import { useProgress } from "../../../lib/me";
import { ActivityCard } from "./ActivityCard";
import { Badges } from "./Badges";
import { ProgressTiles } from "./ProgressTiles";

/** "Yutuqlarim" (T-169; T-344 dan Profilda): faollik, o'zlashtirish, nishonlar */
export function ProgressSection() {
  const q = useProgress();
  if (!q.data) return q.isFetching ? <div className="skeleton h-48" aria-busy="true" /> : null;
  return (
    <section className="space-y-2" aria-labelledby="progress-h" data-testid="progress">
      <h2 id="progress-h" className="px-1 text-[15px] font-extrabold">
        Yutuqlarim
      </h2>
      <ActivityCard p={q.data} />
      <ProgressTiles p={q.data} />
      <Badges badges={q.data.badges} />
    </section>
  );
}
