import { useCallback, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { tg } from "../lib/telegram";

/** Eng ustki ishlaydi: ochiq rasm yopilganda sahifadan chiqib ketilmaydi (T-356) */
const stack: { current: () => void }[] = [];
const run = () => stack.at(-1)?.current();

/** Telegram'ning "orqaga" tugmasi bosilganda `onBack`; bir nechtasi bo'lsa faqat oxirgi ochilgani */
export function useBackHandler(onBack: () => void) {
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  }, [onBack]);
  useEffect(() => {
    const back = tg?.BackButton;
    if (!back) return;
    stack.push(latest);
    if (stack.length === 1) {
      back.show();
      back.onClick(run);
    }
    return () => {
      stack.splice(stack.indexOf(latest), 1);
      if (stack.length) return;
      back.offClick(run);
      back.hide();
    };
  }, []);
}

/** Ichki sahifada Telegram'ning "orqaga" tugmasini ko'rsatadi */
export function useBackButton(to: string) {
  const navigate = useNavigate();
  useBackHandler(useCallback(() => navigate(to), [navigate, to]));
}
