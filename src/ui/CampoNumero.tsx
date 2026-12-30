import { useState } from 'react';

type Props = {
  rotulo: string;
  valor: number;
  max: number;
  aoMudar: (n: number) => void;
  /** Mostra vazio em vez de 0. */
  opcional?: boolean;
  className?: string;
};

const texto = (n: number, opcional?: boolean) => (opcional && !n ? '' : String(n).replace('.', ','));

export function CampoNumero({ rotulo, valor, max, aoMudar, opcional, className }: Props) {
  // Enquanto a pessoa digita, vale o texto dela ("7," ainda não é número).
  const [rascunho, setRascunho] = useState<string | null>(null);
  return (
    <input
      className={className}
      aria-label={rotulo}
      inputMode="decimal"
      autoComplete="off"
      placeholder={opcional ? '0' : undefined}
      value={rascunho ?? texto(valor, opcional)}
      onFocus={(e) => e.target.select()}
      onChange={(e) => {
        const t = e.target.value.replace('.', ',');
        if (!/^\d*,?\d{0,2}$/.test(t)) return;
        const n = Number(t.replace(',', '.') || 0);
        if (n > max) return;
        setRascunho(t);
        if (n > 0 || opcional) aoMudar(n);
      }}
      onBlur={() => setRascunho(null)}
    />
  );
}
