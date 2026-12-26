import {
  formatSum,
  type AdminPlan,
  type BillingCard,
  type ExamTemplate,
  type StaffRow,
} from "@samarqand/shared";
import { Block, List } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { Banknote, CreditCard, FileDown, GraduationCap, Shield, Tag } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { BackLink } from "../components/BackNav";
import { InviteCard } from "../components/dashboard/InviteCard";
import { CardForm } from "../components/settings/CardForm";
import { ExamTemplatesSection } from "../components/settings/ExamTemplatesSection";
import { PlansSection } from "../components/settings/PlansSection";
import { SalariesSection, useSalaries } from "../components/settings/SalariesSection";
import { StaffSection } from "../components/settings/StaffSection";
import { TransferSection } from "../components/settings/TransferSection";
import { Bleed, LinkRow, PageHead } from "../components/today/LinkRow";
import { api } from "../lib/api";
import { tashkentToday } from "../lib/groups";

const SECTIONS = {
  tarif: { title: "Tarif va narxlar", Icon: Tag, Body: PlansSection },
  karta: { title: "Toʻlov kartasi", Icon: CreditCard, Body: CardForm },
  yordamchi: { title: "Yordamchilar", Icon: Shield, Body: StaffSection },
  oylik: { title: "Shogirdlar oyligi", Icon: Banknote, Body: SalariesSection },
  imtihon: { title: "Imtihon shabloni", Icon: GraduationCap, Body: ExamTemplatesSection },
  malumot: { title: "Maʼlumotlarni yuklab olish", Icon: FileDown, Body: TransferSection },
} as const;

type Key = keyof typeof SECTIONS;
const isKey = (v: string | null): v is Key => !!v && v in SECTIONS;

const planText = (list: AdminPlan[]) => {
  const plan = list.find((p) => p.isActive);
  return plan ? `${plan.name}, ${formatSum(plan.priceUzs)} soʻm` : "Tarif yoʻq";
};

const cardText = ({ card }: { card: BillingCard | null }) =>
  card ? `${card.number.slice(0, 4)} •••• ${card.number.slice(-4)}` : "Kiritilmagan";

const staffText = (list: StaffRow[]) => `${list.filter((s) => s.role !== "TEACHER").length} kishi`;

const examText = (list: ExamTemplate[]) => list.find((e) => e.isActive)?.name ?? "Shablon yoʻq";

/** Qator ostidagi qisqa holat: bo'limni ochmasdan nima borligi ko'rinadi */
function useSummaries(): Record<Key, string | undefined> {
  const plans = useQuery({ queryKey: ["plans"], queryFn: () => api.get<AdminPlan[]>("/admin/plans") });
  const card = useQuery({
    queryKey: ["billing-card"],
    queryFn: () => api.get<{ card: BillingCard | null }>("/admin/billing-card"),
  });
  const staff = useQuery({ queryKey: ["staff"], queryFn: () => api.get<StaffRow[]>("/admin/staff") });
  const salaries = useSalaries(tashkentToday().slice(0, 7));
  const exams = useQuery({
    queryKey: ["exam-templates"],
    queryFn: () => api.get<ExamTemplate[]>("/admin/exam-templates"),
  });
  return {
    tarif: plans.data && planText(plans.data),
    karta: card.data && cardText(card.data),
    yordamchi: staff.data && staffText(staff.data),
    oylik: salaries.data && `Shu oy chiqarildi: ${formatSum(salaries.data.paidUzs)} soʻm`,
    imtihon: exams.data && examText(exams.data),
    malumot: "Oʻquvchi, davomat, toʻlov bitta faylda",
  };
}

function Hub() {
  const sub = useSummaries();
  return (
    <Bleed className="lg:max-w-2xl">
      <PageHead title="Sozlamalar" />
      <Block flush>
        <List label="Sozlamalar boʻlimlari">
          {(Object.keys(SECTIONS) as Key[]).map((k) => {
            const { title, Icon } = SECTIONS[k];
            return (
              <LinkRow
                key={k}
                to={`/settings?bolim=${k}`}
                title={title}
                sub={sub[k]}
                icon={<Icon size={20} aria-hidden="true" />}
              />
            );
          })}
        </List>
      </Block>
      <InviteCard />
    </Bleed>
  );
}

/** Sozlamalar (R-11, panel-23): bo'limlar ro'yxati, har bo'lim o'z sahifasida (`?bolim=`) */
export function SettingsPage() {
  const [params] = useSearchParams();
  const key = params.get("bolim");
  if (!isKey(key)) return <Hub />;
  const { title, Body } = SECTIONS[key];
  return (
    <Bleed className="lg:max-w-2xl">
      <div className="px-4 md:px-0">
        <BackLink to="/settings" label="Sozlamalar" />
      </div>
      <PageHead title={title} />
      <Body />
    </Bleed>
  );
}
