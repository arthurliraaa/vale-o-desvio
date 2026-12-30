import type { AppId, Oferta, Ofertas } from './tipos.ts';

export type Abastecimento = { bomba: number; desconto: number; volta: number; liquido: number };

/** Tudo em centavos. O desconto sai na hora; `volta` é o cashback, que só cai depois. */
export function abastecer(preco: number, litros: number, oferta: Oferta): Abastecimento {
  const bomba = Math.round(preco * litros);
  const teto = oferta.limite > 0 ? Math.min(oferta.limite, bomba) : bomba;
  const desconto = Math.min(Math.round(oferta.descontoLitro * litros), teto);
  const volta = Math.min(Math.round(((bomba - desconto) * oferta.cashback) / 100), teto - desconto);
  return { bomba, desconto, volta, liquido: bomba - desconto - volta };
}

const SEM_OFERTA: Oferta = { descontoLitro: 0, cashback: 0, limite: 0 };
const APPS: Record<string, AppId> = { Shell: 'shell', Petrobras: 'premmia', Ipiranga: 'kmv' };

export const appDaBandeira = (bandeira: string): AppId | null => APPS[bandeira] ?? null;

/** Usa a oferta que deixa mais barato. Nunca soma duas: em geral os apps não acumulam. */
export function melhorAbastecimento(
  preco: number,
  litros: number,
  bandeira: string,
  ofertas: Ofertas,
): Abastecimento & { app: AppId | null } {
  let melhor: Abastecimento & { app: AppId | null } = { ...abastecer(preco, litros, SEM_OFERTA), app: null };
  for (const app of [appDaBandeira(bandeira), 'outro' as const]) {
    const oferta = app && ofertas[app];
    if (!oferta) continue;
    const conta = abastecer(preco, litros, oferta);
    if (conta.liquido < melhor.liquido) melhor = { ...conta, app };
  }
  return melhor;
}

type Comparacao = { referencia: number; destino: number; litros: number; kmPorLitro: number; km: number };

/** `km` é o total a mais, ida e volta. O combustível do desvio é pago ao preço do destino. */
export function comparar({ referencia, destino, litros, kmPorLitro, km }: Comparacao) {
  const diferenca = referencia - destino;
  const porKm = litros > 0 && kmPorLitro > 0 ? destino / litros / kmPorLitro : 0;
  const desvio = Math.round(porKm * km);
  const kmMaximo = diferenca > 0 && porKm > 0 ? Math.floor(diferenca / porKm) : 0;
  return { diferenca, desvio, sobra: diferenca - desvio, kmMaximo };
}

export function melhorPorKm(
  gasolina: number | undefined,
  kmGasolina: number,
  etanol: number | undefined,
  kmEtanol: number,
) {
  if (!gasolina || !etanol || kmGasolina <= 0 || kmEtanol <= 0) return null;
  const custoGasolina = gasolina / kmGasolina;
  const custoEtanol = etanol / kmEtanol;
  return {
    melhor: custoEtanol < custoGasolina ? ('etanol' as const) : ('gasolina' as const),
    custoGasolina,
    custoEtanol,
    etanolAte: Math.floor(custoGasolina * kmEtanol + 1e-9),
  };
}
