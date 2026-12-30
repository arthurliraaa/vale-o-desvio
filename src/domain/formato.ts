import type { AppId, Combustivel } from './tipos.ts';

const real = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const dinheiro = (centavos: number) => real.format(centavos / 100);
export const numero = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
/** "2026-12-22" → "22/12" */
export const diaMes = (dia: string) => dia.slice(5).split('-').reverse().join('/');

export const NOMES: Record<Combustivel, string> = {
  gasolina: 'Gasolina',
  etanol: 'Etanol',
  aditivada: 'Aditivada',
  diesel: 'Diesel',
  s10: 'Diesel S10',
  gnv: 'GNV',
};
export const unidade = (c: Combustivel) => (c === 'gnv' ? 'm³' : 'litros');
export const porUnidade = (c: Combustivel) => (c === 'gnv' ? 'm³' : 'litro');

export const APPS: { id: AppId; nome: string; onde: string }[] = [
  { id: 'shell', nome: 'Shell Box', onde: 'postos Shell' },
  { id: 'premmia', nome: 'Premmia', onde: 'postos Petrobras' },
  { id: 'kmv', nome: 'KMV / Abastece Aí', onde: 'postos Ipiranga' },
  { id: 'outro', nome: 'Cartão ou carteira', onde: 'qualquer posto' },
];
export const nomeDoApp = (id: AppId) => APPS.find((a) => a.id === id)?.nome ?? '';

/** Para buscas: sem acento, sem pontuação e em minúsculas. A ANP escreve os endereços sem acento. */
export const simples = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/gi, ' ')
    .trim()
    .toLowerCase();
