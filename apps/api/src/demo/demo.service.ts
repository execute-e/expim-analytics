import type { Marketplace } from '@expim/contracts';
import { Injectable, OnModuleInit } from '@nestjs/common';
import { CatalogService } from '../catalog/catalog.service';
import { DatabaseService } from '../database/database.service';
import { ReceiptsService } from '../operations/receipts.service';
import { SalesService } from '../operations/sales.service';
import { PRODUCTS, RECEIPTS, SALES } from './demo-data';

@Injectable()
export class DemoService implements OnModuleInit {
  constructor(
    private readonly db: DatabaseService,
    private readonly catalog: CatalogService,
    private readonly receipts: ReceiptsService,
    private readonly sales: SalesService,
  ) {}

  onModuleInit(): void {
    if (!this.db.get('SELECT id FROM products LIMIT 1')) this.seed();
  }

  reset(): void {
    this.db.transaction(() => {
      // Порядок задан внешними ключами.
      for (const table of ['fifo_allocations', 'expenses', 'sales', 'receipts', 'product_listings', 'products']) {
        this.db.run(`DELETE FROM ${table}`);
      }
      this.seed();
    });
  }

  private seed(): void {
    this.db.transaction(() => {
      const ids = new Map<string, number>();
      for (const { sku, name, listings } of PRODUCTS) {
        const id = this.catalog.create(sku, name);
        ids.set(name, id);
        for (const [marketplace, externalId] of Object.entries(listings)) {
          this.catalog.addListing(id, marketplace as Marketplace, externalId);
        }
      }
      for (const { product, ...receipt } of RECEIPTS) {
        this.receipts.create({ ...receipt, productId: ids.get(product)! });
      }
      for (const { product, ...sale } of SALES) {
        this.sales.create({ ...sale, productId: ids.get(product)! });
      }
    });
  }
}
