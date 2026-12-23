-- Итоги за период (все фильтры необязательны). Маржа = прибыль / выручка, NULL без выручки.
SELECT
  COUNT(*)                     AS salesCount,
  COALESCE(SUM(qty), 0)        AS qty,
  COALESCE(SUM(revenue), 0)    AS revenue,
  COALESCE(SUM(cogs), 0)       AS cogs,
  COALESCE(SUM(commission), 0) AS commission,
  COALESCE(SUM(logistics), 0)  AS logistics,
  COALESCE(SUM(ads), 0)        AS ads,
  COALESCE(SUM(expenses), 0)   AS expenses,
  COALESCE(SUM(profit), 0)     AS profit,
  CAST(SUM(profit) AS REAL) / NULLIF(SUM(revenue), 0) AS margin
FROM sale_metrics
WHERE ($from IS NULL OR date >= $from)
  AND ($to IS NULL OR date <= $to)
  AND ($marketplace IS NULL OR marketplace = $marketplace)
  AND ($productId IS NULL OR product_id = $productId);
