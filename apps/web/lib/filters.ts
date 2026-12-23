'use client';

import type { Marketplace, PeriodQuery } from '@expim/contracts';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { isoOf } from './format';

export type PeriodKey = 'all' | 'month' | 'prev' | '7d' | 'custom';

export const periodName: Record<PeriodKey, string> = {
  all: 'Всё время',
  month: 'Этот месяц',
  prev: 'Прошлый месяц',
  '7d': '7 дней',
  custom: 'Свои даты',
};

function range(period: PeriodKey, from?: string, to?: string): { from?: string; to?: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  if (period === 'month') return { from: isoOf(new Date(y, m, 1)), to: isoOf(new Date(y, m + 1, 0)) };
  if (period === 'prev') return { from: isoOf(new Date(y, m - 1, 1)), to: isoOf(new Date(y, m, 0)) };
  if (period === '7d') return { from: isoOf(new Date(y, m, now.getDate() - 6)), to: isoOf(now) };
  if (period === 'custom') return { from, to };
  return {};
}

export function toQuery(query: PeriodQuery): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value !== undefined && value !== '') params.set(key, String(value));
  const text = params.toString();
  return text ? `?${text}` : '';
}

export function useFilters() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const raw = params.get('period') as PeriodKey | null;
  const period: PeriodKey = raw && raw in periodName ? raw : 'all';
  const isDate = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
  const market = params.get('marketplace');
  const productId = Number(params.get('productId'));

  const query: PeriodQuery = {
    ...range(period, isDate(params.get('from')), isDate(params.get('to'))),
    marketplace: market === 'OZON' || market === 'WB' ? (market as Marketplace) : undefined,
    productId: Number.isInteger(productId) && productId > 0 ? productId : undefined,
  };

  const set = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const text = next.toString();
    router.replace(text ? `${pathname}?${text}` : pathname, { scroll: false });
  };

  const search = params.toString();
  return { period, query, set, search: search ? `?${search}` : '' };
}
