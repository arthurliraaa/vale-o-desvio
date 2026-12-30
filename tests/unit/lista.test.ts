import { describe, expect, it } from 'vitest';
import { appsDaCidade, avaliar, litrosPorValor } from '../../src/domain/lista.ts';
import type { Cidade, Ofertas } from '../../src/domain/tipos.ts';

const cidade = (media: number, ...postos: [bandeira: string, preco: number][]): Cidade => ({
  id: 'x',
  nome: 'X',
  uf: 'PB',
  postos: postos.length,
  medias: { gasolina: media },
  historico: {},
  lista: postos.map(([bandeira, preco], i) => ({
    id: String(i),
    nome: '',
    bandeira,
    endereco: '',
    bairro: '',
    precos: { gasolina: [preco, '2026-12-22'] },
  })),
});
const ver = (c: Cidade, ofertas: Ofertas = {}, meuPosto?: string) =>
  avaliar({ cidade: c, combustivel: 'gasolina', litros: 40, kmPorLitro: 11, ofertas, meuPosto });

describe('sugerirApp', () => {
  it('sugere quando o mais barato ganha menos de 10 centavos por litro', () => {
    expect(ver(cidade(619, ['Ipiranga', 616], ['Shell', 622])).sugerirApp).toBe(true);
    expect(ver(cidade(619, ['Ipiranga', 610], ['Shell', 628])).sugerirApp).toBe(true);
    expect(ver(cidade(619, ['Ipiranga', 609], ['Shell', 629])).sugerirApp).toBe(false);
  });
  it('para de sugerir quando já há oferta na conta', () => {
    const ofertas = { shell: { descontoLitro: 5, cashback: 0, limite: 0 } };
    expect(ver(cidade(619, ['Ipiranga', 616], ['Shell', 622]), ofertas).sugerirApp).toBe(false);
  });
  it('não sugere sem posto que tenha app', () => {
    expect(ver(cidade(619, ['Sem bandeira', 616], ['Ale', 622])).sugerirApp).toBe(false);
  });
  it('não troca o aviso de quem já abastece no mais barato', () => {
    expect(ver(cidade(619, ['Ipiranga', 616], ['Shell', 622]), {}, '0').sugerirApp).toBe(false);
  });
});

it('ordena os apps pela quantidade de postos, com o cartão no fim', () => {
  const c = cidade(600, ['Ipiranga', 600], ['Ipiranga', 600], ['Shell', 600], ['Ale', 600]);
  expect(appsDaCidade(c)).toEqual(['kmv', 'shell', 'outro']);
});

describe('litrosPorValor', () => {
  const c = cidade(600, ['Shell', 500], ['Ale', 700]);
  it('usa a média da cidade', () => expect(litrosPorValor(c, 'gasolina', 12000)).toBe(20));
  it('usa o posto de costume quando houver', () =>
    expect(litrosPorValor(c, 'gasolina', 12000, '0')).toBe(24));
  it('sem preço, dá zero em vez de quebrar', () => expect(litrosPorValor(c, 'gnv', 12000)).toBe(0));
  it('a referência custa exatamente o valor digitado', () => {
    const litros = litrosPorValor(cidade(619, ['Shell', 616]), 'gasolina', 10000);
    const r = avaliar({
      cidade: cidade(619, ['Shell', 616]),
      combustivel: 'gasolina',
      litros,
      kmPorLitro: 11,
      ofertas: {},
    });
    expect(r.referencia).toBe(10000);
  });
});
