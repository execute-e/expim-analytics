'use client';

import type { StockRow, Summary } from '@expim/contracts';
import { useApi } from '@/lib/api';
import { toQuery, useFilters } from '@/lib/filters';
import { dateRu, money, pieces } from '@/lib/format';
import { useApp } from './AppContext';
import { LotTable } from './DetailDrawer';
import { Empty, Load } from './ui';

export function Stock() {
  const { query } = useFilters();
  const { openDetail, openForm } = useApp();
  const search = toQuery({ to: query.to, productId: query.productId });
  const stock = useApi<StockRow[]>(`/reports/stock${search}`);
  const summary = useApi<Summary>(`/reports/summary${search}`);

  return (
    <>
      <h1>Остатки {query.to ? `на конец ${dateRu(query.to)}` : 'по всем операциям'}</h1>
      {!stock.error && (
        <Load state={summary}>
          {(m) => (
            <p className="total">
              В товаре{' '}
              <button type="button" className="val num" onClick={() => openDetail({ kind: 'stock' })}>{money(m.stockValue)}</button>
              , всего {pieces(m.stockQty)}
            </p>
          )}
        </Load>
      )}
      <Load state={stock}>
        {(rows) =>
          rows.length === 0 ? (
            <Empty>
              <p>На эту дату товара на складе нет.</p>
              <button type="button" className="btn" onClick={() => openForm('receipt')}>Добавить поступление</button>
            </Empty>
          ) : (
            <div className="cards">
              {rows.map((row) => (
                <section key={row.productId} className="panel tableWrap">
                  <h2>{row.productName}</h2>
                  <p>
                    {pieces(row.qty)} на{' '}
                    <button type="button" className="val num" onClick={() => openDetail({ kind: 'stock', productId: row.productId })}>
                      {money(row.value)}
                    </button>
                  </p>
                  {row.qty > 0 ? <LotTable row={row} /> : <p className="muted">Всё продано.</p>}
                </section>
              ))}
            </div>
          )
        }
      </Load>
    </>
  );
}
