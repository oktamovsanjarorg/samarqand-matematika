import { formatSum, type IncomeForecast } from "@samarqand/shared";
import { Block, Hero } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import { tashkentToday } from "../../lib/groups";
import { usePaymentStats } from "../stats/PaymentSection";

const MONTHS = [
  "Yanvarda",
  "Fevralda",
  "Martda",
  "Aprelda",
  "Mayda",
  "Iyunda",
  "Iyulda",
  "Avgustda",
  "Sentabrda",
  "Oktabrda",
  "Noyabrda",
  "Dekabrda",
];

function Progress({ f }: { f: IncomeForecast }) {
  const left = f.unpaid.sumUzs + f.due.sumUzs;
  const total = f.receivedUzs + left;
  if (!left) return null;
  return (
    <>
      <div className="my-2 h-1.5 overflow-hidden rounded-full bg-white/25" aria-hidden="true">
        <div className="h-full bg-white" style={{ width: `${Math.round((f.receivedUzs / total) * 100)}%` }} />
      </div>
      <p className="text-sub text-white/85">
        Kutilgani {formatSum(total)}, yana {formatSum(left)} qoldi
      </p>
      {f.noPrice > 0 && (
        <p className="text-cap text-white/85">
          {f.noPrice} oʻquvchi hisobga kirmadi: guruhida narx yoʻq va oldin toʻlamagan.{" "}
          <Link to="/groups" className="font-semibold underline">
            Guruh narxini kiriting
          </Link>
        </p>
      )}
    </>
  );
}

/** BR-S13: guruhda bo'lmaganlardan tushgan pul kutilganga kirmaydi, lekin yashirilmaydi */
function Outside({ f }: { f: IncomeForecast }) {
  if (!f.outsideUzs) return null;
  return (
    <p className="text-cap text-white/85" data-testid="forecast-outside">
      Yana {formatSum(f.outsideUzs)} soʻm guruhda boʻlmaganlardan tushdi (hisobga kirmadi)
    </p>
  );
}

/** Kompyuterda yonidagi ikki son (panel-11) */
function Counts() {
  const q = usePaymentStats(tashkentToday().slice(0, 7));
  if (!q.data) return null;
  const { now } = q.data;
  return (
    <div className="hidden gap-2.5 md:contents">
      <Block title="Toʻlagan">
        <p className="text-title">
          {now.paying} <span className="text-sub text-hint">/ {now.accepted}</span>
        </p>
        <p className="text-sub text-hint">
          oʻquvchi toʻlagan{now.free > 0 ? `, yana ${now.free} tasi bepul` : ""}
        </p>
      </Block>
      <Block title="Yaqinda tugaydi">
        <p className="text-title">{now.expiring}</p>
        <Link to="/payments?filter=expiring" className="text-sub font-semibold text-link">
          kishining muddati 7 kunda tugaydi
        </Link>
      </Block>
    </div>
  );
}

/** R-08 (panel-10): shu oy tushumi va kutilayotgani (T-364, BR-B05, BR-B11): faqat ustozga */
export function PaymentsHero() {
  const q = useQuery({
    queryKey: ["income", "forecast"],
    queryFn: () => api.get<IncomeForecast>("/admin/income/forecast"),
  });
  if (!q.data) return null;
  const month = MONTHS[Number(tashkentToday().slice(5, 7)) - 1];
  return (
    <section className="grid gap-2.5 md:grid-cols-3" aria-label="Toʻlovlar statistikasi">
      <Hero testId="forecast" label={`${month} tushgan`} value={`${formatSum(q.data.receivedUzs)} soʻm`}>
        <Progress f={q.data} />
        <Outside f={q.data} />
        <Link to="/stats" className="mt-1 inline-block text-sub font-semibold underline">
          Batafsil statistika
        </Link>
      </Hero>
      <Counts />
    </section>
  );
}
