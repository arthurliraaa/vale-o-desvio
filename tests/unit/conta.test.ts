import { describe, expect, it } from 'vitest';
import {
  abastecer,
  appDaBandeira,
  comparar,
  melhorAbastecimento,
  melhorPorKm,
} from '../../src/domain/conta.ts';

const nada = { descontoLitro: 0, cashback: 0, limite: 0 };

describe('abastecer', () => {
  it('sem oferta, paga litros vezes preço', () => {
    expect(abastecer(600, 40, nada)).toMatchObject({ bomba: 24000, desconto: 0, volta: 0, liquido: 24000 });
  });
  it('desconto por litro sai na hora e o cashback é sobre o que foi pago', () => {
    const r = abastecer(600, 40, { descontoLitro: 10, cashback: 5, limite: 0 });
    expect(r).toMatchObject({ desconto: 400, volta: 1180, liquido: 24000 - 400 - 1180 });
  });
  it('o limite vale para o benefício somado', () => {
    const r = abastecer(600, 40, { descontoLitro: 10, cashback: 5, limite: 1000 });
    expect(r.desconto + r.volta).toBe(1000);
    expect(r).toMatchObject({ desconto: 400, volta: 600 });
  });
  it('nunca fica negativo', () => {
    expect(abastecer(600, 10, { descontoLitro: 9999, cashback: 100, limite: 0 }).liquido).toBe(0);
  });
});

describe('melhorAbastecimento', () => {
  const ofertas = {
    shell: { descontoLitro: 20, cashback: 0, limite: 0 },
    outro: { descontoLitro: 0, cashback: 5, limite: 0 },
  };
  it('usa só a melhor oferta, sem somar apps', () => {
    expect(melhorAbastecimento(600, 40, 'Shell', ofertas)).toMatchObject({ app: 'outro', liquido: 22800 });
  });
  it('oferta de uma bandeira não vale em outra', () => {
    expect(melhorAbastecimento(600, 40, 'Ipiranga', { shell: ofertas.shell })).toMatchObject({
      app: null,
      liquido: 24000,
    });
  });
  it('liga cada bandeira ao seu app', () => {
    expect(['Shell', 'Petrobras', 'Ipiranga', 'Sem bandeira'].map(appDaBandeira)).toEqual([
      'shell',
      'premmia',
      'kmv',
      null,
    ]);
  });
});

describe('comparar', () => {
  it('desconta o combustível gasto no desvio', () => {
    // 40 L: 260 no de sempre, 240 no outro. 10 km a 10 km/l gasta 1 L a 6,00.
    const r = comparar({ referencia: 26000, destino: 24000, litros: 40, kmPorLitro: 10, km: 10 });
    expect(r).toEqual({ diferenca: 2000, desvio: 600, sobra: 1400, kmMaximo: 33 });
  });
  it('no km máximo ainda não dá prejuízo, e no seguinte dá', () => {
    const base = { referencia: 26000, destino: 24000, litros: 40, kmPorLitro: 10 };
    expect(comparar({ ...base, km: 33 }).sobra).toBeGreaterThanOrEqual(0);
    expect(comparar({ ...base, km: 34 }).sobra).toBeLessThan(0);
  });
  it('posto mais caro nunca compensa', () => {
    expect(comparar({ referencia: 24000, destino: 26000, litros: 40, kmPorLitro: 10, km: 0 })).toMatchObject({
      sobra: -2000,
      kmMaximo: 0,
    });
  });
  it('não quebra com zero', () => {
    const r = comparar({ referencia: 0, destino: 0, litros: 0, kmPorLitro: 0, km: 5 });
    expect(Object.values(r).every(Number.isFinite)).toBe(true);
  });
});

describe('melhorPorKm', () => {
  it('compara pelo custo por km do carro, não por 70% fixo', () => {
    expect(melhorPorKm(600, 10, 430, 7)).toMatchObject({ melhor: 'gasolina' });
    expect(melhorPorKm(600, 10, 430, 7.5)).toMatchObject({ melhor: 'etanol' });
  });
  it('diz até que preço o etanol compensa', () => {
    expect(melhorPorKm(600, 10, 430, 7)?.etanolAte).toBe(420);
  });
  it('sem preço, não responde', () => {
    expect(melhorPorKm(undefined, 10, 430, 7)).toBeNull();
  });
});
