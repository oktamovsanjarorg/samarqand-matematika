import type { PhoneMatch, PhoneMatchAnswer } from "@samarqand/shared";
import { Avatar, Block, List, Row } from "@samarqand/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, UserPlus } from "lucide-react";
import { post } from "../../lib/api";
import { ParentHint } from "./ParentHint";
import { Screen } from "./Screen";

const Arrow = () => <ChevronRight size={18} className="text-hint" aria-hidden />;

/**
 * T-224 (BR-S11): raqam ustoz ro'yxatidagi yozuvga mos keldi. Avtomatik birlashtirilmaydi:
 * o'quvchi o'z yozuvini tanlaydi, boshqa odam yangi o'quvchi sifatida davom etadi. Ota-ona faqat havola bilan (T-372).
 */
export function MatchStep({ match }: { match: PhoneMatch }) {
  const qc = useQueryClient();
  const send = useMutation({
    mutationFn: (body: PhoneMatchAnswer) => post("/me/phone-match", body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["profile"] }),
  });
  const answer = (body: PhoneMatchAnswer) => {
    if (!send.isPending) send.mutate(body);
  };
  return (
    <Screen title="Bu sizmisiz?" sub="Raqamingiz ustoz roʻyxatida bor">
      <Block flush>
        <List>
          {match.self.map((s) => (
            <Row
              key={s.id}
              icon={<Avatar id={s.id} name={s.name} />}
              title={s.name}
              sub={s.group ?? undefined}
              value={<Arrow />}
              onClick={() => answer({ answer: "self", id: s.id })}
            />
          ))}
          <Row
            icon={<UserPlus size={22} aria-hidden />}
            title="Yoʻq, men yangi oʻquvchiman"
            sub="Ismingizni keyingi qadamda yozasiz"
            value={<Arrow />}
            onClick={() => answer({ answer: "none" })}
          />
        </List>
      </Block>
      {send.error && <p className="px-4 text-sub text-danger">{send.error.message}</p>}
      <p className="px-4 text-sub text-hint">
        Tanlaganingizdan keyin ustoz tasdiqlaydi. Shu vaqtda ham ilovadan foydalanasiz.
      </p>
      <ParentHint />
    </Screen>
  );
}
