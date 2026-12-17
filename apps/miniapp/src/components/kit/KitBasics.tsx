import { Avatar, Block, Button, Count, ErrorState, Field, IconButton, Tag } from "@samarqand/ui";
import { Bell, Plus } from "lucide-react";

const SIZES = [
  ["text-big", "Katta son 33"],
  ["text-title", "Sahifa nomi 23"],
  ["text-block", "Blok nomi 16"],
  ["text-body", "Asosiy matn 15: oʻquvchi, oʻgʻil, gʻalaba"],
  ["text-sub", "Ikkinchi matn 13,5"],
  ["text-cap", "Eng kichik 12,5"],
  ["text-nav", "Pastki menyu 11,5"],
] as const;

/** Shrift, tugma, maydon, belgi, avatar va xato holati */
export function KitBasics() {
  return (
    <>
      <Block title="Shrift: Commissioner" testId="kit-type">
        <div className="flex flex-col gap-1.5">
          {SIZES.map(([cls, text]) => (
            <p key={cls} className={cls}>
              {text}
            </p>
          ))}
        </div>
      </Block>
      <Block title="Tugmalar" testId="kit-buttons">
        <div className="flex flex-col gap-2.5">
          <Button wide>Saqlash va xabar yuborish</Button>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" icon={<Plus size={19} aria-hidden />}>
              Qoʻshish
            </Button>
            <Button variant="danger" size="sm">
              Oʻchirish
            </Button>
            <Button size="sm" disabled>
              Yuborilmoqda
            </Button>
            <IconButton label="Xabarlar" icon={<Bell size={22} aria-hidden />} badge={3} />
          </div>
        </div>
      </Block>
      <Block title="Maydon va belgilar">
        <div className="flex flex-col gap-3">
          <Field label="Ism" placeholder="Ism va familiya" />
          <Field label="Telefon" defaultValue="90 12" error="Raqam 9 xonali boʻlsin: 90 123 45 67" />
          <div className="flex flex-wrap items-center gap-2">
            <Tag>Qogʻozda</Tag>
            <Tag tone="ok">Toʻlangan</Tag>
            <Tag tone="warn">Kechikdi</Tag>
            <Tag tone="bad">Qarz</Tag>
            <Count n={5} />
            <Avatar id="kit-1" name="Oʻquvchi" />
            <Avatar id="kit-2" name="Ota Ona" large />
          </div>
        </div>
      </Block>
      <Block title="Xato holati">
        <ErrorState
          message="Internet yoʻq. Ulanish tiklangach qayta urinib koʻring."
          onRetry={() => undefined}
        />
      </Block>
    </>
  );
}
