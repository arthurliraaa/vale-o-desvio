import type {
  Cidade,
  Combustivel,
  Indice,
  Local,
  Medias,
  Posto,
  Preco,
  Semana,
} from '../src/domain/tipos.ts';

type Linha = Record<string, string>;

const PRODUTOS: Record<string, Combustivel> = {
  GASOLINA: 'gasolina',
  ETANOL: 'etanol',
  'GASOLINA ADITIVADA': 'aditivada',
  DIESEL: 'diesel',
  'DIESEL S10': 's10',
  GNV: 'gnv',
};

/** A ANP registra a distribuidora; aqui vai o nome que aparece no posto. */
const BANDEIRAS: Record<string, string> = {
  BRANCA: 'Sem bandeira',
  VIBRA: 'Petrobras',
  RAIZEN: 'Shell',
  'RAIZEN MIME': 'Shell',
  SABBÁ: 'Shell',
  IPIRANGA: 'Ipiranga',
};

const DIA = 86_400_000;
const DIAS_ATUAIS = 28;

export function lerCsv(texto: string): Linha[] {
  const linhas: string[][] = [];
  let campo = '';
  let linha: string[] = [];
  let aspas = false;
  const fecharLinha = () => {
    linha.push(campo);
    if (linha.length > 1) linhas.push(linha);
    linha = [];
    campo = '';
  };
  const t = texto.replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) {
      if (c !== '"') campo += c;
      else if (t[i + 1] === '"') {
        campo += '"';
        i++;
      } else aspas = false;
    } else if (c === '"') aspas = true;
    else if (c === ';') {
      linha.push(campo);
      campo = '';
    } else if (c === '\n') fecharLinha();
    else if (c !== '\r') campo += c;
  }
  if (campo || linha.length) fecharLinha();
  const [cabecalho = [], ...resto] = linhas;
  return resto.map((l) => Object.fromEntries(cabecalho.map((nome, i) => [nome, (l[i] ?? '').trim()])));
}

export const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '');

export function titulo(s: string) {
  return s
    .toLowerCase()
    .split(/\s+/)
    .map((p, i) => {
      if (/\d/.test(p)) return p.toUpperCase();
      if (i > 0 && /^(d[aeo]s?|e)$/.test(p)) return p;
      return p.replace(/^\p{L}/u, (l) => l.toUpperCase());
    })
    .join(' ');
}

export function semanaDe(dia: string) {
  const d = new Date(`${dia}T00:00:00Z`);
  return new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * DIA).toISOString().slice(0, 10);
}

/** Posição do cadastro da ANP, ou nada se faltar ou cair fora do Brasil. */
export function lerLocal(r: { latitude?: string; longitude?: string }): Local | undefined {
  const lat = Number(r.latitude || NaN);
  const lon = Number(r.longitude || NaN);
  if (!(lat > -34 && lat < 5.5 && lon > -74 && lon < -28) || (!lat && !lon)) return undefined;
  return [Math.round(lat * 1e5) / 1e5, Math.round(lon * 1e5) / 1e5];
}

const LONGE_KM = 60;

/** Erro de cadastro joga o posto em outra cidade: some com a posição longe demais do centro dos postos. */
function tirarDistantes(postos: Posto[]) {
  const meio = (k: 0 | 1) => {
    const v = postos.flatMap((p) => (p.local ? [p.local[k]] : [])).sort((a, b) => a - b);
    return v[Math.floor(v.length / 2)] ?? 0;
  };
  const [lat, lon] = [meio(0), meio(1)];
  for (const p of postos) {
    if (!p.local) continue;
    const y = (p.local[0] - lat) * 111;
    const x = (p.local[1] - lon) * 111 * Math.cos((lat * Math.PI) / 180);
    if (Math.hypot(x, y) > LONGE_KM) delete p.local;
  }
}

const media = (v: number[]) => Math.round(v.reduce((a, b) => a + b, 0) / v.length);

function medias(postos: Posto[]): Medias {
  const grupos = new Map<Combustivel, number[]>();
  for (const p of postos)
    for (const [c, [valor]] of Object.entries(p.precos) as [Combustivel, Preco][])
      grupos.set(c, [...(grupos.get(c) ?? []), valor]);
  return Object.fromEntries([...grupos].map(([c, v]) => [c, media(v)]));
}

