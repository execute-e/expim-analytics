import 'reflect-metadata';
import type { BreakdownRow, Receipt, Sale, StockRow, Summary } from '@expim/contracts';
import { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import assert from 'node:assert/strict';
import { request as httpRequest } from 'node:http';
import { after, before, beforeEach, test } from 'node:test';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/common/http';

let app: INestApplication;
let base: string;

before(async () => {
  process.env.DB_PATH = ':memory:';
  app = await NestFactory.create(AppModule, { logger: false });
  configureApp(app);
  await app.listen(0, '127.0.0.1');
  base = `${await app.getUrl()}/api`;
});
after(() => app.close());
beforeEach(() => request('POST', '/demo/reset'));

async function request<T>(method: string, path: string, body?: unknown) {
  const response = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: (await response.json()) as T };
}
const get = async <T>(path: string) => (await request<T>('GET', path)).body;

const figures = (m: { revenue: number; cogs: number; expenses: number; profit: number; margin: number | null }) => [
  m.revenue / 100,
  m.cogs / 100,
  m.expenses / 100,
  m.profit / 100,
  m.margin === null ? null : Math.round(m.margin * 1000) / 10,
];

const sale = { date: '2026-12-08', marketplace: 'WB', productId: 1, qty: 1, unitPrice: 150_000, commission: 0, logistics: 0, ads: 0 };

test('отчёты по исходным данным совпадают с контрольными цифрами', async () => {
  const summary = await get<Summary>('/reports/summary');
  assert.deepEqual(figures(summary), [6900, 4000, 1290, 1610, 23.3]);
  assert.deepEqual([summary.salesCount, summary.qty, summary.stockQty, summary.stockValue], [3, 5, 4, 280_000]);

  const rows = await get<BreakdownRow[]>('/reports/breakdown');
  assert.deepEqual(
    rows.map((row) => [row.marketplace, row.productName, ...figures(row)]),
    [
      ['OZON', 'Товар Б', 2400, 1200, 440, 760, 31.7],
      ['OZON', 'Товар А', 3000, 1800, 550, 650, 21.7],
      ['WB', 'Товар А', 1500, 1000, 300, 200, 13.3],
    ],
  );

  const stock = await get<StockRow[]>('/reports/stock');
  assert.deepEqual(
    stock.map((row) => [row.productName, row.qty, row.value]),
    [
      ['Товар А', 1, 100_000],
      ['Товар Б', 3, 180_000],
    ],
  );
});

test('поступление задним числом меняет себестоимость проведённых продаж', async () => {
  const created = await request<Receipt>('POST', '/receipts', {
    date: '2026-11-30', productId: 1, qty: 2, unitCost: 50_000,
  });
  assert.equal(created.status, 201);

  const sales = await get<Sale[]>('/sales?productId=1');
  assert.deepEqual(sales.map((s) => [s.date, s.cogs]), [
    ['2026-12-06', 80_000],
    ['2026-12-05', 100_000],
  ]);

  await request('DELETE', `/receipts/${created.body.id}`);
  assert.equal((await get<Summary>('/reports/summary')).cogs, 400_000);
});

test('продажа сверх остатка отклоняется и ничего не меняет', async () => {
  const snapshot = () => Promise.all([get('/sales'), get('/receipts'), get('/reports/stock'), get('/products')]);
  const initial = await snapshot();

  const oversold = await request('POST', '/sales', { ...sale, qty: 2 });
  assert.equal(oversold.status, 422);
  assert.deepEqual(oversold.body, {
    statusCode: 422,
    message: 'Недостаточно товара «Товар А» для продажи от 08.12.2026: не хватает 1 шт.',
  });

  // Задним числом: последняя единица уходит раньше, и не хватает уже более поздней продаже.
  const backdated = await request<{ message: string }>('POST', '/sales', { ...sale, date: '2026-12-04', qty: 2 });
  assert.equal(backdated.status, 422);
  assert.match(backdated.body.message, /06\.12\.2026/);

  // Поступление, из которого уже продавали, удалить нельзя.
  assert.equal((await request('DELETE', '/receipts/2')).status, 422);

  assert.deepEqual(await snapshot(), initial);
});

test('фильтр по периоду и остатки на дату', async () => {
  const period = await get<Summary>('/reports/summary?from=2026-12-06&to=2026-12-06');
  assert.deepEqual(figures(period), [1500, 1000, 300, 200, 13.3]);
  assert.deepEqual([period.stockQty, period.stockValue], [6, 400_000]); // Б ещё не продавался

  const stock = await get<StockRow[]>('/reports/stock?to=2026-12-02');
  assert.deepEqual(stock.map((row) => [row.productName, row.qty, row.value]), [['Товар А', 1, 80_000]]);

  const empty = await get<Summary>('/reports/summary?to=2026-11-01');
  assert.deepEqual([empty.revenue, empty.margin, empty.stockValue], [0, null, 0]);
});

test('ошибки ввода возвращаются одной русской строкой', async () => {
  const cases: [string, string, unknown?][] = [
    ['POST', '/sales', { ...sale, date: '2026-02-30' }],
    ['POST', '/sales', { ...sale, qty: 1.5, unitPrice: -1 }],
    ['POST', '/sales', { ...sale, productId: 99 }],
    ['POST', '/sales', { ...sale, marketplace: 'AMAZON' }],
    ['POST', '/receipts', { date: '2026-12-08', qty: 1, unitCost: 1 }],
    ['GET', '/sales?from=2026-12-07&to=2026-12-01'],
    ['DELETE', '/sales/abc'],
  ];
  for (const [method, path, body] of cases) {
    const response = await request<{ statusCode: number; message: unknown }>(method, path, body);
    assert.equal(response.status, 400, path);
    assert.equal(typeof response.body.message, 'string');
    assert.match(response.body.message as string, /[а-яё]/i);
  }
});

test('новое название создаёт товар один раз', async () => {
  const body = { date: '2026-12-08', newProductName: 'Товар В', qty: 1, unitCost: 100 };
  const first = await request<Receipt>('POST', '/receipts', body);
  const second = await request<Receipt>('POST', '/receipts', { ...body, newProductName: ' товар в ' });
  assert.equal(second.body.productId, first.body.productId);
});

test('запросы с чужих сайтов отклоняются', async () => {
  const status = (method: string, headers: Record<string, string>) =>
    new Promise<number | undefined>((resolve, reject) => {
      const req = httpRequest(`${base}/${method === 'GET' ? 'products' : 'demo/reset'}`, { method, headers }, (res) => {
        res.resume();
        resolve(res.statusCode);
      });
      req.on('error', reject).end();
    });

  assert.equal(await status('POST', { 'sec-fetch-site': 'cross-site' }), 403);
  assert.equal(await status('POST', { origin: 'https://evil.example' }), 403);
  assert.equal(await status('POST', { origin: 'null' }), 403);
  assert.equal(await status('GET', { host: 'evil.example' }), 403);
  assert.equal(await status('POST', { origin: 'http://localhost:3000' }), 200);
  assert.equal(await status('POST', {}), 200);
});

test('операции с огромными суммами не ломают отчёты', async () => {
  const huge = { date: '2026-12-08', productId: 1, qty: 1_000_000, unitCost: 1_000_000_000 };
  const statuses: number[] = [];
  for (let i = 0; i < 10; i++) statuses.push((await request('POST', '/receipts', huge)).status);
  assert.equal(statuses[0], 201);
  assert.equal(statuses.at(-1), 422);
  for (const path of ['/reports/summary', '/reports/stock', '/receipts']) {
    assert.equal((await request('GET', path)).status, 200);
  }
});
