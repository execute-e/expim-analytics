'use client';

import type { Product } from '@expim/contracts';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { refreshData, request, useApi } from '@/lib/api';
import { periodName, useFilters, type PeriodKey } from '@/lib/filters';
import { dateRu } from '@/lib/format';
import { AppContext, type AppActions, type Detail } from './AppContext';
import { DetailDrawer } from './DetailDrawer';
import { ConfirmDialog, OperationForm } from './forms';
import s from './shell.module.css';

const pages = [
  { href: '/', label: 'Сводка' },
  { href: '/operations', label: 'Операции' },
  { href: '/stock', label: 'Остатки' },
];

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { search } = useFilters();
  const [detail, setDetail] = useState<Detail>();
  const [form, setForm] = useState<'sale' | 'receipt'>();
  const [confirmReset, setConfirmReset] = useState(false);
  const [toast, setToast] = useState<string>();

  const notify = useCallback((message: string) => setToast(message), []);
  const actions = useMemo<AppActions>(() => ({ openDetail: setDetail, openForm: setForm, notify }), [notify]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(undefined), 7000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <AppContext.Provider value={actions}>
      <header className={s.top}>
        <div className={s.inner}>
          <span className={s.brand}>EXPIM</span>
          <nav aria-label="Разделы" className={s.nav}>
            {pages.map((page) => (
              <Link key={page.href} href={page.href + search} aria-current={pathname === page.href ? 'page' : undefined}>
                {page.label}
              </Link>
            ))}
          </nav>
          <div className={s.add}>
            <button type="button" className="btn" onClick={() => setForm('receipt')}>Добавить поступление</button>
            <button type="button" className="btn primary" onClick={() => setForm('sale')}>Добавить продажу</button>
          </div>
        </div>
      </header>
      <main className={s.main}>
        <Filters />
        {children}
        <footer className={s.foot}>
          <button type="button" className="btn quiet" onClick={() => setConfirmReset(true)}>
            Вернуть исходные данные
          </button>
        </footer>
      </main>
      {detail && <DetailDrawer initial={detail} onClose={() => setDetail(undefined)} />}
      {form && <OperationForm kind={form} onClose={() => setForm(undefined)} />}
      {confirmReset && (
        <ConfirmDialog
          title="Вернуть исходные данные?"
          text="Все добавленные и удалённые операции будут отменены, останется только тестовый набор."
          action="Вернуть"
          onClose={() => setConfirmReset(false)}
          onConfirm={async () => {
            await request('/demo/reset', { method: 'POST' });
            refreshData();
            notify('Исходные данные восстановлены.');
          }}
        />
      )}
      <div role="status" aria-live="polite" className={s.toastArea}>
        {toast && (
          <div className={s.toast}>
            <span>{toast}</span>
            <button type="button" onClick={() => setToast(undefined)}>Скрыть</button>
          </div>
        )}
      </div>
    </AppContext.Provider>
  );
}

function Filters() {
  const { period, query, set } = useFilters();
  const products = useApi<Product[]>('/products');
  const wrongOrder = query.from && query.to && query.from > query.to;
  const active = period !== 'all' || query.marketplace || query.productId;

  return (
    <section aria-label="Фильтры" className={s.filters}>
      <div className={s.row}>
        <label>
          <span>Период</span>
          <select
            value={period}
            onChange={(e) => {
              const next = e.target.value as PeriodKey;
              set({
                period: next === 'all' ? undefined : next,
                from: next === 'custom' ? query.from : undefined,
                to: next === 'custom' ? query.to : undefined,
              });
            }}
          >
            {Object.entries(periodName).map(([key, name]) => (
              <option key={key} value={key}>{name}</option>
            ))}
          </select>
        </label>
        {period === 'custom' && (
          <>
            <label>
              <span>С</span>
              <input type="date" value={query.from ?? ''} onChange={(e) => set({ from: e.target.value })} />
            </label>
            <label>
              <span>По</span>
              <input type="date" value={query.to ?? ''} onChange={(e) => set({ to: e.target.value })} />
            </label>
          </>
        )}
        <label>
          <span>Площадка</span>
          <select value={query.marketplace ?? ''} onChange={(e) => set({ marketplace: e.target.value })}>
            <option value="">Все площадки</option>
            <option value="OZON">Ozon</option>
            <option value="WB">Wildberries</option>
          </select>
        </label>
        <label>
          <span>Товар</span>
          <select value={query.productId ?? ''} onChange={(e) => set({ productId: e.target.value })}>
            <option value="">Все товары</option>
            {products.data?.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </label>
        {active && (
          <button
            type="button"
            className="btn quiet"
            onClick={() => set({ period: undefined, from: undefined, to: undefined, marketplace: undefined, productId: undefined })}
          >
            Сбросить фильтры
          </button>
        )}
      </div>
      <p className={s.note} role={wrongOrder ? 'alert' : undefined}>
        {wrongOrder
          ? 'Начало периода позже конца — поменяйте даты местами.'
          : `${periodText(query.from, query.to)}. Остатки показаны на конец периода и от площадки не зависят.`}
      </p>
    </section>
  );
}

function periodText(from?: string, to?: string): string {
  if (from && to) return `С ${dateRu(from)} по ${dateRu(to)}`;
  if (from) return `С ${dateRu(from)}`;
  if (to) return `По ${dateRu(to)}`;
  return 'Все операции';
}
