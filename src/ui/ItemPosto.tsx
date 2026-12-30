import { ChevronDown, MapPin } from 'lucide-react';
import { useState } from 'react';
import { appDaBandeira, comparar } from '../domain/conta.ts';
import { diaMes, dinheiro, nomeDoApp, numero, porUnidade } from '../domain/formato.ts';
import type { Avaliado } from '../domain/lista.ts';
import type { AppId, Cidade, Combustivel } from '../domain/tipos.ts';

type Props = {
  item: Avaliado;
  cidade: Cidade;
  combustivel: Combustivel;
  referencia: number;
  litros: number;
  kmPorLitro: number;
  ehMeu: boolean;
  comparandoCom: string;
  aoMarcarMeu: () => void;
  aoVerDica: () => void;
  temOferta: (app: AppId) => boolean;
  jaAberto?: boolean;
};

export function ItemPosto(p: Props) {
  const { posto, preco, dia, conta, kmMaximo, diferenca, distancia, sobra } = p.item;
  const [aberto, setAberto] = useState(p.jaAberto ?? false);
  // Nulo: a pessoa não mexeu, vale a estimativa pela localização (ou 5 km, sem ela).
  const [kmEscolhido, setKm] = useState<number | null>(null);
  const km = kmEscolhido ?? p.item.km ?? 5;
  const app = appDaBandeira(posto.bandeira);
  const resultado = comparar({
    referencia: p.referencia,
    destino: conta.liquido,
    litros: p.litros,
    kmPorLitro: p.kmPorLitro,
    km,
  });
  const mapa = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `posto ${posto.bandeira === 'Sem bandeira' ? '' : posto.bandeira} ${posto.endereco}, ${posto.bairro}, ${p.cidade.nome} - ${p.cidade.uf}`,
  )}`;

  return (
    <li className="posto" data-aberto={aberto}>
      <button type="button" className="posto-topo" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
        <strong className="posto-preco">{dinheiro(preco)}</strong>
        <span className="posto-nome">
          <b>
            {posto.bandeira}, {posto.bairro || posto.nome}
          </b>
          <span>
            {posto.endereco}
            {distancia !== undefined && `, a ${numero(distancia)} km`}
          </span>
          {p.ehMeu ? (
            <span>O posto onde você abastece</span>
          ) : diferenca > 0 && p.item.km && sobra !== undefined ? (
            <span className={sobra > 0 ? 'bom' : undefined}>
              {sobra > 0
                ? `Sobram ${dinheiro(sobra)}, já descontados os ${p.item.km} km a mais`
                : `Economiza ${dinheiro(diferenca)}, mas não paga os ${p.item.km} km a mais`}
            </span>
          ) : diferenca > 0 ? (
            <span className="bom">
              Economiza {dinheiro(diferenca)},{' '}
              {kmMaximo > 0 ? `compensa até ${kmMaximo} km a mais` : 'só se for caminho'}
            </span>
          ) : (
            <span>
              {diferenca === 0 ? 'Mesmo preço que' : `${dinheiro(-diferenca)} mais caro que`}{' '}
              {p.comparandoCom}
            </span>
          )}
        </span>
        <ChevronDown size={20} aria-hidden="true" />
      </button>

      {aberto && (
        <div className="posto-detalhe">
          {!p.ehMeu && diferenca > 0 && (
            <div className="desvio">
              <label>
                <span>
                  Se eu rodar <b>{km} km</b> a mais, ida e volta
                </span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(20, p.item.km ?? 0, Math.ceil((kmMaximo * 1.5) / 5) * 5)}
                  value={km}
                  onChange={(e) => setKm(Number(e.target.value))}
                />
              </label>
              <p className={resultado.sobra > 0 ? 'bom' : 'ruim'} role="status">
                {resultado.sobra > 0
                  ? `Compensa: sobram ${dinheiro(resultado.sobra)}`
                  : resultado.sobra === 0
                    ? 'Dá na mesma'
                    : `Não compensa: você perde ${dinheiro(-resultado.sobra)}`}
              </p>
            </div>
          )}
          {conta.app && (
            <p>
              Com {nomeDoApp(conta.app)}: {dinheiro(conta.bomba - conta.desconto)} no posto
              {conta.volta > 0 && ` e ${dinheiro(conta.volta)} voltam depois`}.
            </p>
          )}
          {app && !p.temOferta(app) && (
            <p className="dica">
              Este posto pode ter desconto no {nomeDoApp(app)}. Confira no app se ele participa.{' '}
              <button type="button" className="link" onClick={p.aoVerDica}>
                Pôr meu desconto na conta
              </button>
            </p>
          )}
          <p className="miudo">
            {posto.nome}. Preço por {porUnidade(p.combustivel)} visto em {diaMes(dia)}.
          </p>
          <div className="acoes">
            <a className="botao" href={mapa} target="_blank" rel="noreferrer">
              <MapPin size={18} aria-hidden="true" /> Ver no mapa
            </a>
            <button type="button" className="botao" onClick={p.aoMarcarMeu}>
              {p.ehMeu ? 'Não é mais o meu posto' : 'É aqui que eu abasteço'}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
