import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { allocateFifo, Demand, InsufficientStockError, Lot } from './fifo';

@Injectable()
export class FifoService {
  constructor(private readonly db: DatabaseService) {}

  /**
   * Изменяет поступления или продажи товара и пересчитывает его FIFO в одной транзакции.
   * При нехватке товара откатывается всё, включая само изменение.
   */
  change<T>(productId: number, mutation: () => T): T {
    return this.db.transaction(() => {
      // Списания удаляются до изменения: они ссылаются на поступления.
      this.db.run(
        'DELETE FROM fifo_allocations WHERE sale_id IN (SELECT id FROM sales WHERE product_id = $productId)',
        { productId },
      );
      const result = mutation();
      this.assertTotalsAreExact();
      this.recalculate(productId);
      return result;
    });
  }

  /**
   * Пределы в DTO ограничивают одну операцию, а отчёты складывают все.
   * Итог больше MAX_SAFE_INTEGER node:sqlite прочитать не может, и отчёты перестали бы открываться.
   */
  private assertTotalsAreExact(): void {
    const row = this.db.get<{ total: number }>(
      `SELECT (SELECT TOTAL(CAST(qty AS REAL) * unit_cost) FROM receipts)
            + (SELECT TOTAL(CAST(qty AS REAL) * unit_price) FROM sales)
            + (SELECT TOTAL(amount) FROM expenses) AS total`,
      {},
    );
    if ((row?.total ?? 0) >= Number.MAX_SAFE_INTEGER) {
      throw new UnprocessableEntityException('Общая сумма операций слишком велика. Проверьте количество и цену');
    }
  }

  private recalculate(productId: number): void {
    const lots = this.db.all<Lot>(
      'SELECT id, date, qty, unit_cost AS unitCost FROM receipts WHERE product_id = $productId',
      { productId },
    );
    const sales = this.db.all<Demand>('SELECT id, date, qty FROM sales WHERE product_id = $productId', {
      productId,
    });

    try {
      for (const allocation of allocateFifo(lots, sales)) {
        this.db.run(
          `INSERT INTO fifo_allocations (sale_id, receipt_id, qty, unit_cost)
           VALUES ($saleId, $receiptId, $qty, $unitCost)`,
          { ...allocation },
        );
      }
    } catch (error) {
      if (!(error instanceof InsufficientStockError)) throw error;
      const product = this.db.get<{ name: string }>('SELECT name FROM products WHERE id = $productId', {
        productId,
      });
      const date = error.saleDate.split('-').reverse().join('.');
      throw new UnprocessableEntityException(
        `Недостаточно товара «${product?.name}» для продажи от ${date}: не хватает ${error.missingQty} шт.`,
      );
    }
  }
}
