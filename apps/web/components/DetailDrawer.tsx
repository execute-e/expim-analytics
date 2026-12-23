'use client';

import type { PeriodQuery, Product, Receipt, Sale, StockRow, Summary } from '@expim/contracts';
import { useState, type ReactNode } from 'react';
import { useApi } from '@/lib/api';
import { toQuery, useFilters } from '@/lib/filters';
import { dateRu, marketName, money, percent, pieces } from '@/lib/format';
import { metricName, type MetricKey } from '@/lib/metrics';
import type { Detail } from './AppContext';
import { Dialog, Empty, Load } from './ui';
import s from './detail.module.css';

export function DetailDrawer({ initial, onClose }: { initial: Detail; onClose: () => void }) {
  const [stack, setStack] = useState<Detail[]>([initial]);
  const detail = stack[stack.length - 1]!;
  const push = (next: Detail) => setStack((items) => [...items, next]);

  const title =
    detail.kind === 'metric'
      ? `${metricName[detail.metric]}${detail.label ? `: ${detail.label}` : ''}`
      : detail.kind === 'sale'
        ? 'Расчёт продажи'
        : detail.kind === 'receipt'
          ? 'Поступление'
          : 'Деньги в остатках';

  return (
    <Dialog side title={title} onClose={onClose}>
      {stack.length > 1 && (
        <button type="button" className="btn quiet" onClick={() => setStack((items) => items.slice(0, -1))}>
          Назад
        </button>
      )}
      {detail.kind === 'metric' && <MetricDetail detail={detail} push={push} />}
      {detail.kind === 'sale' && <SaleDetail id={detail.id} />}
      {detail.kind === 'receipt' && <ReceiptDetail id={detail.id} push={push} />}
      {detail.kind === 'stock' && <StockDetail productId={detail.productId} />}
    </Dialog>
  );
}

function Formula({ text, numbers, result }: { text: string; numbers?: string; result: string }) {
  return (
    <div className={s.formula}>
      <p className={s.rule}>{text}</p>
      {numbers && <p className="num">{numbers}</p>}
      <p className={`${s.result} num`}>= {result}</p>
    </div>
  );
}

function formulaFor(metric: MetricKey, m: Summary): ReactNode {
  switch (metric) {
    case 'revenue':
      return <Formula text="Сумма «количество × цена» по всем продажам" result={money(m.revenue)} />;
    case 'cogs':
      return <Formula text="Сумма партий, списанных по FIFO (сначала самые ранние поступления)" result={money(m.cogs)} />;
    case 'expenses':
      return (
        <Formula
          text="Комиссия + логистика + реклама"
          numbers={`${money(m.commission)} + ${money(m.logistics)} + ${money(m.ads)}`}
          result={money(m.expenses)}
        />
      );
    case 'profit':
      return (
        <Formula
          text="Выручка − себестоимость − комиссия − логистика − реклама"
          numbers={`${money(m.revenue)} − ${money(m.cogs)} − ${money(m.commission)} − ${money(m.logistics)} − ${money(m.ads)}`}
          result={money(m.profit)}
        />
      );
    case 'margin':
      return (
        <Formula
          text="Прибыль ÷ выручка"
          numbers={`${money(m.profit)} ÷ ${money(m.revenue)}`}
          result={percent(m.margin)}
        />
      );
    default:
      return <Formula text={`Сумма расходов «${metricName[metric].toLowerCase()}» по всем продажам`} result={money(m[metric])} />;
  }
}

/** Вклад одной продажи в показатель. */
function contribution(metric: MetricKey, sale: Sale): { value: string; how: string } {
  switch (metric) {
    case 'revenue':
      return { value: money(sale.revenue), how: `${pieces(sale.qty)} × ${money(sale.unitPrice)}` };
    case 'cogs':
      return {
        value: money(sale.cogs),
        how: sale.allocations.map((a) => `${a.qty} × ${money(a.unitCost)} (партия ${dateRu(a.receiptDate)})`).join(' + '),
      };
    case 'expenses':
      return {
        value: money(sale.expenses),
        how: `комиссия ${money(sale.commission)}, логистика ${money(sale.logistics)}, реклама ${money(sale.ads)}`,
      };
    case 'profit':
      return { value: money(sale.profit), how: `${money(sale.revenue)} − ${money(sale.cogs)} − ${money(sale.expenses)}` };
    case 'margin':
      return { value: percent(sale.margin), how: `${money(sale.profit)} ÷ ${money(sale.revenue)}` };
    default:
      return { value: money(sale[metric]), how: `${pieces(sale.qty)} по ${money(sale.unitPrice)}` };
  }
}

