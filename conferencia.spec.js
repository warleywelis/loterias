// Valores esperados calculados à mão pelas regras de cada loteria, não pelo app.
const { test, expect } = require('@playwright/test');

const seq = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const res = (dezenas, extra = {}) => ({ dezenas: dezenas.map(n => String(n).padStart(2, '0')), trevos: [], ...extra });

test.beforeEach(async ({ page }) => {
  // nada sai para a internet: os testes não dependem de API externa
  await page.route(u => u.hostname !== '127.0.0.1', r => r.abort());
});

const CASOS = [
  // nome, jogo, resultado, faixas esperadas [faixa, quantidade]
  ['Mega 7 dezenas com sena', { l: 'megasena', d: seq(1, 7) }, res(seq(1, 6)), [[1, 1], [2, 6]]],
  ['Mega quadra', { l: 'megasena', d: [1, 2, 3, 4, 50, 51] }, res(seq(1, 6)), [[3, 1]]],
  ['Mega terno não paga', { l: 'megasena', d: [1, 2, 3, 49, 50, 51] }, res(seq(1, 6)), []],
  ['Lotofácil 16 dezenas', { l: 'lotofacil', d: seq(1, 16) }, res(seq(1, 15)), [[1, 1], [2, 15]]],
  ['Lotofácil 11 acertos', { l: 'lotofacil', d: [...seq(1, 11), ...seq(16, 19)] }, res(seq(1, 15)), [[5, 1]]],
  ['Quina 6 dezenas', { l: 'quina', d: seq(1, 6) }, res(seq(1, 5)), [[1, 1], [2, 5]]],
  ['Quina duque', { l: 'quina', d: [1, 2, 70, 71, 72] }, res(seq(1, 5)), [[4, 1]]],
  ['Lotomania 20', { l: 'lotomania', d: seq(0, 49) }, res(seq(0, 19)), [[1, 1]]],
  ['Lotomania zero', { l: 'lotomania', d: seq(0, 49) }, res(seq(50, 69)), [[7, 1]]],
  ['Lotomania 1 não paga', { l: 'lotomania', d: seq(0, 49) }, res([5, ...seq(50, 68)]), []],
  ['Timemania 7 e time', { l: 'timemania', d: seq(1, 10), time: 'GOIAS' }, res(seq(1, 7), { timeCoracao: 'GOIÁS/GO' }), [[1, 1], [6, 1]]],
  ['Dupla Sena dois sorteios', { l: 'duplasena', d: seq(1, 7) }, res([...seq(1, 6), 1, 2, 3, 40, 41, 42]), [[1, 1], [2, 6], [8, 4]]],
  ['Dia de Sorte 8 com mês', { l: 'diadesorte', d: seq(1, 8), mes: 'Março' }, res(seq(1, 7), { mesSorte: 'Março' }), [[1, 1], [2, 7], [5, 8]]],
  ['Super Sete duas na coluna', { l: 'supersete', d: [[1, 9], [1], [1], [1], [1], [1], [1]] }, res([1, 1, 1, 1, 1, 1, 1]), [[1, 1], [2, 1]]],
  ['Milionária 7 dezenas 3 trevos', { l: 'maismilionaria', d: seq(1, 7), tr: [1, 2, 3] }, res(seq(1, 6), { trevos: ['1', '2'] }), [[1, 1], [2, 2], [3, 6], [4, 12]]],
];

for (const [nome, jogo, resultado, esperado] of CASOS) {
  test(nome, async ({ page }) => {
    await page.goto('/');
    const obtido = await page.evaluate(([g, r]) => conferir(g, r), [jogo, resultado]);
    expect(obtido.sort((a, b) => a[0] - b[0])).toEqual(esperado);
  });
}

test('prêmio soma faixa x quantidade', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(() => premio([[1, 1], [2, 6]],
    { premiacoes: [{ faixa: 1, valorPremio: 1000 }, { faixa: 2, valorPremio: 10 }] }))).toBe(1060);
  expect(await page.evaluate(() => price({ l: 'megasena', d: [1, 2, 3, 4, 5, 6, 7] }))).toBe(42);
});

const MEGA = { 100: { concurso: 100, data: '01/01/2026', dezenas: ['01', '02', '03', '04', '05', '06'], trevos: [],
  dataProximoConcurso: '31/12/2099', premiacoes: [{ faixa: 1, ganhadores: 1, valorPremio: 1000 }, { faixa: 2, ganhadores: 6, valorPremio: 10 }] } };

async function salvarJogo(page, dezenas) {
  await page.goto('/');
  await page.locator('#adv > summary').click();
  await page.locator('#n').fill(String(dezenas.length));
  for (const d of dezenas) await page.locator(`[data-v="${d}"]`).click();
  await page.locator('#q').fill('1');
  await page.locator('#gen').click();
  await page.locator('#conc').fill('100');
  await page.locator('#sv').click();
}
const rotaMega = (page, corpo) => page.route('**/dados/megasena.json', r => r.fulfill({ json: corpo }));

test('tela: salvar, conferir, ver prêmio, backup e restauração', async ({ page }) => {
  await rotaMega(page, MEGA);
  await salvarJogo(page, seq(1, 7));
  await expect(page.locator('#app')).toContainText(/Premiado:\s*R\$\s*1\.060,00/);
  const [arquivo] = await Promise.all([page.waitForEvent('download'),
    page.locator('[data-t="a"]').click().then(() => page.locator('#exp').click())]);
  const caminho = await arquivo.path();
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.locator('[data-t="a"]').click();
  await page.locator('#imp').setInputFiles(caminho);
  await expect(page.locator('#msg')).toContainText('Backup restaurado');
  await page.locator('[data-t="s"]').click();
  await expect(page.locator('#app')).toContainText('concurso 100');
});

test('rede: fonte fora do ar não inventa resultado', async ({ page }) => {
  await page.route('**/dados/*.json', r => r.fulfill({ status: 500 }));
  await salvarJogo(page, seq(1, 6));
  await expect(page.locator('#msg')).toContainText('não carregaram');
  await expect(page.locator('#app')).not.toContainText('Premiado');
});

test('rede: resultado sem rateio é ignorado', async ({ page }) => {
  await rotaMega(page, { 100: { ...MEGA[100], premiacoes: [] } });
  await salvarJogo(page, seq(1, 6));
  await expect(page.locator('#msg')).toContainText('não carregaram');
  await expect(page.locator('#app')).not.toContainText('Premiado');
});
