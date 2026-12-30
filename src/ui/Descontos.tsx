import { APPS } from '../domain/formato.ts';
import type { AppId, Oferta, Ofertas } from '../domain/tipos.ts';
import { CampoNumero } from './CampoNumero.tsx';

type Props = {
  ofertas: Ofertas;
  /** Apps que servem nesta cidade, na ordem em que aparecem. */
  apps: AppId[];
  escolhido: AppId;
  aberto: boolean;
  aoAbrir: (aberto: boolean) => void;
  aoEscolher: (app: AppId) => void;
  aoMudar: (o: Ofertas) => void;
};

const CAMPOS: { campo: keyof Oferta; titulo: string; rotulo: string; max: number; escala: number }[] = [
  {
    campo: 'descontoLitro',
    titulo: 'Desconto por litro (R$)',
    rotulo: 'desconto por litro em reais',
    max: 5,
    escala: 100,
  },
  { campo: 'cashback', titulo: 'Cashback (%)', rotulo: 'cashback em porcentagem', max: 100, escala: 1 },
  { campo: 'limite', titulo: 'Limite (R$)', rotulo: 'limite do benefício em reais', max: 999, escala: 100 },
];

export function Descontos({ ofertas, apps, escolhido, aberto, aoAbrir, aoEscolher, aoMudar }: Props) {
  const opcoes = apps.flatMap((id) => APPS.filter((a) => a.id === id));
  const ativas = opcoes.filter((a) => ofertas[a.id]?.descontoLitro || ofertas[a.id]?.cashback);
  const app = opcoes.find((a) => a.id === escolhido) ?? opcoes[0];
  if (!app) return null;

  return (
    <details
      id="descontos"
      className="descontos"
      open={aberto}
      onToggle={(e) => aoAbrir(e.currentTarget.open)}
    >
      <summary>
        Tenho desconto ou cashback em app
        <small>{ativas.length ? `Na conta: ${ativas.map((a) => a.nome).join(', ')}` : 'Opcional'}</small>
      </summary>
      <div className="descontos-corpo">
        <div className="apps">
          {opcoes.map((a) => (
            <button key={a.id} type="button" aria-pressed={a === app} onClick={() => aoEscolher(a.id)}>
              {a.nome}
            </button>
          ))}
        </div>
        <div className="campos">
          {CAMPOS.map(({ campo, titulo, rotulo, max, escala }) => (
            <label key={`${app.id}-${campo}`}>
              <span>{titulo}</span>
              <CampoNumero
                rotulo={`${app.nome}: ${rotulo}`}
                opcional
                max={max}
                valor={(ofertas[app.id]?.[campo] ?? 0) / escala}
                aoMudar={(n) =>
                  aoMudar({
                    ...ofertas,
                    [app.id]: {
                      ...(ofertas[app.id] ?? { descontoLitro: 0, cashback: 0, limite: 0 }),
                      [campo]: escala === 1 ? n : Math.round(n * escala),
                    },
                  })
                }
              />
            </label>
          ))}
        </div>
        <p className="miudo">
          Vale em {app.onde}. Copie a oferta que está no app hoje. Se duas servirem no mesmo posto, a conta
          usa só a melhor.
        </p>
      </div>
    </details>
  );
}