function MetricDetail({ detail, push }: { detail: Extract<Detail, { kind: 'metric' }>; push: (d: Detail) => void }) {
  const { query } = useFilters();
  const { scope = {}, metric } = detail;
  const scoped: PeriodQuery = {
    ...query,
    ...(scope.productId && { productId: scope.productId }),
    ...(scope.marketplace && { marketplace: scope.marketplace }),
    ...(scope.date && { from: scope.date, to: scope.date }),
  };
  const summary = useApi<Summary>(`/reports/summary${toQuery(scoped)}`);
  const sales = useApi<Sale[]>(`/sales${toQuery(scoped)}`);
  const products = useApi<Product[]>('/products');

  const context = [
    scoped.from || scoped.to
      ? `${scoped.from ? `с ${dateRu(scoped.from)}` : ''} ${scoped.to ? `по ${dateRu(scoped.to)}` : ''}`.trim()
      : 'за всё время',
    scoped.marketplace ? marketName[scoped.marketplace] : 'все площадки',
    scoped.productId ? (products.data?.find((p) => p.id === scoped.productId)?.name ?? 'выбранный товар') : 'все товары',
  ].join(', ');

  return (
    <>
      <p className="muted">{context}</p>
      <Load state={summary}>{(m) => formulaFor(metric, m)}</Load>
      <h3>Из каких продаж</h3>
      <Load state={sales}>
        {(list) =>
          list.length === 0 ? (
            <Empty>Продаж за этот период нет.</Empty>
          ) : (
            <ul className={s.ops}>
              {list.map((sale) => {
                const part = contribution(metric, sale);
                return (
                  <li key={sale.id}>
                    <button type="button" onClick={() => push({ kind: 'sale', id: sale.id })}>
                      <span>
                        {dateRu(sale.date)}, {marketName[sale.marketplace]}, {sale.productName}
                      </span>
                      <strong className="num">{part.value}</strong>
                      <small className="num">{part.how}</small>
                    </button>
                  </li>
                );
              })}
            </ul>
          )
        }
      </Load>
    </>
  );
}

function SaleDetail({ id }: { id: number }) {
  const sales = useApi<Sale[]>('/sales');
  return (
    <Load state={sales}>
      {(list) => {
        const sale = list.find((item) => item.id === id);
        if (!sale) return <Empty>Эта продажа удалена.</Empty>;
        return <SaleBreakdown sale={sale} />;
      }}
    </Load>
  );
}

