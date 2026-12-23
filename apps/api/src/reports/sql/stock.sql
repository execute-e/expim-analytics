-- Партии и их остатки на конец дня $to: поступившее к этой дате минус списания
-- по продажам не позже неё. Площадка не учитывается: склад общий.
WITH used AS (
  SELECT a.receipt_id, SUM(a.qty) AS qty
  FROM fifo_allocations a
  JOIN sales s ON s.id = a.sale_id
  WHERE $to IS NULL OR s.date <= $to
  GROUP BY a.receipt_id
)
SELECT
  p.id        AS productId,
  p.name      AS productName,
  r.id        AS receiptId,
  r.date      AS receiptDate,
  r.qty       AS receivedQty,
  r.qty - COALESCE(used.qty, 0) AS remainingQty,
  r.unit_cost AS unitCost,
  (r.qty - COALESCE(used.qty, 0)) * r.unit_cost AS value
FROM receipts r
JOIN products p ON p.id = r.product_id
LEFT JOIN used ON used.receipt_id = r.id
WHERE ($to IS NULL OR r.date <= $to)
  AND ($productId IS NULL OR r.product_id = $productId)
ORDER BY p.name, p.id, r.date, r.id;
