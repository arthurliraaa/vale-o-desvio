import { diaMes, dinheiro, NOMES } from '../domain/formato.ts';
import type { Combustivel, Semana } from '../domain/tipos.ts';

const L = 640;
const A = 220;
const M = { cima: 16, baixo: 28, esq: 64, dir: 12 };

export function Historico({ semanas, combustivel }: { semanas: Semana[]; combustivel: Combustivel }) {
  const primeira = semanas[0];
  const ultima = semanas.at(-1);
  if (!primeira || !ultima || semanas.length < 2) return null;

  const valores = semanas.flatMap((s) => [s[1], s[2]]);
  const min = Math.floor((Math.min(...valores) - 5) / 10) * 10;
  const max = Math.ceil((Math.max(...valores) + 5) / 10) * 10;
  const x = (i: number) => M.esq + (i / (semanas.length - 1)) * (L - M.esq - M.dir);
  const y = (v: number) => M.cima + ((max - v) / (max - min)) * (A - M.cima - M.baixo);
  const linha = (k: 1 | 2) => semanas.map((s, i) => `${i ? 'L' : 'M'}${x(i)} ${y(s[k])}`).join('');
  const mudou = ultima[1] - primeira[1];
  const frase =
    Math.abs(mudou) < 2
      ? `A média está igual à da semana de ${diaMes(primeira[0])}.`
      : `A média ${mudou > 0 ? 'subiu' : 'caiu'} ${dinheiro(Math.abs(mudou))} desde a semana de ${diaMes(primeira[0])}.`;

  return (
    <section className="bloco">
      <h2>{NOMES[combustivel]} nas últimas semanas</h2>
      <p>{frase}</p>
      <svg className="grafico" viewBox={`0 0 ${L} ${A}`} role="img" aria-label={frase}>
        {[min, (min + max) / 2, max].map((v) => (
          <g key={v}>
            <line x1={M.esq} x2={L - M.dir} y1={y(v)} y2={y(v)} />
            <text x={M.esq - 8} y={y(v) + 5} textAnchor="end">
              {(v / 100).toFixed(2).replace('.', ',')}
            </text>
          </g>
        ))}
        {semanas.map(
          (s, i) =>
            i % 3 === (semanas.length - 1) % 3 && (
              <text key={s[0]} x={x(i)} y={A - 6} textAnchor={i === semanas.length - 1 ? 'end' : 'middle'}>
                {diaMes(s[0])}
              </text>
            ),
        )}
        <path className="media" d={linha(1)} />
        <path className="menor" d={linha(2)} />
        <circle className="media" cx={x(semanas.length - 1)} cy={y(ultima[1])} r="5" />
        <circle className="menor" cx={x(semanas.length - 1)} cy={y(ultima[2])} r="5" />
      </svg>
      <p className="legenda">
        <span className="media">Média na última semana: {dinheiro(ultima[1])}</span>
        <span className="menor">Mais barato: {dinheiro(ultima[2])}</span>
      </p>
    </section>
  );
}
