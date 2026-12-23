import type { BreakdownRow, DailyRow, PeriodQuery, StockRow, Summary } from '@expim/contracts';
import { Injectable } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { periodParams } from '../common/dto';
import { DatabaseService } from '../database/database.service';

const sql = (name: string) => readFileSync(join(__dirname, 'sql', `${name}.sql`), 'utf8');

const QUERIES = {
  summary: sql('summary'),
  breakdown: sql('breakdown'),
  daily: sql('daily'),
  stock: sql('stock'),
};

type StockLot = StockRow['lots'][number] & { productId: number; productName: string };

@Injectable()
export class ReportsService {
  constructor(private readonly db: DatabaseService) {}

  summary(query: PeriodQuery): Summary {
    const totals = this.db.get<Omit<Summary, 'stockQty' | 'stockValue'>>(QUERIES.summary, periodParams(query))!;
    const stock = this.stock(query);
    return {
      ...totals,
      stockQty: stock.reduce((sum, row) => sum + row.qty, 0),
      stockValue: stock.reduce((sum, row) => sum + row.value, 0),
    };
  }

  breakdown(query: PeriodQuery): BreakdownRow[] {
    return this.db.all<BreakdownRow>(QUERIES.breakdown, periodParams(query));
  }

  daily(query: PeriodQuery): DailyRow[] {
    return this.db.all<DailyRow>(QUERIES.daily, periodParams(query));
  }

  /** Товар с нулевым остатком остаётся в отчёте с пустым списком партий. */
  stock(query: PeriodQuery): StockRow[] {
    const rows = new Map<number, StockRow>();
    for (const { productId, productName, ...lot } of this.db.all<StockLot>(QUERIES.stock, periodParams(query))) {
      let row = rows.get(productId);
      if (!row) {
        row = { productId, productName, qty: 0, value: 0, lots: [] };
        rows.set(productId, row);
      }
      row.qty += lot.remainingQty;
      row.value += lot.value;
      if (lot.remainingQty > 0) row.lots.push(lot);
    }
    return [...rows.values()];
  }
}
