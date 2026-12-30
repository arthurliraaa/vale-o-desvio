/** Baixa a pesquisa de preços da ANP e grava um arquivo por cidade em public/dados. */
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import type { Local } from '../src/domain/tipos.ts';
import { lerCsv, lerLocal, montar, semAcento } from './anp.ts';

const BASE = 'https://www.gov.br/anp/pt-br/centrais-de-conteudo/dados-abertos/arquivos/shpc';
const TIPOS = ['gasolina-etanol', 'diesel-gnv'];
const MESES_DE_HISTORICO = 3;
const DESTINO = 'public/dados';

async function baixar(url: string, obrigatorio: boolean) {
  const r = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!r.ok) {
    if (obrigatorio) throw new Error(`${r.status} em ${url}`);
    console.log(`sem histórico: ${url.split('/').slice(-2).join('/')} (${r.status})`);
    return [];
  }
  const bytes = await r.arrayBuffer();
  let texto: string;
  try {
    texto = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    texto = new TextDecoder('windows-1252').decode(bytes);
  }
  const linhas = lerCsv(texto);
  if (obrigatorio && linhas.length < 1000) throw new Error(`Arquivo pequeno demais: ${url}`);
  return linhas;
}

const hoje = new Date();
const meses = Array.from({ length: MESES_DE_HISTORICO }, (_, i) => {
  const d = new Date(Date.UTC(hoje.getFullYear(), hoje.getMonth() - 1 - i, 1));
  return `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
});

const partes = await Promise.all([
  ...TIPOS.map((t) => baixar(`${BASE}/qus/ultimas-4-semanas-${t}.csv`, true)),
  ...meses.flatMap((m) => TIPOS.map((t) => baixar(`${BASE}/dsan/${m}-${t}.csv`, false))),
]);

const ibge = await fetch('https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado');
if (!ibge.ok) throw new Error(`IBGE respondeu ${ibge.status}`);
const municipios = (await ibge.json()) as Record<string, string>[];
const nomes = new Map(
  municipios.map((m) => [
    semAcento(`${m['UF-sigla']}|${m['municipio-nome']}`).toUpperCase(),
    m['municipio-nome'] ?? '',
  ]),
);

const esperar = (s: number) => new Promise((pronto) => setTimeout(pronto, s * 1000));

/** A API limita os pedidos: vai devagar e, no 429, espera o tempo que ela pedir. */
async function pedir(url: string) {
  for (let tentativa = 1; ; tentativa++) {
    await esperar(1);
    const r = await fetch(url, { signal: AbortSignal.timeout(120_000) });
    if (r.status !== 429 || tentativa === 6) return r;
    await esperar(Math.min(120, Number(r.headers.get('retry-after')) || 15 * tentativa));
  }
}

/** Cadastro de postos da ANP, que traz a posição de cada um. */
async function baixarLocais(uf: string) {
  const locais: [string, Local][] = [];
  for (let pagina = 1; ; pagina++) {
    const url = `https://revendedoresapi.anp.gov.br/v1/combustivel?uf=${uf}&numeropagina=${pagina}`;
    const r = await pedir(url);
    // Sem mais páginas, a API responde lista vazia ou 404.
    if (!r.ok && !(pagina > 1 && r.status === 404)) throw new Error(`${r.status} em ${url}`);
    const { data } = (r.ok ? await r.json() : {}) as { data?: Record<string, string>[] };
    if (!data?.length) return locais;
    for (const posto of data) {
      const local = lerLocal(posto);
      if (local && posto.cnpj) locais.push([posto.cnpj, local]);
    }
  }
}

const linhas = partes.flat();
const locais = new Map<string, Local>();
// Um estado por vez, para não pesar no servidor da ANP.
for (const uf of new Set(linhas.map((l) => l['Estado - Sigla'] ?? '')))
  if (uf) for (const [cnpj, local] of await baixarLocais(uf)) locais.set(cnpj, local);
if (locais.size < 1000) throw new Error('Poucas posições no cadastro da ANP: a API pode ter mudado.');

const { cidades, ...resto } = montar(linhas, nomes, locais);

if (cidades.length < 300) throw new Error(`Só ${cidades.length} cidades: a pesquisa veio incompleta.`);

// Grava ao lado e troca no fim: se algo falhar, os dados antigos continuam lá.
const novo = `${DESTINO}.novo`;
await rm(novo, { recursive: true, force: true });
await mkdir(novo, { recursive: true });
await Promise.all(cidades.map((c) => writeFile(`${novo}/${c.id}.json`, JSON.stringify(c))));
const resumo = cidades.map(({ id, nome, uf, postos }) => ({ id, nome, uf, postos }));
await writeFile(`${novo}/indice.json`, JSON.stringify({ ...resto, cidades: resumo }));
await rm(DESTINO, { recursive: true, force: true });
await rename(novo, DESTINO);

const semAcerto = cidades.filter((c) => !nomes.has(semAcento(`${c.uf}|${c.nome}`).toUpperCase()));
console.log(`${cidades.length} cidades, coletas de ${resto.de} a ${resto.ate}`, resto.brasil);
const postos = cidades.flatMap((c) => c.lista);
console.log(`${postos.filter((p) => p.local).length} de ${postos.length} postos com posição`);
if (semAcerto.length) console.log('nome fora da lista do IBGE:', semAcerto.map((c) => c.id).join(', '));