type Rascunho = {
  uf: string;
  municipio: string;
  postos: Map<string, Posto>;
  semanas: Map<string, number[]>;
};

/** `nomes`: "UF|MUNICIPIO SEM ACENTO" → nome com acento. */
export function montar(
  linhas: Linha[],
  nomes: Map<string, string>,
  locais = new Map<string, Local>(),
): Omit<Indice, 'cidades'> & { cidades: Cidade[] } {
  const coletas = linhas
    .map((l) => ({
      l,
      dia: (l['Data da Coleta'] ?? '').split('/').reverse().join('-'),
      valor: Math.round(Number((l['Valor de Venda'] || 'x').replace(',', '.')) * 100),
      combustivel: PRODUTOS[l.Produto ?? ''],
    }))
    .filter((c) => /^\d{4}-\d\d-\d\d$/.test(c.dia) && c.valor >= 100 && c.valor <= 3000 && c.combustivel);
  const ate = coletas.reduce((m, c) => (c.dia > m ? c.dia : m), '');
  if (!ate) throw new Error('Nenhuma coleta válida: o formato da ANP pode ter mudado.');
  const corte = new Date(Date.parse(ate) - (DIAS_ATUAIS - 1) * DIA).toISOString().slice(0, 10);

  const vistas = new Set<string>();
  const rascunhos = new Map<string, Rascunho>();
  for (const { l, dia, valor, combustivel } of coletas) {
    const cnpj = (l['CNPJ da Revenda'] ?? '').replace(/\D/g, '');
    const unica = `${cnpj}|${combustivel}|${dia}`;
    if (!combustivel || vistas.has(unica)) continue;
    vistas.add(unica);

    const uf = l['Estado - Sigla'] ?? '';
    const municipio = l.Municipio ?? '';
    const chave = `${uf}|${municipio}`;
    const cidade: Rascunho = rascunhos.get(chave) ?? { uf, municipio, postos: new Map(), semanas: new Map() };
    rascunhos.set(chave, cidade);

    const semana = `${combustivel}|${semanaDe(dia)}`;
    cidade.semanas.set(semana, [...(cidade.semanas.get(semana) ?? []), valor]);

    if (dia < corte) continue;
    const posto: Posto = cidade.postos.get(cnpj) ?? {
      id: cnpj,
      nome: titulo(l.Revenda ?? ''),
      bandeira: BANDEIRAS[l.Bandeira ?? ''] ?? titulo(l.Bandeira ?? ''),
      endereco: [titulo(l['Nome da Rua'] ?? ''), l['Numero Rua']].filter(Boolean).join(', '),
      bairro: titulo(l.Bairro ?? ''),
      precos: {},
    };
    const local = locais.get(cnpj);
    if (local) posto.local = local;
    cidade.postos.set(cnpj, posto);
    if (dia > (posto.precos[combustivel]?.[1] ?? '')) posto.precos[combustivel] = [valor, dia];
  }

  const cidades: Cidade[] = [...rascunhos.values()]
    .filter((r) => r.postos.size > 0)
    .map((r) => {
      const lista = [...r.postos.values()];
      tirarDistantes(lista);
      const historico: Cidade['historico'] = {};
      for (const [chave, v] of [...r.semanas].sort(([a], [b]) => a.localeCompare(b))) {
        const [c, inicio] = chave.split('|') as [Combustivel, string];
        const ponto: Semana = [inicio, media(v), Math.min(...v), v.length];
        (historico[c] ??= []).push(ponto);
      }
      return {
        id: semAcento(`${r.uf}-${r.municipio}`)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-'),
        nome: nomes.get(semAcento(`${r.uf}|${r.municipio}`)) ?? titulo(r.municipio),
        uf: r.uf,
        postos: lista.length,
        lista,
        medias: medias(lista),
        historico,
      };
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  const atuais = coletas.filter((c) => c.dia >= corte);
  return {
    de: atuais.reduce((m, c) => (c.dia < m ? c.dia : m), ate),
    ate,
    brasil: medias(cidades.flatMap((c) => c.lista)),
    cidades,
  };
}
