import type { LandingInfo } from "@samarqand/shared";
import { Send } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { CenteredCard } from "./CenteredCard";

/** Bot havolasi ochiq (/landing) ma'lumotdan; olinmasa faqat yo'riqnoma qoladi */
function useBotLink(): string | null {
  const [link, setLink] = useState<string | null>(null);
  useEffect(() => {
    api
      .get<LandingInfo>("/landing")
      .then((i) => setLink(i.botLink))
      .catch(() => setLink(null));
  }, []);
  return link;
}

export function SignInHint() {
  const link = useBotLink();
  return (
    <CenteredCard title="Boshqaruv paneli" sub="Faqat ustoz va yordamchilar uchun">
      <p>
        Kirish uchun botga <b>/admin</b> deb yozing: bot 5 daqiqalik havola yuboradi.
      </p>
      {link && (
        <a
          href={link}
          className="tap flex min-h-btn items-center justify-center gap-2 rounded-ctl bg-brand font-semibold text-white"
        >
          <Send size={18} aria-hidden="true" /> Botni ochish
        </a>
      )}
    </CenteredCard>
  );
}
