-- Прибыльность в разрезе «товар x площадка» за период, самые прибыльные сверху.
-- sale_metrics (database/schema.sql): одна строка на продажу с себестоимостью FIFO и расходами.
SELECT
  p.id               AS productId,
  p.name             AS productName,
  m.marketplace      AS marketplace,
  SUM(m.qty)         AS qty,
  SUM(m.revenue)     AS revenue,
  SUM(m.cogs)        AS cogs,
  SUM(m.commission)  AS commission,
  SUM(m.logistics)   AS logistics,
  SUM(m.ads)         AS ads,
  SUM(m.expenses)    AS expenses,
  SUM(m.profit)      AS profit,
  CAST(SUM(m.profit) AS REAL) / NULLIF(SUM(m.revenue), 0) AS margin
FROM sale_metrics m
JOIN products p ON p.id = m.product_id
WHERE ($from IS NULL OR m.date >= $from)
  AND ($to IS NULL OR m.date <= $to)
  AND ($marketplace IS NULL OR m.marketplace = $marketplace)
  AND ($productId IS NULL OR m.product_id = $productId)
GROUP BY p.id, m.marketplace
ORDER BY profit DESC, p.id, m.marketplace;
