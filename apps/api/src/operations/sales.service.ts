import type { Allocation, CreateSale, PeriodQuery, Sale } from '@expim/contracts';
import { Injectable, NotFoundException } from '@nestjs/common';
import { CatalogService } from '../catalog/catalog.service';
import { periodParams } from '../common/dto';
import { DatabaseService, SqlParams } from '../database/database.service';
import { FifoService } from '../fifo/fifo.service';

type SaleRow = Omit<Sale, 'allocations'>;

const FILTER = `
  ($from IS NULL OR m.date >= $from)
  AND ($to IS NULL OR m.date <= $to)
  AND ($marketplace IS NULL OR m.marketplace = $marketplace)
  AND ($productId IS NULL OR m.product_id = $productId)
  AND ($id IS NULL OR m.id = $id)`;

@Injectable()
export class SalesService {
  constructor(
    private readonly db: DatabaseService,
    private readonly catalog: CatalogService,
    private readonly fifo: FifoService,
  ) {}

  list(query: PeriodQuery): Sale[] {
    return this.find({ ...periodParams(query), id: null });
  }

  create(input: CreateSale): Sale {
    const { date, marketplace, productId, qty, unitPrice } = input;
    return this.db.transaction(() => {
      this.catalog.assertExists(productId);
      const saleId = this.fifo.change(productId, () => {
        const id = this.db.run(
          `INSERT INTO sales (marketplace, product_id, date, qty, unit_price)
           VALUES ($marketplace, $productId, $date, $qty, $unitPrice)`,
          { marketplace, productId, date, qty, unitPrice },
        );
        for (const type of ['commission', 'logistics', 'ads'] as const) {
          this.db.run('INSERT INTO expenses (sale_id, type, amount) VALUES ($id, $type, $amount)', {
            id,
            type,
            amount: input[type],
          });
        }
        return id;
      });
      return this.find({ ...periodParams({}), id: saleId })[0]!;
    });
  }

  remove(id: number): void {
    const sale = this.db.get<{ productId: number }>('SELECT product_id AS productId FROM sales WHERE id = $id', {
      id,
    });
    if (!sale) throw new NotFoundException('Продажа не найдена');
    this.fifo.change(sale.productId, () => this.db.run('DELETE FROM sales WHERE id = $id', { id }));
  }

  private find(params: SqlParams): Sale[] {
    const sales = this.db.all<SaleRow>(
      `SELECT m.id, m.date, m.marketplace, m.product_id AS productId, p.name AS productName,
              m.unit_price AS unitPrice, m.qty, m.revenue, m.cogs, m.commission, m.logistics, m.ads,
              m.expenses, m.profit, CAST(m.profit AS REAL) / NULLIF(m.revenue, 0) AS margin
       FROM sale_metrics m
       JOIN products p ON p.id = m.product_id
       WHERE ${FILTER}
       ORDER BY m.date DESC, m.id DESC`,
      params,
    );
    const allocations = this.db.all<Allocation & { saleId: number }>(
      `SELECT a.sale_id AS saleId, a.receipt_id AS receiptId, r.date AS receiptDate,
              a.qty, a.unit_cost AS unitCost, a.qty * a.unit_cost AS cost
       FROM fifo_allocations a
       JOIN sales m ON m.id = a.sale_id
       JOIN receipts r ON r.id = a.receipt_id
       WHERE ${FILTER}
       ORDER BY r.date, r.id`,
      params,
    );
    const bySale = new Map<number, Allocation[]>(sales.map((sale) => [sale.id, []]));
    for (const { saleId, ...allocation } of allocations) bySale.get(saleId)?.push(allocation);
    return sales.map((sale) => ({ ...sale, allocations: bySale.get(sale.id)! }));
  }
}
