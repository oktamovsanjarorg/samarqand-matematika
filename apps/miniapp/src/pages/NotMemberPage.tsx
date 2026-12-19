import { Block } from "@samarqand/ui";
import { Hourglass } from "lucide-react";
import { useRef, useState } from "react";
import { Composer } from "../components/messages/Composer";
import { Thread } from "../components/messages/Thread";
import { useMessages } from "../lib/messages";

/**
 * t1218: guruhga qo'shilmagan (yoki ustoz hali qabul qilmagan) foydalanuvchining yagona ekrani. Server boshqa hamma
 * narsani yopgan (NOT_MEMBER, 403): bu yerda faqat tushuntirish va ustozga yozish. Ustoz guruhga qo'shgach ilova
 * keyingi ochilishda o'zi to'liq ochiladi.
 */
export function NotMemberPage() {
  const { list, send } = useMessages();
  const [text, setText] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-xl flex-col gap-2.5 pt-4" data-testid="not-member">
      <header className="px-4">
        <h1 className="text-title">Ustoz</h1>
        <p className="text-sub text-hint">Javob shu yerga va botga keladi</p>
      </header>
      <div className="px-4">
        <Block>
          <div className="flex items-start gap-3">
            <Hourglass size={22} className="mt-0.5 shrink-0 text-hint" aria-hidden />
            <div>
              <h2 className="text-block">Siz hali guruhga qoʻshilmagansiz</h2>
              <p className="mt-1 text-sub text-hint">
                Ustoz tasdiqlashini kuting. Tasdiqlangach testlar, natijalar va yordamchi shu yerda ochiladi.
                Savolingiz boʻlsa, ustozga yozing.
              </p>
            </div>
          </div>
        </Block>
      </div>
      {list.data?.length ? <Thread list={list.data} /> : null}
      <div className="mt-auto">
        <Composer send={send} text={text} setText={setText} input={input} />
      </div>
    </main>
  );
}
