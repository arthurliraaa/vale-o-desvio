import { APPS } from '../domain/formato.ts';
import { COMBUSTIVEIS, type Combustivel, type Oferta, type Ofertas } from '../domain/tipos.ts';

export type Preferencias = {
  cidade: string | null;
  combustivel: Combustivel;
  /** Como a pessoa diz quanto vai abastecer. */
  medida: 'litros' | 'reais';
  /** Em centavos, usado quando a medida é reais. */
  valor: number;
  litros: Record<Combustivel, number>;
  consumo: Record<Combustivel, number>;
  ofertas: Ofertas;
  /** Posto de costume, por cidade. */
  meuPosto: Record<string, string>;
};

const CHAVE = 'vale-o-desvio';

export const PADRAO: Preferencias = {
  cidade: null,
  combustivel: 'gasolina',
  medida: 'litros',
  valor: 10000,
  litros: { gasolina: 40, etanol: 40, aditivada: 40, diesel: 60, s10: 60, gnv: 12 },
  consumo: { gasolina: 11, etanol: 7.7, aditivada: 11, diesel: 10, s10: 10, gnv: 13 },
  ofertas: {},
  meuPosto: {},
};

type Solto = Record<string, unknown>;
const objeto = (v: unknown): Solto => (v && typeof v === 'object' ? (v as Solto) : {});
const positivo = (v: unknown, padrao: number) =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : padrao;

function limpar(cru: unknown): Preferencias {
  const p = objeto(cru);
  const porCombustivel = (campo: 'litros' | 'consumo') =>
    Object.fromEntries(
      COMBUSTIVEIS.map((c) => [c, positivo(objeto(p[campo])[c], PADRAO[campo][c])]),
    ) as Record<Combustivel, number>;
  const ofertas: Ofertas = {};
  for (const { id } of APPS) {
    const o = objeto(objeto(p.ofertas)[id]);
    const oferta: Oferta = {
      descontoLitro: positivo(o.descontoLitro, 0),
      cashback: Math.min(100, positivo(o.cashback, 0)),
      limite: positivo(o.limite, 0),
    };
    if (oferta.descontoLitro || oferta.cashback || oferta.limite) ofertas[id] = oferta;
  }
  return {
    cidade: typeof p.cidade === 'string' ? p.cidade : null,
    combustivel: COMBUSTIVEIS.find((c) => c === p.combustivel) ?? PADRAO.combustivel,
    medida: p.medida === 'reais' ? 'reais' : 'litros',
    valor: positivo(p.valor, PADRAO.valor),
    litros: porCombustivel('litros'),
    consumo: porCombustivel('consumo'),
    ofertas,
    meuPosto: Object.fromEntries(
      Object.entries(objeto(p.meuPosto)).filter((e): e is [string, string] => typeof e[1] === 'string'),
    ),
  };
}

export function lerPreferencias(): Preferencias {
  let salvas = PADRAO;
  try {
    salvas = limpar(JSON.parse(localStorage.getItem(CHAVE) ?? '{}'));
  } catch {
    // Sem armazenamento ou com dado estragado: começa do padrão.
  }
  const daUrl = new URLSearchParams(location.search).get('cidade');
  return daUrl ? { ...salvas, cidade: daUrl } : salvas;
}

export function salvarPreferencias(p: Preferencias) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(p));
  } catch {
    // Navegação privada pode bloquear; o app segue funcionando.
  }
}
