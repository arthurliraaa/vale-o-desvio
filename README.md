# Vale o Desvio

No ar: https://vale-o-desvio.vercel.app

Mostra o preço do combustível nos postos da cidade e responde: **até quantos quilômetros a mais compensa rodar para pagar menos?**

## O que faz

- Lista os postos do mais barato ao mais caro, com o preço mais recente de cada um.
- Calcula a economia já descontando o combustível gasto no desvio.
- Compara com a média da cidade ou com o posto onde a pessoa costuma abastecer.
- Aceita a quantidade em litros ou em reais e mostra os postos em lista ou no mapa.
- Se a pessoa permitir, usa a localização para estimar os km e pôr no topo o posto que compensa de verdade.
- Põe na conta o desconto por litro e o cashback de apps (Shell Box, Premmia, KMV) ou de cartões.
- Compara etanol e gasolina pelo consumo do carro e mostra o histórico semanal.

## Rodar

```bash
npm install
npm run dados     # baixa os preços mais recentes
npm run dev       # http://localhost:5700
npm run check     # estilo, tipos e testes das contas
npm run test:e2e  # uso completo no Chrome
```

## Como a conta é feita

- `diferença = custo no posto de referência − custo no posto escolhido`, com as ofertas aplicadas.
- `desvio = km a mais ÷ km por litro × preço por litro pago no posto escolhido`.
- Compensa enquanto a diferença for maior que o desvio. Tempo e desgaste do carro não entram.
- Com a localização, os km são a linha reta mais 30%, ida e volta. Quem marcou o posto de costume só conta o que passa da ida até ele.
- Duas ofertas nunca se somam: vale a melhor.

## Dados

Pesquisa semanal de preços e cadastro de postos da ANP (dados abertos; a posição no mapa vem do cadastro), mapa do OpenStreetMap e nomes de municípios do IBGE. `npm run dados` grava um arquivo por cidade em `public/dados`, em uns 7 minutos, porque a API da ANP limita os pedidos. O GitHub faz isso toda quarta-feira (`.github/workflows/precos.yml`).

Limites: a pesquisa cobre cerca de 410 cidades e só parte dos postos, e o preço pode ter mudado depois da coleta. As ofertas dos apps são digitadas pela pessoa, porque mudam toda semana.

## Código

| Pasta         | O que tem                                               |
| ------------- | ------------------------------------------------------- |
| `src/domain/` | Contas puras, em centavos, sem React.                   |
| `src/data/`   | Leitura dos arquivos e preferências salvas no aparelho. |
| `src/ui/`     | Componentes.                                            |
| `tools/`      | Preparação dos dados da ANP.                            |
