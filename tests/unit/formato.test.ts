import { expect, it } from 'vitest';
import { diaMes, simples } from '../../src/domain/formato.ts';

it('busca ignora acento, maiúscula e pontuação', () => {
  expect(simples('Universitário, T-63')).toBe(simples('UNIVERSITARIO T 63'));
});
it('mostra a data no jeito brasileiro', () => expect(diaMes('2026-12-22')).toBe('22/12'));
