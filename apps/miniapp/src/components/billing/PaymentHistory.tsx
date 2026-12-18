import { formatSum, type MyPayment, type PaymentStatus } from "@samarqand/shared";
import { Block, Button, List, Row, Tag } from "@samarqand/ui";
import { Banknote, CreditCard } from "lucide-react";
import { useCancelPayment } from "../../lib/billing";
import { uzDay } from "../../lib/today";
import { resultDay } from "../results/results";

/** Tasdiqlangan to'lovda belgi yo'q: belgi faqat e'tibor kerak bo'lsa (DESIGN.md) */
const STATUS: Partial<Record<PaymentStatus, { label: string; tone: "warn" | "bad" }>> = {
  PENDING: { label: "Tekshirilmoqda", tone: "warn" },
  REJECTED: { label: "Rad etildi", tone: "bad" },
};

/** Kim yuborgani (T-121): ota-ona sahifasida farzand yuborgani, o'quvchida ota-ona yuborgani belgilanadi */
const by = (p: MyPayment, parent: boolean) =>
  parent ? (p.byParent ? null : "Farzandingiz yubordi") : p.byParent ? "Ota-onangiz yubordi" : null;

interface Props {
  payments: MyPayment[];
  base: string;
  parent: boolean;
}

/** parent: ota-ona faqat o'zi yuborgan chekni bekor qiladi (BR-B07) */
export function PaymentHistory({ payments, base, parent }: Props) {
  const cancel = useCancelPayment(base);
  if (payments.length === 0) return null;
  return (
    <Block flush title="Toʻlovlar tarixi" testId="history">
      <List>
        {payments.map((p) => {
          const Icon = p.method === "CASH" ? Banknote : CreditCard;
          const status = STATUS[p.status];
          const who = p.method === "CASH" ? null : by(p, parent);
          return (
            <Row
              key={p.id}
              icon={<Icon size={22} aria-hidden />}
              title={uzDay(resultDay(p.createdAt))}
              sub={
                <>
                  {p.planName}, {p.method === "CASH" ? "naqd" : "karta"}
                  {who && <span className="block">{who}</span>}
                  {p.reviewNote && <span className="block text-danger">Sabab: {p.reviewNote}</span>}
                  {p.status === "PENDING" && (!parent || p.byParent) && (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="mt-1.5"
                      onClick={() => cancel.mutate(p.id)}
                      disabled={cancel.isPending}
                    >
                      Chekni bekor qilish
                    </Button>
                  )}
                </>
              }
              value={
                <span className="flex flex-col items-end gap-1">
                  {formatSum(p.amountUzs)}
                  {status && <Tag tone={status.tone}>{status.label}</Tag>}
                </span>
              }
            />
          );
        })}
      </List>
      {cancel.error && <p className="px-4 pb-3 text-sub text-danger">{cancel.error.message}</p>}
    </Block>
  );
}
