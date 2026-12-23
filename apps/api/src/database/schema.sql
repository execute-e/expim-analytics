-- Деньги: INTEGER в копейках. Даты: TEXT 'YYYY-MM-DD'.

CREATE TABLE IF NOT EXISTS products (
  id   INTEGER PRIMARY KEY,
  sku  TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE CHECK (length(trim(name)) > 0)
);

CREATE TABLE IF NOT EXISTS marketplaces (
  code TEXT PRIMARY KEY CHECK (code IN ('OZON', 'WB')),
  name TEXT NOT NULL
);
INSERT OR IGNORE INTO marketplaces (code, name) VALUES ('OZON', 'Ozon'), ('WB', 'Wildberries');

-- Идентификаторы одного товара на разных площадках
CREATE TABLE IF NOT EXISTS product_listings (
  id          INTEGER PRIMARY KEY,
  product_id  INTEGER NOT NULL REFERENCES products (id),
  marketplace TEXT NOT NULL REFERENCES marketplaces (code),
  external_id TEXT NOT NULL,
  UNIQUE (marketplace, external_id)
);
CREATE INDEX IF NOT EXISTS idx_listings_product ON product_listings (product_id);

CREATE TABLE IF NOT EXISTS receipts (
  id         INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products (id),
  date       TEXT NOT NULL CHECK (date(date) IS date),
  qty        INTEGER NOT NULL CHECK (qty > 0),
  unit_cost  INTEGER NOT NULL CHECK (unit_cost >= 0)
);
CREATE INDEX IF NOT EXISTS idx_receipts_product_date ON receipts (product_id, date);
CREATE INDEX IF NOT EXISTS idx_receipts_date ON receipts (date);

CREATE TABLE IF NOT EXISTS sales (
  id          INTEGER PRIMARY KEY,
  marketplace TEXT NOT NULL REFERENCES marketplaces (code),
  -- Идентификатор операции на площадке: ключ идемпотентной загрузки. NULL для ручного ввода.
  external_id TEXT,
  product_id  INTEGER NOT NULL REFERENCES products (id),
  date        TEXT NOT NULL CHECK (date(date) IS date),
  qty         INTEGER NOT NULL CHECK (qty > 0),
  unit_price  INTEGER NOT NULL CHECK (unit_price >= 0),
  UNIQUE (marketplace, external_id)
);
CREATE INDEX IF NOT EXISTS idx_sales_product_date ON sales (product_id, date);
CREATE INDEX IF NOT EXISTS idx_sales_date ON sales (date);

CREATE TABLE IF NOT EXISTS expenses (
  id      INTEGER PRIMARY KEY,
  sale_id INTEGER NOT NULL REFERENCES sales (id) ON DELETE CASCADE,
  type    TEXT NOT NULL CHECK (type IN ('commission', 'logistics', 'ads')),
  amount  INTEGER NOT NULL CHECK (amount >= 0),
  UNIQUE (sale_id, type)
);

-- Результат FIFO: из какой партии и по какой цене списан товар
CREATE TABLE IF NOT EXISTS fifo_allocations (
  id         INTEGER PRIMARY KEY,
  sale_id    INTEGER NOT NULL REFERENCES sales (id) ON DELETE CASCADE,
  receipt_id INTEGER NOT NULL REFERENCES receipts (id),
  qty        INTEGER NOT NULL CHECK (qty > 0),
  unit_cost  INTEGER NOT NULL CHECK (unit_cost >= 0)
);
CREATE INDEX IF NOT EXISTS idx_allocations_sale ON fifo_allocations (sale_id);
CREATE INDEX IF NOT EXISTS idx_allocations_receipt ON fifo_allocations (receipt_id);

-- Одна строка на продажу со всеми метриками. Основа всех отчётов.
-- Списания и расходы сначала сворачиваются по sale_id и только потом соединяются
-- с продажей, иначе строки перемножились бы (N списаний x 3 расхода).
DROP VIEW IF EXISTS sale_metrics;
CREATE VIEW sale_metrics AS
WITH
  cost AS (
    SELECT sale_id, SUM(qty * unit_cost) AS cogs
    FROM fifo_allocations
    GROUP BY sale_id
  ),
  spend AS (
    SELECT sale_id,
      SUM(CASE WHEN type = 'commission' THEN amount ELSE 0 END) AS commission,
      SUM(CASE WHEN type = 'logistics'  THEN amount ELSE 0 END) AS logistics,
      SUM(CASE WHEN type = 'ads'        THEN amount ELSE 0 END) AS ads,
      SUM(amount) AS expenses
    FROM expenses
    GROUP BY sale_id
  )
SELECT
  s.id, s.date, s.marketplace, s.product_id, s.qty, s.unit_price,
  s.qty * s.unit_price        AS revenue,
  COALESCE(cost.cogs, 0)      AS cogs,
  COALESCE(spend.commission, 0) AS commission,
  COALESCE(spend.logistics, 0)  AS logistics,
  COALESCE(spend.ads, 0)        AS ads,
  COALESCE(spend.expenses, 0)   AS expenses,
  s.qty * s.unit_price - COALESCE(cost.cogs, 0) - COALESCE(spend.expenses, 0) AS profit
FROM sales s
LEFT JOIN cost  ON cost.sale_id = s.id
LEFT JOIN spend ON spend.sale_id = s.id;
