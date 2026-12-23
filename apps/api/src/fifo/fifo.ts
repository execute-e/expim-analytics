export interface Lot {
  id: number;
  date: string;
  qty: number;
  unitCost: number;
}

export interface Demand {
  id: number;
  date: string;
  qty: number;
}

export interface FifoAllocation {
  saleId: number;
  receiptId: number;
  qty: number;
  unitCost: number;
}

export class InsufficientStockError extends Error {
  constructor(
    readonly saleId: number,
    readonly saleDate: string,
    readonly missingQty: number,
  ) {
    super(`Insufficient stock for sale ${saleId} on ${saleDate}: missing ${missingQty}`);
    this.name = 'InsufficientStockError';
  }
}

const chronological = (a: { date: string; id: number }, b: { date: string; id: number }) =>
  a.date.localeCompare(b.date) || a.id - b.id;

/**
 * FIFO по одному товару. Партии и продажи упорядочиваются по (дата, id);
 * партия доступна продаже, только если поступила не позже даты продажи.
 */
export function allocateFifo(lots: readonly Lot[], sales: readonly Demand[]): FifoAllocation[] {
  const queue = [...lots].sort(chronological).map((lot) => ({ ...lot, left: lot.qty }));
  const allocations: FifoAllocation[] = [];

  for (const sale of [...sales].sort(chronological)) {
    let need = sale.qty;
    for (const lot of queue) {
      if (need === 0 || lot.date > sale.date) break;
      const qty = Math.min(need, lot.left);
      if (qty === 0) continue;
      lot.left -= qty;
      need -= qty;
      allocations.push({ saleId: sale.id, receiptId: lot.id, qty, unitCost: lot.unitCost });
    }
    if (need > 0) throw new InsufficientStockError(sale.id, sale.date, need);
  }
  return allocations;
}
