import { dinheiro, NOMES } from '../domain/formato.ts';
import { COMBUSTIVEIS, type Combustivel, type Medias } from '../domain/tipos.ts';

// Segmentos acesos em cada número: cima, dir. cima, dir. baixo, baixo, esq. baixo, esq. cima, meio.
const ACESOS = ['1111110', '0110000', '1101101', '1111001', '0110011', '1011011', '1011111', '1110000'];
ACESOS.push('1111111', '1111011');
const FORMAS = [
  'M4 2h12l-3 4H7z',
  'M18 4v13l-2 2-2-2V8z',
  'M18 23v13l-4-4v-9l2-2z',
  'M4 38h12l-3-4H7z',
  'M2 23v13l4-4v-9l-2-2z',
  'M2 4v13l2 2 2-2V8z',
  'M6 18h8l2 2-2 2H6l-2-2z',
];

function Digitos({ centavos }: { centavos: number }) {
  const [inteiro = '', decimal = ''] = (centavos / 100).toFixed(2).split('.');
  const digito = (d: string, x: number) =>
    FORMAS.map((f, i) => (
      <path
        key={`${x}-${i}`}
        d={f}
        transform={`translate(${x} 0)`}
        className={ACESOS[Number(d)]?.[i] === '1' ? 'aceso' : 'apagado'}
      />
    ));
  const inicio = inteiro.length * 23;
  return (
    <svg className="digitos" viewBox={`0 0 ${inicio + 52} 40`} aria-hidden="true">
      {[...inteiro].flatMap((d, i) => digito(d, i * 23))}
      <circle cx={inicio + 1} cy="36" r="2.6" className="aceso" />
      {[...decimal].flatMap((d, i) => digito(d, inicio + 7 + i * 23))}
    </svg>
  );
}

type Props = {
  titulo: string;
  medias: Medias;
  escolhido: Combustivel;
  aoEscolher: (c: Combustivel) => void;
};

export function Totem({ titulo, medias, escolhido, aoEscolher }: Props) {
  return (
    <section className="totem" aria-label={titulo}>
      <h2>{titulo}</h2>
      <div className="totem-linhas">
        {COMBUSTIVEIS.map((c) => {
          const preco = medias[c];
          if (!preco) return null;
          return (
            <button key={c} type="button" aria-pressed={c === escolhido} onClick={() => aoEscolher(c)}>
              <span>{NOMES[c]}</span>
              <Digitos centavos={preco} />
              <span className="so-leitor">{dinheiro(preco)}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
