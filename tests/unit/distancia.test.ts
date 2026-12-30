import { describe, expect, it } from 'vitest';
import { distanciaKm } from '../../src/domain/distancia.ts';
import { avaliar } from '../../src/domain/lista.ts';
import type { Cidade, Local } from '../../src/domain/tipos.ts';

const aqui: Local = [-7.12, -34.86];
/** Ponto a tantos km ao sul em linha reta. */
const sul = (km: number): Local => [-7.12 - km / 111.195, -34.86];

const cidade = (...postos: [preco: number, local?: Local][]): Cidade => ({
  id: 'x',
  nome: 'X',
  uf: 'PB',
  postos: postos.length,
  medias: { gasolina: 600 },
  historico: {},
  lista: postos.map(([preco, local], i) => ({
    id: String(i),
    nome: '',
    bandeira: 'Sem bandeira',
    endereco: '',
    bairro: '',
    local,
    precos: { gasolina: [preco, '2026-12-22'] },
  })),
});
const ver = (c: Cidade, origem?: Local, meuPosto?: string) =>
  avaliar({ cidade: c, combustivel: 'gasolina', litros: 40, kmPorLitro: 10, ofertas: {}, meuPosto, origem });

it('estima a distância pelas ruas como 30% a mais que a linha reta', () => {
  expect(distanciaKm(aqui, sul(10))).toBeCloseTo(13, 1);
  expect(distanciaKm(aqui, aqui)).toBe(0);
});

describe('avaliar com a localização', () => {
  it('põe na frente quem sai mais em conta depois do desvio, não o mais barato', () => {
    // 20 km em linha reta: 52 km de ida e volta, uns 28 reais. O perto ganha.
    const { itens } = ver(cidade([550, sul(20)], [570, sul(1)]), aqui);
    expect(itens.map((i) => i.posto.id)).toEqual(['1', '0']);
    // 1,3 km de ida: 2,6 arredondado para 3 km; 3/10 * 5,70 = 1,71. Diferença 12,00.
    expect(itens[0]).toMatchObject({ km: 3, sobra: 1029 });
    expect(itens[1]?.sobra).toBeLessThan(0);
  });
  it('com posto de costume, conta só os km a mais que até ele', () => {
    const { itens } = ver(cidade([600, sul(2)], [580, sul(3)], [590, sul(1)]), aqui, '0');
    const de = (id: string) => itens.find((i) => i.posto.id === id);
    expect(de('0')).toMatchObject({ km: 0, sobra: 0 });
    expect(de('1')?.km).toBe(3);
    expect(de('2')?.km).toBe(0);
  });
  it('posto sem posição vai para o fim, sem km inventado', () => {
    const { itens } = ver(cidade([500], [590, sul(1)]), aqui);
    expect(itens.map((i) => i.posto.id)).toEqual(['1', '0']);
    expect(itens[1]?.km).toBeUndefined();
  });
  it('sem posição no posto de costume, usa a ida e volta inteira', () => {
    expect(ver(cidade([600], [580, sul(1)]), aqui, '0').itens.find((i) => i.posto.id === '1')?.km).toBe(3);
  });
  it('sem localização, segue pelo preço', () => {
    const { itens } = ver(cidade([570, sul(1)], [550, sul(20)]));
    expect(itens.map((i) => i.posto.id)).toEqual(['1', '0']);
    expect(itens[0]?.km).toBeUndefined();
  });
});
