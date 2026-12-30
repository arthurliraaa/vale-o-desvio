import { dinheiro, nomeDoApp, numero, porUnidade } from '../domain/formato.ts';
import type { Avaliado } from '../domain/lista.ts';
import type { Combustivel, Posto } from '../domain/tipos.ts';

type Props = {
  /** O melhor para a pessoa: com a localização, já descontados os km. */
  melhor: Avaliado;
  maisBarato: Avaliado;
  meu?: Posto;
  combustivel: Combustivel;
  sugerirApp: boolean;
};

const nome = (p: Posto) => (p.bandeira === 'Sem bandeira' ? 'posto' : `posto ${p.bandeira}`);

export function Placa({ melhor, maisBarato, meu, combustivel, sugerirApp }: Props) {
  const { posto, preco, conta, diferenca, kmMaximo, km, sobra, distancia } = melhor;
  const comparandoCom = meu ? 'o seu posto' : 'a média';
  const precoPorUnidade = `${dinheiro(preco)} por ${porUnidade(combustivel)}`;
  const comApp = conta.app ? `, já com ${nomeDoApp(conta.app)}` : '';
  const destino = (
    <>
      {nome(posto)}
      <br />
      {posto.endereco}
      {distancia !== undefined && `, a ${numero(distancia)} km`}
    </>
  );

  let conteudo;
  if (sugerirApp) {
    const { diferenca: economia, kmMaximo: ate } = maisBarato;
    conteudo = (
      <>
        <p>Aqui o que compensa é o desconto no app</p>
        {distancia !== undefined ? (
          <p className="placa-conta">
            Os preços são parecidos. Contando os km, o melhor para você é{' '}
            {posto === meu
              ? 'o seu posto mesmo'
              : `o ${nome(posto)} (${posto.endereco}), a ${numero(distancia)} km: ${precoPorUnidade}`}
            .
          </p>
        ) : (
          <p className="placa-conta">
            Os preços são parecidos. O mais barato, {dinheiro(maisBarato.preco)} no {nome(maisBarato.posto)} (
            {maisBarato.posto.endereco}),{' '}
            {economia > 0
              ? `economiza só ${dinheiro(economia)} e ${ate > 0 ? `compensa até ${ate} km a mais` : 'não paga nenhum desvio'}`
              : `não sai mais em conta que ${comparandoCom}`}
            .
          </p>
        )}
        <p className="placa-conta">Ponha sua oferta abaixo e veja quem ganha.</p>
      </>
    );
  } else if (km !== undefined && sobra !== undefined) {
    conteudo =
      posto === meu ? (
        <>
          <p>Fique no seu posto</p>
          <p className="placa-conta">Nenhum outro economiza o bastante para pagar os km a mais.</p>
        </>
      ) : sobra > 0 ? (
        <>
          <p>
            Compensa ir: sobram <strong>{dinheiro(sobra)}</strong>
          </p>
          <p className="placa-destino">no {destino}</p>
          <p className="placa-conta">
            {precoPorUnidade}
            {comApp}.{' '}
            {km > 0
              ? `A conta já desconta ${km} km ${meu ? 'a mais que ir ao seu posto' : 'de ida e volta'}.`
              : 'Fica tão perto quanto o seu posto, ou mais.'}
          </p>
        </>
      ) : (
        <>
          <p>Não compensa ir longe</p>
          <p className="placa-destino">Para você, o melhor é o {destino}</p>
          <p className="placa-conta">
            {precoPorUnidade}
            {comApp}. Os mais baratos gastam a economia no caminho.
          </p>
        </>
      );
  } else if (kmMaximo > 0) {
    conteudo = (
      <>
        <p>
          Compensa rodar até <strong>{kmMaximo} km</strong> a mais
        </p>
        <p className="placa-destino">para abastecer no {destino}</p>
        <p className="placa-conta">
          {precoPorUnidade}. São {dinheiro(diferenca)} a menos que{' '}
          {meu ? 'no seu posto' : 'na média da cidade'}
          {comApp}.
        </p>
      </>
    );
  } else {
    conteudo = (
      <>
        <p>{posto === meu ? 'Você já abastece no mais barato' : 'Não compensa desviar'}</p>
        <p className="placa-conta">
          Nenhum posto pesquisado sai mais em conta que {meu ? 'o seu' : 'a média da cidade'}.
        </p>
      </>
    );
  }
  return (
    <section className="placa" aria-label="Resposta">
      {conteudo}
    </section>
  );
}
