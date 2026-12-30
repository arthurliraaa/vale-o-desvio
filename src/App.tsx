import { LocateFixed } from 'lucide-react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { lerPreferencias, salvarPreferencias, type Preferencias } from './data/preferencias.ts';
import { useLocalizacao, type Localizacao } from './data/useLocalizacao.ts';
import { useDados } from './data/useDados.ts';
import { appDaBandeira, melhorPorKm } from './domain/conta.ts';
import { diaMes, dinheiro, NOMES, numero, simples, unidade } from './domain/formato.ts';
import { longeDeTodos } from './domain/distancia.ts';
import { appsDaCidade, avaliar, litrosPorValor, type Avaliado } from './domain/lista.ts';
import type { AppId, Cidade, Indice } from './domain/tipos.ts';
import { BuscaCidade } from './ui/BuscaCidade.tsx';
import { CampoNumero } from './ui/CampoNumero.tsx';
import { Descontos } from './ui/Descontos.tsx';
import { Historico } from './ui/Historico.tsx';
import { ItemPosto } from './ui/ItemPosto.tsx';
import { Placa } from './ui/Placa.tsx';
import { Totem } from './ui/Totem.tsx';

const POR_VEZ = 10;
// O mapa pesa; só é baixado por quem abre.
const Mapa = lazy(() => import('./ui/Mapa.tsx'));

export function App() {
  const [pref, setPref] = useState(lerPreferencias);
  const onde = useLocalizacao();
  const [trocando, setTrocando] = useState(false);
  const mudar = (parte: Partial<Preferencias>) => setPref((p) => ({ ...p, ...parte }));

  useEffect(() => {
    salvarPreferencias(pref);
    const url = new URL(location.href);
    if (pref.cidade) url.searchParams.set('cidade', pref.cidade);
    else url.searchParams.delete('cidade');
    history.replaceState(null, '', url);
  }, [pref]);

  const indice = useDados<Indice>('/dados/indice.json');
  const existe = indice.dados?.cidades.some((c) => c.id === pref.cidade);
  const cidade = useDados<Cidade>(existe ? `/dados/${pref.cidade}.json` : null);

  const erro = indice.erro ? indice : cidade.erro ? cidade : null;
  const buscando = trocando || (indice.dados ? !existe : !pref.cidade);
  const medias = (!buscando && cidade.dados?.medias) || indice.dados?.brasil;
  // Nem toda cidade tem todos os combustíveis.
  const combustivel = medias && !medias[pref.combustivel] ? 'gasolina' : pref.combustivel;

  return (
    <>
      <header className="topo">
        <img src="/icone.svg" alt="" width="32" height="32" />
        <span>Vale o Desvio</span>
      </header>
      <main>
        <div className="abertura">
          <div>
            <h1>Compensa ir até o posto mais barato?</h1>
            {buscando ? (
              <BuscaCidade
                cidades={indice.dados?.cidades ?? []}
                focar={trocando}
                aoEscolher={(id) => {
                  mudar({ cidade: id });
                  setTrocando(false);
                }}
              />
            ) : (
              cidade.dados && (
                <p className="onde">
                  {cidade.dados.nome}, {cidade.dados.uf}
                  <button type="button" className="link" onClick={() => setTrocando(true)}>
                    Trocar cidade
                  </button>
                </p>
              )
            )}
          </div>
          {medias && (
            <Totem
              titulo={buscando || !cidade.dados ? 'Média no Brasil' : `Média em ${cidade.dados.nome}`}
              medias={medias}
              escolhido={combustivel}
              aoEscolher={(c) => mudar({ combustivel: c })}
            />
          )}
        </div>

        {erro && (
          <p className="aviso" role="alert">
            Não deu para carregar os preços.{' '}
            <button type="button" className="link" onClick={erro.tentar}>
              Tentar de novo
            </button>
          </p>
        )}
        {!buscando && !erro && !cidade.dados && <p className="aviso">Carregando os postos…</p>}
        {!buscando && cidade.dados && (
          <Resultado
            key={cidade.dados.id}
            cidade={cidade.dados}
            pref={{ ...pref, combustivel }}
            mudar={mudar}
            onde={onde}
          />
        )}
      </main>
      <footer>
        {indice.dados && (
          <p>
            Preços da pesquisa semanal da{' '}
            <a href="https://www.gov.br/anp/pt-br/assuntos/precos-e-defesa-da-concorrencia/precos">ANP</a>,
            coletados de {diaMes(indice.dados.de)} a {diaMes(indice.dados.ate)}. A pesquisa visita só parte
            dos postos e o preço pode ter mudado desde então.
          </p>
        )}
        <p>
          Sem ligação com a ANP, os postos ou os apps citados. O que você digita e a sua localização ficam só
          no seu aparelho.
        </p>
      </footer>
    </>
  );
}

