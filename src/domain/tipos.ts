export const COMBUSTIVEIS = ['gasolina', 'etanol', 'aditivada', 'diesel', 's10', 'gnv'] as const;
export type Combustivel = (typeof COMBUSTIVEIS)[number];

/** Preço em centavos por litro (ou por m³, no GNV) e o dia da coleta (AAAA-MM-DD). */
export type Preco = [centavos: number, dia: string];

/** Semana (segunda-feira), média e menor preço em centavos, quantidade de coletas. */
export type Semana = [inicio: string, media: number, menor: number, coletas: number];

export type Local = [latitude: number, longitude: number];

export type Posto = {
  id: string;
  nome: string;
  bandeira: string;
  endereco: string;
  bairro: string;
  local?: Local;
  precos: Partial<Record<Combustivel, Preco>>;
};

export type Medias = Partial<Record<Combustivel, number>>;

export type CidadeResumo = { id: string; nome: string; uf: string; postos: number };

export type Cidade = CidadeResumo & {
  lista: Posto[];
  medias: Medias;
  historico: Partial<Record<Combustivel, Semana[]>>;
};

export type Indice = { de: string; ate: string; brasil: Medias; cidades: CidadeResumo[] };

export type AppId = 'shell' | 'premmia' | 'kmv' | 'outro';

/** Oferta que a pessoa viu no app. Tudo em centavos, menos o cashback, em %. */
export type Oferta = { descontoLitro: number; cashback: number; limite: number };
export type Ofertas = Partial<Record<AppId, Oferta>>;
