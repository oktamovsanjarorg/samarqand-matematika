import { Block, List, Row } from "@samarqand/ui";
import { CalendarX, ChevronRight, CircleHelp, Wallet } from "lucide-react";

const STUDENT = [
  { Icon: CalendarX, title: "Darsga kela olmayman", text: "Ustoz, keyingi darsga kela olmayman, chunki " },
  { Icon: Wallet, title: "Toʻlov haqida", text: "Ustoz, toʻlov haqida savolim bor: " },
  { Icon: CircleHelp, title: "Uy vazifasi boʻyicha savol", text: "Ustoz, uy vazifasida tushunmadim: " },
];
const PARENT = [
  {
    Icon: CalendarX,
    title: "Darsga kela olmaydi",
    text: "Ustoz, farzandim keyingi darsga kela olmaydi, chunki ",
  },
  { Icon: Wallet, title: "Toʻlov haqida", text: "Ustoz, toʻlov haqida savolim bor: " },
  { Icon: CircleHelp, title: "Oʻqishi haqida savol", text: "Ustoz, farzandimning oʻqishi haqida: " },
];

/** Bo'sh suhbat (R-04, ilova-10): tayyor boshlanish yozish maydoniga tushadi, yuborilmaydi */
export function Topics({ parent, onPick }: { parent: boolean; onPick: (text: string) => void }) {
  return (
    <div className="mt-auto">
      <Block flush title="Nima haqida yozasiz?">
        <List>
          {(parent ? PARENT : STUDENT).map((t) => (
            <Row
              key={t.title}
              icon={<t.Icon size={22} aria-hidden />}
              title={t.title}
              value={<ChevronRight size={18} className="text-hint" aria-hidden />}
              onClick={() => onPick(t.text)}
            />
          ))}
        </List>
      </Block>
    </div>
  );
}