type ResultadoProps = {
  cidade: Cidade;
  pref: Preferencias;
  mudar: (p: Partial<Preferencias>) => void;
  onde: Localizacao;
};

function Resultado({ cidade, pref, mudar, onde }: ResultadoProps) {
  const { combustivel, ofertas } = pref;
  const emReais = pref.medida === 'reais';
  const litros = emReais
    ? litrosPorValor(cidade, combustivel, pref.valor, pref.meuPosto[cidade.id])
    : pref.litros[combustivel];
  const kmPorLitro = pref.consumo[combustivel];
  const [quantos, setQuantos] = useState(POR_VEZ);
  const [filtro, setFiltro] = useState('');
  const [noMapa, setNoMapa] = useState(false);
  const [noPino, setNoPino] = useState<string | null>(null);
  // Nulo: a pessoa ainda não abriu nem fechou, então o app decide.
  const [descontosAbertos, setDescontosAbertos] = useState<boolean | null>(null);
  const [app, setApp] = useState<AppId | null>(null);

  const longe =
    onde.local !== undefined &&
    longeDeTodos(
      onde.local,
      cidade.lista.flatMap((p) => (p.local ? [p.local] : [])),
    );
  const origem = longe ? undefined : onde.local;

  const { itens, maisBarato, referencia, meu, sugerirApp } = avaliar({
    cidade,
    combustivel,
    litros,
    kmPorLitro,
    ofertas,
    meuPosto: pref.meuPosto[cidade.id],
    origem,
  });
  const primeiro = itens[0];
  const apps = appsDaCidade(cidade);
  const comparandoCom = meu ? 'o seu posto' : 'a média';
  const busca = simples(filtro);
  const visiveis = busca
    ? itens.filter(({ posto: p }) =>
        simples(`${p.bandeira} ${p.bairro} ${p.endereco} ${p.nome}`).includes(busca),
      )
    : itens;

  const flex = melhorPorKm(
    cidade.medias.gasolina,
    pref.consumo.gasolina,
    cidade.medias.etanol,
    pref.consumo.etanol,
  );

  const marcarMeu = (id: string) => {
    const meuPosto = { ...pref.meuPosto };
    if (meuPosto[cidade.id] === id) delete meuPosto[cidade.id];
    else meuPosto[cidade.id] = id;
    mudar({ meuPosto });
  };

  const escolhido = visiveis.find((i) => i.posto.id === noPino);
  const semLocal = visiveis.filter((i) => !i.posto.local).length;
  const mostrar = (item: Avaliado, jaAberto = false) => (
    <ItemPosto
      key={item.posto.id}
      jaAberto={jaAberto}
      item={item}
      cidade={cidade}
      combustivel={combustivel}
      referencia={referencia}
      litros={litros}
      kmPorLitro={kmPorLitro}
      ehMeu={meu?.id === item.posto.id}
      comparandoCom={comparandoCom}
      aoMarcarMeu={() => marcarMeu(item.posto.id)}
      temOferta={(app) => Boolean(ofertas[app]?.descontoLitro || ofertas[app]?.cashback)}
      aoVerDica={() => {
        setApp(appDaBandeira(item.posto.bandeira));
        setDescontosAbertos(true);
        document.getElementById('descontos')?.scrollIntoView();
      }}
    />
  );

  return (
    <>
      {primeiro && maisBarato && (
        <Placa
          melhor={primeiro}
          maisBarato={maisBarato}
          meu={meu}
          combustivel={combustivel}
          sugerirApp={sugerirApp}
        />
      )}

      <p className="carro">
        Vou pôr{' '}
        {emReais ? (
          <CampoNumero
            key="valor"
            rotulo="Valor em reais"
            valor={pref.valor / 100}
            max={9999}
            aoMudar={(n) => mudar({ valor: Math.round(n * 100) })}
          />
        ) : (
          <CampoNumero
            key={`l-${combustivel}`}
            rotulo={`Quantidade em ${unidade(combustivel)}`}
            valor={pref.litros[combustivel]}
            max={999}
            aoMudar={(n) => mudar({ litros: { ...pref.litros, [combustivel]: n } })}
          />
        )}{' '}
        <span className="medida" role="group" aria-label="Medida">
          <button type="button" aria-pressed={!emReais} onClick={() => mudar({ medida: 'litros' })}>
            {unidade(combustivel)}
          </button>
          <button type="button" aria-pressed={emReais} onClick={() => mudar({ medida: 'reais' })}>
            reais
          </button>
        </span>{' '}
        e meu carro faz{' '}
        <CampoNumero
          key={`c-${combustivel}`}
          rotulo={`Consumo em km por ${combustivel === 'gnv' ? 'm³' : 'litro'}`}
          valor={kmPorLitro}
          max={99}
          aoMudar={(n) => mudar({ consumo: { ...pref.consumo, [combustivel]: n } })}
        />{' '}
        km/{combustivel === 'gnv' ? 'm³' : 'l'}.
        {emReais && (
          <small>
            {dinheiro(pref.valor)} compram cerca de{' '}
            {litros.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} {unidade(combustivel)}{' '}
            {meu ? 'no seu posto' : 'na média da cidade'}. A economia é para essa quantidade.
          </small>
        )}
      </p>

      <div className="onde-estou">
        {origem ? (
          <p>
            Km estimados de onde você está.{' '}
            <button type="button" className="link" onClick={onde.parar}>
              Parar de usar
            </button>
          </p>
        ) : (
          <button type="button" className="botao" disabled={onde.buscando} onClick={onde.pedir}>
            <LocateFixed size={18} aria-hidden="true" />
            {onde.buscando ? 'Procurando você…' : 'Calcular os km de onde estou'}
          </button>
        )}
        {(onde.erro || longe) && (
          <p className="aviso" role="alert">
            {onde.erro ?? `Você está longe de ${cidade.nome}. Troque a cidade para calcular os km.`}
          </p>
        )}
      </div>

      <Descontos
        ofertas={ofertas}
        apps={apps}
        escolhido={app ?? apps[0] ?? 'outro'}
        aberto={descontosAbertos ?? sugerirApp}
        aoAbrir={setDescontosAbertos}
        aoEscolher={setApp}
        aoMudar={(o) => {
          setDescontosAbertos(true);
          mudar({ ofertas: o });
        }}
      />

      <section className="bloco">
        <h2>
          {NOMES[combustivel]} em {itens.length} {itens.length === 1 ? 'posto' : 'postos'}
        </h2>
        {itens.length > POR_VEZ && (
          <input
            className="filtro"
            type="search"
            aria-label="Filtrar postos"
            placeholder="Filtrar por bairro, rua ou bandeira"
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
          />
        )}
        <div className="modos" role="group" aria-label="Como ver os postos">
          <button type="button" aria-pressed={!noMapa} onClick={() => setNoMapa(false)}>
            Lista
          </button>
          <button type="button" aria-pressed={noMapa} onClick={() => setNoMapa(true)}>
            Mapa
          </button>
        </div>
        {visiveis.length === 0 && <p className="aviso">Nenhum posto com esse nome.</p>}
        {noMapa ? (
          <>
            <Suspense fallback={<p className="mapa aviso">Abrindo o mapa…</p>}>
              <Mapa
                itens={visiveis}
                origem={origem}
                meu={meu?.id}
                escolhido={noPino}
                aoEscolher={setNoPino}
              />
            </Suspense>
            {escolhido ? (
              <ul className="postos">{mostrar(escolhido, true)}</ul>
            ) : (
              <p className="miudo">
                Toque em um posto para ver os detalhes e aproxime para ver mais preços. Em verde, os que saem
                mais em conta que {comparandoCom}.
              </p>
            )}
            {semLocal > 0 && (
              <p className="miudo">
                {semLocal}{' '}
                {semLocal === 1 ? 'posto sem localização aparece' : 'postos sem localização aparecem'} só na
                lista.
              </p>
            )}
          </>
        ) : (
          <>
            <ul className="postos">{visiveis.slice(0, quantos).map((item) => mostrar(item))}</ul>
            {visiveis.length > quantos && (
              <button type="button" className="botao" onClick={() => setQuantos(quantos + 20)}>
                Mostrar mais postos
              </button>
            )}
          </>
        )}
      </section>

      {flex && (
        <section className="bloco">
          <h2>Etanol ou gasolina?</h2>
          <p>
            Na média da cidade,{' '}
            <b>{flex.melhor === 'etanol' ? 'o etanol' : 'a gasolina'} sai mais em conta</b>. O etanol compensa
            até {dinheiro(flex.etanolAte)} por litro; hoje a média é {dinheiro(cidade.medias.etanol ?? 0)}.
          </p>
          <p className="miudo">
            Conta para um carro que faz {numero(pref.consumo.gasolina)} km/l com gasolina e{' '}
            {numero(pref.consumo.etanol)} km/l com etanol. Para mudar, escolha o combustível no totem.
          </p>
        </section>
      )}

      <Historico semanas={cidade.historico[combustivel] ?? []} combustivel={combustivel} />
    </>
  );
}
