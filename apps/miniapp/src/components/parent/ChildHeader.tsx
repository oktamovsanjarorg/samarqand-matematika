import type { ChildView } from "@samarqand/shared";
import { Avatar } from "@samarqand/ui";

/** Farzand sarlavhasi; boshqa farzandlar o'ng tomonda, bir bosishda (T-350) */
export function ChildHeader(p: {
  child: ChildView;
  group: string | undefined;
  others: ChildView[];
  onPick: (studentId: string) => void;
}) {
  return (
    <header className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pt-3">
      <Avatar id={p.child.studentId} name={p.child.name} />
      <div className="min-w-0 flex-1 basis-40">
        <h1 className="break-words text-title">{p.child.name}</h1>
        {p.group && <p className="text-sub text-hint">{p.group}</p>}
      </div>
      {p.others.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Farzandlar">
          {p.others.map((c) => (
            <button
              key={c.studentId}
              type="button"
              onClick={() => p.onPick(c.studentId)}
              className="tap inline-flex min-h-11 items-center gap-2 rounded-full bg-section py-1 pl-1 pr-3 text-sub font-semibold"
            >
              <Avatar id={c.studentId} name={c.name} />
              {c.name.split(" ")[0]}
            </button>
          ))}
        </div>
      )}
    </header>
  );
}
