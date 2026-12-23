/**
 * Общий контракт API. Только типы: использовать через `import type`.
 * Деньги: целые копейки. Даты: 'YYYY-MM-DD'. Маржинальность: доля (0.2333) или null при нулевой выручке.
 */
export type Marketplace = 'OZON' | 'WB';

export interface Product {
  id: number;
  sku: string;
  name: string;
  /** Идентификаторы товара на площадках */
  listings: { marketplace: Marketplace; externalId: string }[];
}

/** Фильтры GET /sales, /receipts, /reports/*. Границы периода включительно. */
export interface PeriodQuery {
  from?: string;
  to?: string;
  marketplace?: Marketplace;
  productId?: number;
}

export interface Receipt {
  id: number;
  date: string;
  productId: number;
  productName: string;
  qty: number;
  unitCost: number;
  totalCost: number;
  /** Сколько из партии осталось с учётом всех продаж */
  remainingQty: number;
}

/** Списание части партии на продажу (результат FIFO) */
export interface Allocation {
  receiptId: number;
  receiptDate: string;
  qty: number;
  unitCost: number;
  cost: number;
}

/** Метрики. profit = revenue - cogs - expenses; expenses = commission + logistics + ads; margin = profit / revenue */
export interface Metrics {
  qty: number;
  revenue: number;
  cogs: number;
  commission: number;
  logistics: number;
  ads: number;
  expenses: number;
  profit: number;
  margin: number | null;
}

export interface Sale extends Metrics {
  id: number;
  date: string;
  marketplace: Marketplace;
  productId: number;
  productName: string;
  unitPrice: number;
  allocations: Allocation[];
}

/** GET /reports/summary */
export interface Summary extends Metrics {
  salesCount: number;
  /** Остатки на конец периода (`to`), фильтр marketplace на них не влияет */
  stockQty: number;
  stockValue: number;
}

/** GET /reports/breakdown: товар x площадка, сортировка по прибыли по убыванию */
export interface BreakdownRow extends Metrics {
  productId: number;
  productName: string;
  marketplace: Marketplace;
}

/** GET /reports/daily: только дни, в которые были продажи, по возрастанию даты */
export interface DailyRow extends Metrics {
  date: string;
}

/** GET /reports/stock?to&productId: остатки на конец дня `to` */
export interface StockRow {
  productId: number;
  productName: string;
  qty: number;
  value: number;
  lots: { receiptId: number; receiptDate: string; receivedQty: number; remainingQty: number; unitCost: number; value: number }[];
}

/** POST /receipts. Указать либо productId, либо newProductName. */
export interface CreateReceipt {
  date: string;
  productId?: number;
  newProductName?: string;
  qty: number;
  unitCost: number;
}

/** POST /sales */
export interface CreateSale {
  date: string;
  marketplace: Marketplace;
  productId: number;
  qty: number;
  unitPrice: number;
  commission: number;
  logistics: number;
  ads: number;
}

/** Тело ошибок 4xx: message всегда одна русская строка, готовая для показа пользователю */
export interface ApiError {
  statusCode: number;
  message: string;
}
