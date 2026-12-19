import type { BillingView } from "@samarqand/shared";
import { Block, List, Note, Row } from "@samarqand/ui";
import { ChevronDown, ChevronRight, CreditCard, MessageCircle } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ReceiptForm } from "./ReceiptForm";

interface Props {
  v: BillingView;
  base: string;
  /** O'quvchiga, to'lov yo'q bo'lsa: "Keyinroq to'layman" ustozga yozishga olib boradi */
  later?: boolean;
}

/** Karta yo'li bosilganda ochiladi: ko'pchilik naqd to'laydi (BR-B09). Chek kutilayotgan bo'lsa faqat holat */
export function CardPay({ v, base, later }: Props) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  if (v.payments.some((p) => p.status === "PENDING"))
    return (
      <Block testId="pending">
        <Note>Chekingiz tekshirilmoqda. Tasdiqlansa, bot orqali xabar keladi.</Note>
      </Block>
    );
  if (!v.online)
    return (
      <Block testId="online-off">
        <Note>Onlayn toʻlov hozir oʻchiq. Toʻlovni ustozga naqd bering.</Note>
      </Block>
    );
  const card = !!v.card && v.plans.length > 0;
  if (!card && !later) return null;
  const Arrow = open ? ChevronDown : ChevronRight;
  return (
    <>
      <Block flush>
        <List>
          {card && (
            <Row
              icon={<CreditCard size={22} aria-hidden />}
              title="Karta orqali toʻlash"
              sub="Pul oʻtkazib, chek rasmini yuborasiz"
              value={<Arrow size={18} className="text-hint" aria-hidden />}
              onClick={() => setOpen(!open)}
            />
          )}
          {later && (
            <Row
              icon={<MessageCircle size={22} aria-hidden />}
              title="Keyinroq toʻlayman"
              sub="Ustozga yozib qoʻyish"
              value={<ChevronRight size={18} className="text-hint" aria-hidden />}
              onClick={() => navigate("/messages")}
            />
          )}
        </List>
      </Block>
      {open && <ReceiptForm view={v} base={base} />}
    </>
  );
}
