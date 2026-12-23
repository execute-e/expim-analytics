import type { CreateReceipt, PeriodQuery, Receipt } from '@expim/contracts';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CatalogService } from '../catalog/catalog.service';
import { periodParams } from '../common/dto';
import { DatabaseService } from '../database/database.service';
import { FifoService } from '../fifo/fifo.service';

const SELECT_RECEIPTS = `
  SELECT r.id, r.date, r.product_id AS productId, p.name AS productName, r.qty,
         r.unit_cost AS unitCost, r.qty * r.unit_cost AS totalCost,
         r.qty - COALESCE((SELECT SUM(a.qty) FROM fifo_allocations a WHERE a.receipt_id = r.id), 0)
           AS remainingQty
  FROM receipts r
  JOIN products p ON p.id = r.product_id`;

@Injectable()
export class ReceiptsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly catalog: CatalogService,
    private readonly fifo: FifoService,
  ) {}

  /** Фильтр по площадке к поступлениям не применяется. */
  list(query: PeriodQuery): Receipt[] {
    return this.db.all<Receipt>(
      `${SELECT_RECEIPTS}
       WHERE ($from IS NULL OR r.date >= $from)
         AND ($to IS NULL OR r.date <= $to)
         AND ($productId IS NULL OR r.product_id = $productId)
       ORDER BY r.date DESC, r.id DESC`,
      periodParams(query),
    );
  }

  create({ date, productId, newProductName, qty, unitCost }: CreateReceipt): Receipt {
    if (productId != null && newProductName != null) {
      throw new BadRequestException('Укажите что-то одно: существующий товар или название нового');
    }
    return this.db.transaction(() => {
      let id: number;
      if (newProductName != null) {
        id = this.catalog.findOrCreate(newProductName);
      } else {
        id = productId!;
        this.catalog.assertExists(id);
      }
      const receiptId = this.fifo.change(id, () =>
        this.db.run(
          `INSERT INTO receipts (product_id, date, qty, unit_cost)
           VALUES ($productId, $date, $qty, $unitCost)`,
          { productId: id, date, qty, unitCost },
        ),
      );
      return this.db.get<Receipt>(`${SELECT_RECEIPTS} WHERE r.id = $id`, { id: receiptId })!;
    });
  }

  remove(id: number): void {
    const receipt = this.db.get<{ productId: number }>(
      'SELECT product_id AS productId FROM receipts WHERE id = $id',
      { id },
    );
    if (!receipt) throw new NotFoundException('Поступление не найдено');
    this.fifo.change(receipt.productId, () => this.db.run('DELETE FROM receipts WHERE id = $id', { id }));
  }
}
