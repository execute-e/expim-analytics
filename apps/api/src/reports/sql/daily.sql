-- Динамика по дням: только дни с продажами, по возрастанию даты.
SELECT
  date,
  SUM(qty)        AS qty,
  SUM(revenue)    AS revenue,
  SUM(cogs)       AS cogs,
  SUM(commission) AS commission,
  SUM(logistics)  AS logistics,
  SUM(ads)        AS ads,
  SUM(expenses)   AS expenses,
  SUM(profit)     AS profit,
  CAST(SUM(profit) AS REAL) / NULLIF(SUM(revenue), 0) AS margin
FROM sale_metrics
WHERE ($from IS NULL OR date >= $from)
  AND ($to IS NULL OR date <= $to)
  AND ($marketplace IS NULL OR marketplace = $marketplace)
  AND ($productId IS NULL OR product_id = $productId)
GROUP BY date
ORDER BY date;
