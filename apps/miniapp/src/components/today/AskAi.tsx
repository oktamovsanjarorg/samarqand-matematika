import { Block } from "@samarqand/ui";
import { Bot, Camera } from "lucide-react";
import { Link } from "react-router-dom";

/** AI yordamchiga eng qisqa yo'l */
export function AskAi() {
  return (
    <Block title="Tushunmagan joyingiz bormi?" testId="ask-ai">
      <Link
        to="/tutor"
        className="tap flex min-h-btn items-center gap-2.5 rounded-ctl border border-field px-3 text-hint"
      >
        <Bot size={20} className="shrink-0" aria-hidden />
        <span className="flex-1">Masalani yozing</span>
        <Camera size={20} className="shrink-0" aria-hidden />
      </Link>
    </Block>
  );
}
