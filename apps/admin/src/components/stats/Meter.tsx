import { Link } from "react-router-dom";

/** Nom, o'ngda qiymat va ostida chiziq (panel-20). `low`: past ko'rsatkich qizil */
export function Meter(p: {
  name: string;
  value: string;
  percent: number;
  low?: boolean;
  to?: string;
  linkLabel?: string;
  testId?: string;
}) {
  const body = (
    <>
      <span className="mb-1 flex justify-between gap-2">
        <span className="min-w-0 truncate">{p.name}</span>
        <b className="shrink-0 tabular-nums">{p.value}</b>
      </span>
      <span className="block h-1.5 overflow-hidden rounded-full bg-track" aria-hidden="true">
        <span
          className={`block h-full ${p.low ? "bg-danger" : "bg-brand"}`}
          style={{ width: `${Math.min(100, p.percent)}%` }}
        />
      </span>
    </>
  );
  return (
    <li data-testid={p.testId}>
      {p.to ? (
        <Link to={p.to} aria-label={p.linkLabel} className="tap block py-1.5">
          {body}
        </Link>
      ) : (
        <div className="py-1.5">{body}</div>
      )}
    </li>
  );
}
