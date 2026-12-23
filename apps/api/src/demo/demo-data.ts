import type { CreateSale } from '@expim/contracts';

const rub = (value: number) => value * 100;

export const PRODUCTS = [
  { sku: 'SKU-0001', name: 'Товар А', listings: { OZON: 'OZ-148201553', WB: 'WB-90412877' } },
  { sku: 'SKU-0002', name: 'Товар Б', listings: { OZON: 'OZ-148201967' } },
] as const;

export const RECEIPTS = [
  { product: 'Товар А', date: '2026-12-01', qty: 1, unitCost: rub(800) },
  { product: 'Товар А', date: '2026-12-03', qty: 3, unitCost: rub(1000) },
  { product: 'Товар Б', date: '2026-12-04', qty: 5, unitCost: rub(600) },
];

const sale = (
  product: string,
  date: string,
  marketplace: CreateSale['marketplace'],
  qty: number,
  [unitPrice, commission, logistics, ads]: number[],
) => ({
  product,
  date,
  marketplace,
  qty,
  unitPrice: rub(unitPrice!),
  commission: rub(commission!),
  logistics: rub(logistics!),
  ads: rub(ads!),
});

export const SALES = [
  sale('Товар А', '2026-12-05', 'OZON', 2, [1500, 300, 100, 150]),
  sale('Товар А', '2026-12-06', 'WB', 1, [1500, 150, 50, 100]),
  sale('Товар Б', '2026-12-07', 'OZON', 2, [1200, 240, 120, 80]),
];
