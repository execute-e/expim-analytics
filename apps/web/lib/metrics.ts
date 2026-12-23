import type { BreakdownRow, Metrics } from '@expim/contracts';

export type MetricKey = 'revenue' | 'cogs' | 'commission' | 'logistics' | 'ads' | 'expenses' | 'profit' | 'margin';

export const metricName: Record<MetricKey, string> = {
  revenue: 'Выручка',
  cogs: 'Себестоимость',
  commission: 'Комиссия',
  logistics: 'Логистика',
  ads: 'Реклама',
  expenses: 'Расходы',
  profit: 'Прибыль',
  margin: 'Маржинальность',
};

const summed = ['qty', 'revenue', 'cogs', 'commission', 'logistics', 'ads', 'expenses', 'profit'] as const;

export interface Group extends Metrics {
  key: string;
  productId: number;
  productName: string;
  marketplace: BreakdownRow['marketplace'];
}

/**
 * Складывает строки breakdown (все суммы в копейках, целые).
 * Маржа группы — отношение сложенных прибыли и выручки: готового значения для группы в API нет.
 */
export function groupRows(rows: BreakdownRow[], by: 'productId' | 'marketplace'): Group[] {
  const groups = new Map<string, Group>();
  for (const row of rows) {
    const key = String(row[by]);
    const group = groups.get(key);
    if (!group) {
      groups.set(key, { ...row, key });
      continue;
    }
    for (const field of summed) group[field] += row[field];
    group.margin = group.revenue === 0 ? null : group.profit / group.revenue;
  }
  return [...groups.values()].sort((a, b) => b.profit - a.profit);
}