export function AllocationTable({ sale }: { sale: Sale }) {
  return (
    <table className="table compact">
      <caption className="srOnly">Списание партий по FIFO</caption>
      <thead>
        <tr>
          <th scope="col">Партия от</th>
          <th scope="col" className="r">Кол-во × цена</th>
          <th scope="col" className="r">Сумма</th>
        </tr>
      </thead>
      <tbody>
        {sale.allocations.map((a) => (
          <tr key={a.receiptId}>
            <td>{dateRu(a.receiptDate)}</td>
            <td className="r">{a.qty} × {money(a.unitCost)}</td>
            <td className="r">{money(a.cost)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row" colSpan={2}>Себестоимость</th>
          <td className="r">{money(sale.cogs)}</td>
        </tr>
      </tfoot>
    </table>
  );
}

function SaleBreakdown({ sale }: { sale: Sale }) {
  const lines: [string, string][] = [
    [`Выручка: ${pieces(sale.qty)} × ${money(sale.unitPrice)}`, money(sale.revenue)],
    ['Себестоимость', money(-sale.cogs)],
    ['Комиссия', money(-sale.commission)],
    ['Логистика', money(-sale.logistics)],
    ['Реклама', money(-sale.ads)],
  ];
  return (
    <>
      <p className="muted">{dateRu(sale.date)}, {marketName[sale.marketplace]}, {sale.productName}</p>
      <h3>Какие партии списаны</h3>
      <AllocationTable sale={sale} />
      <h3>Как получилась прибыль</h3>
      <dl className={s.lines}>
        {lines.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className="num">{value}</dd>
          </div>
        ))}
        <div className={s.total}>
          <dt>{sale.profit < 0 ? 'Убыток' : 'Прибыль'}</dt>
          <dd className={`num ${sale.profit < 0 ? 'loss' : ''}`}>{money(sale.profit)}</dd>
        </div>
        <div>
          <dt>Маржинальность</dt>
          <dd className="num">{percent(sale.margin)}</dd>
        </div>
      </dl>
    </>
  );
}

function ReceiptDetail({ id, push }: { id: number; push: (d: Detail) => void }) {
  const receipts = useApi<Receipt[]>('/receipts');
  const sales = useApi<Sale[]>('/sales');
  return (
    <Load state={receipts}>
      {(list) => {
        const receipt = list.find((item) => item.id === id);
        if (!receipt) return <Empty>Это поступление удалено.</Empty>;
        return (
          <>
            <p className="muted">{dateRu(receipt.date)}, {receipt.productName}</p>
            <Formula
              text="Количество × цена закупки"
              numbers={`${pieces(receipt.qty)} × ${money(receipt.unitCost)}`}
              result={money(receipt.totalCost)}
            />
            <p>Остаток партии с учётом всех продаж: <strong>{pieces(receipt.remainingQty)}</strong></p>
            <h3>Куда списана</h3>
            <Load state={sales}>
              {(all) => {
                const used = all.flatMap((sale) =>
                  sale.allocations.filter((a) => a.receiptId === id).map((a) => ({ sale, a })),
                );
                return used.length === 0 ? (
                  <Empty>Из этой партии пока ничего не продано.</Empty>
                ) : (
                  <ul className={s.ops}>
                    {used.map(({ sale, a }) => (
                      <li key={sale.id}>
                        <button type="button" onClick={() => push({ kind: 'sale', id: sale.id })}>
                          <span>{dateRu(sale.date)}, {marketName[sale.marketplace]}</span>
                          <strong className="num">{money(a.cost)}</strong>
                          <small className="num">{pieces(a.qty)} × {money(a.unitCost)}</small>
                        </button>
                      </li>
                    ))}
                  </ul>
                );
              }}
            </Load>
          </>
        );
      }}
    </Load>
  );
}

function StockDetail({ productId }: { productId?: number }) {
  const { query } = useFilters();
  const id = productId ?? query.productId;
  const stock = useApi<StockRow[]>(`/reports/stock${toQuery({ to: query.to, productId: id })}`);
  const summary = useApi<Summary>(`/reports/summary${toQuery({ to: query.to, productId: id })}`);
  return (
    <>
      <p className="muted">
        {query.to ? `На конец ${dateRu(query.to)}` : 'На сегодняшний день по всем операциям'}. От площадки не зависит.
      </p>
      <Load state={summary}>
        {(m) => <Formula text="Сумма «остаток партии × цена закупки»" result={money(m.stockValue)} />}
      </Load>
      <Load state={stock}>
        {(rows) => {
          const filled = rows.filter((row) => row.qty > 0);
          return filled.length === 0 ? (
            <Empty>На эту дату товара на складе нет.</Empty>
          ) : (
            <>
              {filled.map((row) => (
                <section key={row.productId}>
                  <h3>{row.productName}: {pieces(row.qty)} на {money(row.value)}</h3>
                  <LotTable row={row} />
                </section>
              ))}
            </>
          );
        }}
      </Load>
    </>
  );
}

export function LotTable({ row }: { row: StockRow }) {
  return (
    <table className="table compact">
      <thead>
        <tr>
          <th scope="col">Партия от</th>
          <th scope="col" className="r">Пришло</th>
          <th scope="col" className="r">Остаток × цена</th>
          <th scope="col" className="r">Сумма</th>
        </tr>
      </thead>
      <tbody>
        {row.lots.filter((lot) => lot.remainingQty > 0).map((lot) => (
          <tr key={lot.receiptId}>
            <td>{dateRu(lot.receiptDate)}</td>
            <td className="r">{lot.receivedQty}</td>
            <td className="r">{lot.remainingQty} × {money(lot.unitCost)}</td>
            <td className="r">{money(lot.value)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
