import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const posto = (id: string, bandeira: string, bairro: string, gasolina: number) => ({
  id,
  nome: `Posto ${id}`,
  bandeira,
  endereco: `Rua ${id}, 10`,
  bairro,
  precos: { gasolina: [gasolina, '2026-12-22'], etanol: [400, '2026-12-22'] },
});
const resumo = { id: 'go-goiania', nome: 'Goiânia', uf: 'GO', postos: 3 };
const cidade = {
  ...resumo,
  lista: [
    posto('A', 'Shell', 'Centro', 600),
    posto('B', 'Ipiranga', 'Bueno', 620),
    posto('C', 'Sem bandeira', 'Sul', 580),
  ],
  medias: { gasolina: 600, etanol: 400 },
  historico: {
    gasolina: [
      ['2026-12-14', 610, 590, 3],
      ['2026-12-21', 600, 580, 3],
    ],
  },
};

async function abrir(page: Page, url = '/') {
  await page.route('**/dados/indice.json', (r) =>
    r.fulfill({
      json: {
        de: '2026-11-30',
        ate: '2026-12-26',
        brasil: { gasolina: 646, etanol: 456 },
        cidades: [resumo],
      },
    }),
  );
  await page.route('**/dados/go-goiania.json', (r) => r.fulfill({ json: cidade }));
  await page.goto(url);
}

const semSobra = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test('da busca à resposta em dois passos, e lembra na volta', async ({ page }) => {
  await abrir(page);
  await page.getByLabel('Em qual cidade você abastece?').fill('goiania');
  await page.getByRole('button', { name: 'Goiânia GO' }).click();
  // 40 L: média 240,00, posto C 232,00. 8,00 / 5,80 * 11 km/l = 15 km.
  const placa = page.getByRole('region', { name: 'Resposta' });
  await expect(placa).toContainText('até 15 km a mais');
  await expect(placa).toContainText('R$ 8,00');
  await page.reload();
  await expect(placa).toContainText('15 km');
});

test('desconto do app muda o vencedor', async ({ page }) => {
  await abrir(page, '/?cidade=go-goiania');
  await page.getByText('Tenho desconto ou cashback em app').click();
  await page.getByLabel('Shell Box: desconto por litro').fill('0,50');
  const placa = page.getByRole('region', { name: 'Resposta' });
  await expect(placa).toContainText(/posto Shell\s*Rua A/);
  await expect(placa).toContainText('já com Shell Box');
});

test('simula o desvio e compara com o posto de costume', async ({ page }) => {
  await abrir(page, '/?cidade=go-goiania');
  await page.getByRole('button', { name: /Sem bandeira, Sul/ }).click();
  await page.getByRole('slider').fill('5');
  await expect(page.getByRole('status')).toHaveText(/Compensa: sobram R\$\s5,36/);
  await page.getByRole('slider').fill('20');
  await expect(page.getByRole('status')).toContainText('Não compensa');
  await page.getByRole('button', { name: 'É aqui que eu abasteço' }).click();
  await expect(page.getByRole('region', { name: 'Resposta' })).toContainText(
    'Você já abastece no mais barato',
  );
});

test('avisa quando os preços não carregam e deixa tentar de novo', async ({ page }) => {
  let falhar = true;
  await abrir(page);
  await page.route('**/dados/go-goiania.json', (r) =>
    falhar ? r.fulfill({ status: 500 }) : r.fulfill({ json: cidade }),
  );
  await page.goto('/?cidade=go-goiania');
  await expect(page.getByRole('alert')).toBeVisible();
  falhar = false;
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(page.getByRole('region', { name: 'Resposta' })).toBeVisible();
});

