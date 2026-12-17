import { fullName, type MyProfile } from "@samarqand/shared";
import { Block, Button, Field } from "@samarqand/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Phone } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api, post } from "../lib/api";
import { tg } from "../lib/telegram";
import { MatchStep } from "./onboarding/MatchStep";
import { ParentHint } from "./onboarding/ParentHint";
import { Screen } from "./onboarding/Screen";

function NameStep() {
  const qc = useQueryClient();
  const [value, setValue] = useState("");
  const parsed = fullName.safeParse(value);
  const save = useMutation({
    mutationFn: () => post<MyProfile>("/me/name", { fullName: value }),
    onSuccess: (p) => qc.setQueryData(["profile"], p),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (parsed.success) save.mutate();
  };
  const invalid = value.trim().length > 2 && !parsed.success;
  return (
    <Screen title="Ismingiz nima?" sub="Ustoz sizni shu ism bilan koʻradi">
      <Block title="2/2. Ism va familiya">
        <form onSubmit={submit} className="space-y-2.5">
          <Field
            label="Ism va familiya"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Masalan: Aziz Karimov"
            autoComplete="name"
            error={invalid ? parsed.error.issues[0]?.message : undefined}
          />
          <Button type="submit" wide disabled={!parsed.success || save.isPending}>
            Boshlash
          </Button>
          {save.error && <p className="text-sub text-danger">{save.error.message}</p>}
          <p className="text-sub text-hint">Ismni keyin Profilda oʻzgartirsa boʻladi.</p>
        </form>
      </Block>
      <ParentHint />
    </Screen>
  );
}

/** Raqam bot orqali keladi (BR-S02): bosilgandan keyin profil raqam saqlanguncha qayta so'raladi */
function PhoneStep() {
  const [asked, setAsked] = useState(false);
  useQuery({
    queryKey: ["profile"],
    queryFn: () => api<MyProfile>("/me/profile"),
    enabled: asked,
    refetchInterval: 2000,
  });
  // Eski mijozda ham metod bor, lekin chaqirilsa xato beradi: versiya tekshiriladi (Bot API 6.9+)
  const supported = !!tg?.requestContact && !!tg.isVersionAtLeast?.("6.9");
  const ask = () => {
    tg?.requestContact?.(() => setAsked(true));
    setAsked(true);
  };
  return (
    <Screen title="Samarqand matematika" sub="Davomat, natijalar va AI yordamchi bitta joyda">
      <Block title="1/2. Telefon raqami">
        <div className="space-y-2.5">
          <p>
            Ustoz sizni roʻyxatdan topishi uchun Telegram raqamingizni ulashing. Raqamni faqat ustoz va
            yordamchisi koʻradi.
          </p>
          {supported ? (
            <Button wide onClick={ask} icon={<Phone size={18} aria-hidden />}>
              Raqamni ulashish
            </Button>
          ) : (
            <p className="text-sub text-hint">
              Telegram ilovangizni yangilang yoki botga qaytib raqamni ulashing.
            </p>
          )}
          {asked && <p className="text-sub text-hint">Raqam kutilmoqda…</p>}
        </div>
      </Block>
      <ParentHint />
    </Screen>
  );
}

/**
 * T-224: avval raqam (ro'yxatdagi yozuvni tanish uchun), mos kelsa "Bu sizmisiz?" (qadam sanog'isiz),
 * aks holda ism (R-03, docs/redesign/mockups/ilova-01-kirish.html)
 */
export function OnboardingPage({ profile }: { profile: MyProfile }) {
  if (!profile.hasPhone) return <PhoneStep />;
  if (profile.match) return <MatchStep match={profile.match} />;
  return <NameStep />;
}
