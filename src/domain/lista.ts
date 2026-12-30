import { appDaBandeira, comparar, melhorAbastecimento } from './conta.ts';
import { distanciaKm } from './distancia.ts';
import type { AppId, Cidade, Combustivel, Local, Ofertas, Posto } from './tipos.ts';

export type Avaliado = {
  posto: Posto;
  preco: number;
  dia: string;
  conta: ReturnType<typeof melhorAbastecimento>;
  diferenca: number;
  kmMaximo: number;
  /** Só com a localização: km até o posto, km a mais na ida e volta e o que sobra depois deles. */
  distancia?: number;
  km?: number;
  sobra?: number;
};

type Pedido = {
  cidade: Cidade;
  combustivel: Combustivel;
  litros: number;
  kmPorLitro: number;
  ofertas: Ofertas;
  meuPosto?: string;
  /** Onde a pessoa está. */
  origem?: Local;
};

/** Abaixo disto, em centavos por litro, um desconto comum de app rende mais que o desvio. */
const DIFERENCA_PEQUENA = 10;

/** Apps das bandeiras que existem na cidade, da mais comum à menos comum, e o cartão, que vale em todas. */
export function appsDaCidade(cidade: Cidade): AppId[] {
  const postos = new Map<AppId, number>();
  for (const { bandeira } of cidade.lista) {
    const app = appDaBandeira(bandeira);
    if (app) postos.set(app, (postos.get(app) ?? 0) + 1);
  }
  return [...[...postos].sort((a, b) => b[1] - a[1]).map(([app]) => app), 'outro'];
}

function precoDeReferencia(cidade: Cidade, combustivel: Combustivel, meuPosto?: string) {
  const meu = cidade.lista.find((p) => p.id === meuPosto && p.precos[combustivel]);
  return { meu, preco: meu?.precos[combustivel]?.[0] ?? cidade.medias[combustivel] ?? 0 };
}

/** Quanto `valor` (centavos) compra no posto de costume ou, sem ele, na média da cidade. */
export function litrosPorValor(cidade: Cidade, combustivel: Combustivel, valor: number, meuPosto?: string) {
  const { preco } = precoDeReferencia(cidade, combustivel, meuPosto);
  return preco > 0 ? valor / preco : 0;
}

/** Ordena do mais barato ao mais caro, já com as ofertas, e compara com o posto de costume ou a média. */
export function avaliar({ cidade, combustivel, litros, kmPorLitro, ofertas, meuPosto, origem }: Pedido) {
  const { meu, preco: precoBase } = precoDeReferencia(cidade, combustivel, meuPosto);
  const referencia = melhorAbastecimento(precoBase, litros, meu?.bandeira ?? '', ofertas).liquido;

  const ate = (posto?: Posto) =>
    origem && posto?.local ? Math.round(distanciaKm(origem, posto.local) * 10) / 10 : undefined;
  // Quem tem posto de costume já rodaria até ele: só conta o que passa disso.
  const jaRodaria = ate(meu) ?? 0;

  const itens = cidade.lista
    .flatMap((posto): Avaliado[] => {
      const achado = posto.precos[combustivel];
      if (!achado) return [];
      const [preco, dia] = achado;
      const conta = melhorAbastecimento(preco, litros, posto.bandeira, ofertas);
      const distancia = ate(posto);
      const km = distancia === undefined ? undefined : Math.max(0, Math.round(2 * (distancia - jaRodaria)));
      const { diferenca, kmMaximo, sobra } = comparar({
        referencia,
        destino: conta.liquido,
        litros,
        kmPorLitro,
        km: km ?? 0,
      });
      const item = { posto, preco, dia, conta, diferenca, kmMaximo };
      return [km === undefined ? item : { ...item, distancia, km, sobra }];
    })
    .sort((a, b) => a.conta.liquido - b.conta.liquido || b.dia.localeCompare(a.dia));

  const maisBarato = itens[0];
  const sugerirApp =
    maisBarato !== undefined &&
    maisBarato.posto !== meu &&
    maisBarato.diferenca < DIFERENCA_PEQUENA * litros &&
    !itens.some((i) => i.conta.app) &&
    itens.some((i) => appDaBandeira(i.posto.bandeira));

  // Com a localização, vem antes quem sai mais em conta no fim das contas; sem posição, vai para o fim.
  if (origem)
    itens.sort(
      (a, b) =>
        (b.sobra ?? -Infinity) - (a.sobra ?? -Infinity) || (a.distancia ?? 0) - (b.distancia ?? 0) || 0,
    );
  return { itens, maisBarato, referencia, meu, sugerirApp };
}