for (const largura of [320, 390, 1280])
  test(`cabe na tela e passa na acessibilidade em ${largura}px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await abrir(page);
    await expect(page.getByRole('button', { name: 'Goiânia GO' })).toBeVisible();
    expect(await semSobra(page)).toBe(true);
    await page.goto('/?cidade=go-goiania');
    await page.getByRole('button', { name: /Shell, Centro/ }).click();
    await page.getByRole('button', { name: 'Pôr meu desconto na conta' }).click();
    await expect(page.getByLabel('Shell Box: cashback')).toBeVisible();
    expect(await semSobra(page)).toBe(true);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  });

for (const largura of [320, 360])
  test(`cabe em ${largura}px mesmo antes de a fonte carregar`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    await page.route('**/*.woff*', (r) => r.abort());
    await abrir(page);
    await expect(page.getByRole('button', { name: 'Goiânia GO' })).toBeVisible();
    expect(await semSobra(page)).toBe(true);
    await page.goto('/?cidade=go-goiania');
    await expect(page.getByRole('region', { name: 'Resposta' })).toBeVisible();
    expect(await semSobra(page)).toBe(true);
  });

test('filtro acha o bairro com ou sem acento', async ({ page }) => {
  const muitos = Array.from({ length: 12 }, (_, i) =>
    posto(`P${i}`, 'Shell', i ? 'Centro' : 'Universitario', 600 + i),
  );
  await abrir(page);
  await page.route('**/dados/go-goiania.json', (r) => r.fulfill({ json: { ...cidade, lista: muitos } }));
  await page.goto('/?cidade=go-goiania');
  await page.getByLabel('Filtrar postos').fill('universitário');
  await expect(page.getByRole('button', { name: /Shell, / })).toHaveCount(1);
});

test('com preços parecidos, sugere o desconto e já mostra os campos', async ({ page }) => {
  const parecidos = {
    ...cidade,
    lista: [
      posto('A', 'Ipiranga', 'Centro', 598),
      posto('B', 'Shell', 'Bueno', 601),
      posto('C', 'Shell', 'Sul', 601),
    ],
  };
  await abrir(page);
  await page.route('**/dados/go-goiania.json', (r) => r.fulfill({ json: parecidos }));
  await page.goto('/?cidade=go-goiania');
  const placa = page.getByRole('region', { name: 'Resposta' });
  await expect(placa).toContainText('Aqui o que compensa é o desconto no app');
  await expect(page.getByLabel('KMV / Abastece Aí: desconto')).toHaveCount(0);
  await page.getByLabel('Shell Box: desconto por litro').fill('0,20');
  await expect(placa).toContainText('já com Shell Box');
  await expect(page.getByLabel('Shell Box: desconto por litro')).toBeVisible();
  await page.getByRole('button', { name: /^KMV/ }).click();
  await expect(page.getByLabel('KMV / Abastece Aí: desconto por litro')).toBeVisible();
});

test('aceita o valor em reais no lugar dos litros, e lembra', async ({ page }) => {
  await abrir(page, '/?cidade=go-goiania');
  await page.getByRole('button', { name: 'reais' }).click();
  await page.getByLabel('Valor em reais').fill('120');
  // 120,00 a 6,00 de média = 20 L. No posto C, 20 L a 5,80 = 116,00.
  await expect(page.getByText('cerca de 20 litros')).toBeVisible();
  const placa = page.getByRole('region', { name: 'Resposta' });
  await expect(placa).toContainText('R$ 4,00 a menos');
  await page.reload();
  await expect(page.getByLabel('Valor em reais')).toHaveValue('120');
  await page.getByRole('button', { name: 'litros' }).click();
  await expect(placa).toContainText('R$ 8,00 a menos');
});

test('mapa mostra o preço de cada posto e abre os detalhes ao tocar', async ({ page }) => {
  await page.route('https://tile.openstreetmap.org/**', (r) => r.abort());
  await abrir(page);
  const lista = cidade.lista.map((p, i) => (i < 2 ? { ...p, local: [-16.68 - i / 50, -49.25] } : p));
  await page.route('**/dados/go-goiania.json', (r) => r.fulfill({ json: { ...cidade, lista } }));
  await page.goto('/?cidade=go-goiania');
  await page.getByRole('button', { name: 'Mapa', exact: true }).click();
  await expect(page.locator('.pino')).toHaveCount(2);
  await expect(page.getByText('1 posto sem localização')).toBeVisible();
  await page.getByRole('button', { name: /^Ipiranga, Bueno: R\$\s6,20/ }).click();
  await expect(page.getByRole('button', { name: 'É aqui que eu abasteço' })).toBeVisible();
  expect(await semSobra(page)).toBe(true);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  await page.getByRole('button', { name: 'Lista', exact: true }).click();
  await expect(page.locator('.posto')).toHaveCount(3);
});

test('no mapa, preços não ficam um em cima do outro', async ({ page }) => {
  await page.route('https://tile.openstreetmap.org/**', (r) => r.abort());
  await abrir(page);
  const lista = Array.from({ length: 20 }, (_, i) => ({
    ...posto(`P${i}`, 'Shell', 'Centro', 600 + i),
    local: [-16.68 - (i % 5) / 200, -49.25 - i / 400],
  }));
  await page.route('**/dados/go-goiania.json', (r) => r.fulfill({ json: { ...cidade, lista } }));
  await page.goto('/?cidade=go-goiania');
  await page.getByRole('button', { name: 'Mapa', exact: true }).click();
  await expect(page.locator('.pino')).toHaveCount(20);
  const batidas = await page.locator('.pino:not(.pino-ponto)').evaluateAll((els) => {
    const r = els.map((e) => e.getBoundingClientRect());
    return r.flatMap((a, i) =>
      r
        .slice(i + 1)
        .filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom),
    ).length;
  });
  expect(batidas).toBe(0);
  await expect(page.locator('.pino', { hasText: '6,00' })).toBeVisible();
});

const comPosicao = {
  ...cidade,
  lista: [
    { ...posto('A', 'Shell', 'Centro', 600), local: [-16.68, -49.25] },
    { ...posto('B', 'Ipiranga', 'Bueno', 585), local: [-16.69, -49.25] },
    { ...posto('C', 'Sem bandeira', 'Sul', 580), local: [-16.98, -49.25] },
  ],
};

test('com a localização, escolhe o posto que compensa de verdade', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: -16.68, longitude: -49.25 });
  await abrir(page);
  await page.route('**/dados/go-goiania.json', (r) => r.fulfill({ json: comPosicao }));
  await page.goto('/?cidade=go-goiania');
  const placa = page.getByRole('region', { name: 'Resposta' });
  await expect(placa).toContainText('Rua C');
  await page.getByRole('button', { name: 'Calcular os km de onde estou' }).click();
  // B: 1,45 km de ida, 3 km no total; 3/11 * 5,85 = 1,60. 6,00 - 1,60 = 4,40.
  await expect(placa).toContainText('Rua B');
  await expect(placa).toContainText('R$ 4,40');
  await expect(page.locator('.posto').first()).toContainText('Bueno');
  await page.locator('.posto-topo').first().click();
  await expect(page.getByRole('slider')).toHaveValue('3');
  await expect(page.getByRole('status')).toHaveText(/Compensa: sobram R\$\s4,40/);
  expect(await semSobra(page)).toBe(true);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  // Nada da posição fica guardado.
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('16.68');
  await page.getByRole('button', { name: 'Parar de usar' }).click();
  await expect(placa).toContainText('Rua C');
});

test('localização negada ou longe da cidade explica e não atrapalha', async ({ page, context }) => {
  await abrir(page);
  await page.route('**/dados/go-goiania.json', (r) => r.fulfill({ json: comPosicao }));
  await page.goto('/?cidade=go-goiania');
  const placa = page.getByRole('region', { name: 'Resposta' });
  await page.evaluate(() => {
    navigator.geolocation.getCurrentPosition = (_, erro) => erro?.({ code: 1 } as GeolocationPositionError);
  });
  await page.getByRole('button', { name: 'Calcular os km de onde estou' }).click();
  await expect(page.getByText('A localização está bloqueada')).toBeVisible();
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: -7.12, longitude: -34.86 });
  await page.reload();
  await page.getByRole('button', { name: 'Calcular os km de onde estou' }).click();
  await expect(page.getByText('Você está longe de Goiânia')).toBeVisible();
  await expect(placa).toContainText('Rua C');
});

test('com preços parecidos e localização, a placa mostra só o melhor para a pessoa', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: -16.68, longitude: -49.25 });
  const lista = [
    { ...posto('A', 'Shell', 'Centro', 600), local: [-16.68, -49.25] },
    { ...posto('B', 'Ipiranga', 'Bueno', 598), local: [-16.78, -49.25] },
  ];
  await abrir(page);
  await page.route('**/dados/go-goiania.json', (r) => r.fulfill({ json: { ...cidade, lista } }));
  await page.goto('/?cidade=go-goiania');
  const placa = page.getByRole('region', { name: 'Resposta' });
  await expect(placa).toContainText('Rua B');
  await page.getByRole('button', { name: 'Calcular os km de onde estou' }).click();
  await expect(placa).toContainText('posto Shell (Rua A, 10), a 0 km');
  await expect(placa).not.toContainText('Rua B');
  await expect(placa).toContainText('o que compensa é o desconto no app');
});
