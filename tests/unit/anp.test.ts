import { expect, it } from 'vitest';
import { lerCsv, lerLocal, montar, semanaDe, titulo } from '../../tools/anp.ts';

const cab =
  'Regiao - Sigla;Estado - Sigla;Municipio;Revenda;CNPJ da Revenda;Nome da Rua;Numero Rua;Complemento;Bairro;Cep;Produto;Data da Coleta;Valor de Venda;Valor de Compra;Unidade de Medida;Bandeira';
const linha = (cnpj: string, dia: string, preco: string, produto = 'GASOLINA', bandeira = 'RAIZEN') =>
  `CO;GO;GOIANIA;"POSTO ""A""; LTDA"; ${cnpj};AVENIDA T-63;10;;SETOR BUENO;74000-000;${produto};${dia};${preco};;R$ / litro;${bandeira}`;
const nomes = new Map([['GO|GOIANIA', 'Goiânia']]);
const gerar = (...l: string[]) => montar(lerCsv([cab, ...l].join('\r\n')), nomes);

it('lê aspas e ponto e vírgula dentro do campo', () => {
  expect(lerCsv([cab, linha('1', '01/12/2026', '6,49')].join('\n'))[0]?.Revenda).toBe('POSTO "A"; LTDA');
});

it('fica com a coleta mais recente de cada posto, mesmo fora de ordem', () => {
  const { cidades } = gerar(linha('1', '22/12/2026', '6,29'), linha('1', '15/12/2026', '6,49'));
  expect(cidades[0]).toMatchObject({
    id: 'go-goiania',
    nome: 'Goiânia',
    postos: 1,
    medias: { gasolina: 629 },
  });
  expect(cidades[0]?.lista[0]).toMatchObject({
    bandeira: 'Shell',
    precos: { gasolina: [629, '2026-12-22'] },
  });
});

it('linha repetida em dois arquivos conta uma vez no histórico', () => {
  const l = linha('1', '22/12/2026', '6,29');
  expect(gerar(l, l).cidades[0]?.historico.gasolina).toEqual([['2026-12-21', 629, 629, 1]]);
});

it('coleta velha entra no histórico, mas não vira preço atual', () => {
  const { cidades } = gerar(linha('1', '06/10/2026', '5,99'), linha('2', '22/12/2026', '6,29'));
  expect(cidades[0]?.lista).toHaveLength(1);
  expect(cidades[0]?.historico.gasolina).toHaveLength(2);
});

it('ignora preço inválido', () => {
  const r = gerar(
    linha('1', '22/12/2026', '6,29'),
    linha('2', '22/12/2026', ''),
    linha('3', '22/12/2026', '629,00'),
  );
  expect(r.cidades[0]?.postos).toBe(1);
});

it('acha a segunda-feira da semana e arruma as maiúsculas', () => {
  expect(semanaDe('2026-12-27')).toBe('2026-12-21');
  expect(semanaDe('2026-12-28')).toBe('2026-12-28');
  expect(titulo('AVENIDA DAS NACOES')).toBe('Avenida das Nacoes');
});

it('põe a posição do posto e descarta a que cai longe da cidade', () => {
  const locais = new Map<string, [number, number]>([
    ['1', [-16.68, -49.25]],
    ['2', [-16.7, -49.27]],
    ['3', [-23.5, -46.6]],
  ]);
  const linhas = ['1', '2', '3', '4'].map((c) => linha(c, '22/12/2026', '6,29'));
  const { cidades } = montar(lerCsv([cab, ...linhas].join('\n')), nomes, locais);
  expect(cidades[0]?.lista.map((p) => p.local)).toEqual([
    [-16.68, -49.25],
    [-16.7, -49.27],
    undefined,
    undefined,
  ]);
});

it('lê a posição da ANP e recusa a que não é do Brasil', () => {
  expect(lerLocal({ latitude: '-7.0846723', longitude: '-34.8418814' })).toEqual([-7.08467, -34.84188]);
  for (const ruim of [
    { latitude: '', longitude: '' },
    { latitude: '0', longitude: '0' },
    { latitude: '7.08', longitude: '34.8' },
    {},
  ])
    expect(lerLocal(ruim)).toBeUndefined();
});
