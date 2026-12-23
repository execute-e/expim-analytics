import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allocateFifo, InsufficientStockError } from '../src/fifo/fifo';

const lots = [
  { id: 2, date: '2026-12-03', qty: 3, unitCost: 100_000 },
  { id: 1, date: '2026-12-01', qty: 1, unitCost: 80_000 },
];

const cost = (allocations: ReturnType<typeof allocateFifo>, saleId: number) =>
  allocations.filter((a) => a.saleId === saleId).reduce((sum, a) => sum + a.qty * a.unitCost, 0);

test('FIFO: сначала списывается самая ранняя партия', () => {
  const result = allocateFifo(lots, [
    { id: 2, date: '2026-12-06', qty: 1 },
    { id: 1, date: '2026-12-05', qty: 2 },
  ]);
  assert.equal(cost(result, 1), 180_000); // 1 x 800 + 1 x 1000
  assert.equal(cost(result, 2), 100_000);
});

test('FIFO: партия, поступившая после даты продажи, недоступна', () => {
  assert.throws(
    () => allocateFifo(lots, [{ id: 7, date: '2026-12-02', qty: 2 }]),
    (error) => error instanceof InsufficientStockError && error.saleId === 7 && error.missingQty === 1,
  );
});
