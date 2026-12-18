import { Button, Sheet } from "@samarqand/ui";
import { useBackHandler } from "../../hooks/useBackButton";

interface Props {
  /** Javobsiz savollar raqamlari */
  blank: number[];
  warning?: string;
  /** Eslatma (masalan, qoralamani yuklang) */
  hint?: string;
  /** Topshirib bo'lmaydi (sabab warning'da) */
  blocked?: boolean;
  busy: boolean;
  error?: string;
  onSubmit: () => void;
  onCancel: () => void;
  /** Bo'sh savolga qaytish */
  onJump: (q: number) => void;
}

function Blank({ blank, onJump }: Pick<Props, "blank" | "onJump">) {
  if (!blank.length) return <p className="text-hint">Hamma savolga javob berdingiz.</p>;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-hint">Javob berilmagan savollar: {blank.length} ta. Raqamini bosib qayting:</p>
      <div className="flex flex-wrap gap-1.5">
        {blank.map((q) => (
          <Button
            key={q}
            variant="secondary"
            className="min-w-11"
            aria-label={`${q}-savolga qaytish`}
            onClick={() => onJump(q)}
          >
            {q}
          </Button>
        ))}
      </div>
    </div>
  );
}

/** Topshirishdan oldingi tasdiq, hamma test turida bitta (ilova-05..06) */
export function SubmitSheet(p: Props) {
  useBackHandler(p.onCancel);
  return (
    <Sheet
      open
      onClose={p.onCancel}
      title="Testni topshirasizmi?"
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={p.onCancel}>
            Qaytish
          </Button>
          <Button className="flex-1" onClick={p.onSubmit} disabled={p.busy || p.blocked}>
            {p.busy ? "Yuborilmoqda…" : "Topshirish"}
          </Button>
        </div>
      }
    >
      <Blank blank={p.blank} onJump={p.onJump} />
      <p className="text-sub text-hint">Topshirilgandan keyin javoblarni oʻzgartirib boʻlmaydi.</p>
      {p.hint && (
        <p className="text-sub font-semibold text-brand" data-testid="submit-hint">
          {p.hint}
        </p>
      )}
      {p.warning && <p className="text-sub font-semibold text-danger">{p.warning}</p>}
      {p.error && (
        <p className="text-sub text-danger" role="alert">
          {p.error}
        </p>
      )}
    </Sheet>
  );
}
