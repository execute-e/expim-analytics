'use client';

import type { Marketplace } from '@expim/contracts';
import { createContext, useContext } from 'react';
import type { MetricKey } from '@/lib/metrics';

export interface Scope {
  productId?: number;
  marketplace?: Marketplace;
  date?: string;
}

export type Detail =
  | { kind: 'metric'; metric: MetricKey; scope?: Scope; label?: string }
  | { kind: 'sale'; id: number }
  | { kind: 'receipt'; id: number }
  | { kind: 'stock'; productId?: number };

export interface AppActions {
  openDetail: (detail: Detail) => void;
  openForm: (form: 'sale' | 'receipt') => void;
  notify: (message: string) => void;
}

export const AppContext = createContext<AppActions | null>(null);

export function useApp(): AppActions {
  const value = useContext(AppContext);
  if (!value) throw new Error('AppContext отсутствует');
  return value;
}
