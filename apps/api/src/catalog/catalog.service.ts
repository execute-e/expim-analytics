import type { Marketplace, Product } from '@expim/contracts';
import { BadRequestException, Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class CatalogService {
  constructor(private readonly db: DatabaseService) {}

  list(): Product[] {
    const listings = this.db.all<{ productId: number; marketplace: Marketplace; externalId: string }>(
      `SELECT product_id AS productId, marketplace, external_id AS externalId
       FROM product_listings ORDER BY marketplace, id`,
    );
    return this.db
      .all<{ id: number; sku: string; name: string }>('SELECT id, sku, name FROM products ORDER BY name, id')
      .map((product) => ({
        ...product,
        listings: listings
          .filter((listing) => listing.productId === product.id)
          .map(({ marketplace, externalId }) => ({ marketplace, externalId })),
      }));
  }

  assertExists(productId: number): void {
    if (!this.db.get('SELECT id FROM products WHERE id = $productId', { productId })) {
      throw new BadRequestException('Товар не найден');
    }
  }

  /** Возвращает id товара с таким названием (без учёта регистра) или создаёт новый. */
  findOrCreate(name: string): number {
    // Сравнение в JS: lower() в SQLite не работает с кириллицей.
    const normalized = name.toLocaleLowerCase('ru');
    const products = this.db.all<{ id: number; name: string }>('SELECT id, name FROM products');
    const existing = products.find((product) => product.name.toLocaleLowerCase('ru') === normalized);
    if (existing) return existing.id;

    const nextId = 1 + Math.max(0, ...products.map((product) => product.id));
    return this.create(`SKU-${String(nextId).padStart(4, '0')}`, name);
  }

  create(sku: string, name: string): number {
    return this.db.run('INSERT INTO products (sku, name) VALUES ($sku, $name)', { sku, name });
  }

  addListing(productId: number, marketplace: Marketplace, externalId: string): void {
    this.db.run(
      `INSERT INTO product_listings (product_id, marketplace, external_id)
       VALUES ($productId, $marketplace, $externalId)`,
      { productId, marketplace, externalId },
    );
  }
}
