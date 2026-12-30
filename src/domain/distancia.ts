import type { Local } from './tipos.ts';

/** Pelas ruas se anda, em média, uns 30% a mais que em linha reta. É estimativa, não rota. */
const RUAS = 1.3;
const RAIO_DA_TERRA_KM = 6371;
const rad = (graus: number) => (graus * Math.PI) / 180;

export function distanciaKm(a: Local, b: Local) {
  const h =
    Math.sin(rad(b[0] - a[0]) / 2) ** 2 +
    Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2;
  return 2 * RAIO_DA_TERRA_KM * Math.asin(Math.min(1, Math.sqrt(h))) * RUAS;
}

const LONGE_KM = 100;

/** A cidade escolhida não é onde a pessoa está: calcular km não ajudaria. */
export const longeDeTodos = (origem: Local, locais: Local[]) =>
  locais.every((l) => distanciaKm(origem, l) > LONGE_KM);
