'use client';

import type { Receipt, Sale } from '@expim/contracts';
import { Fragment, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { refreshData, request, useApi } from '@/lib/api';
import { toQuery, useFilters } from '@/lib/filters';
import { dateRu, marketName, money, percent, pieces } from '@/lib/format';
import type { MetricKey } from '@/lib/metrics';
import { useApp, type Detail } from './AppContext';
import { AllocationTable } from './DetailDrawer';
import { ConfirmDialog } from './forms';
import { Empty, Load } from './ui';

type Tab = 'sales' | 'receipts';
type Doomed = { path: string; text: string };

export function Operations() {
  const { query } = useFilters();
  const { notify, openForm } = useApp();
  const [tab, setTab] = useState<Tab>('sales');
  const [doomed, setDoomed] = useState<Doomed>();
  const sales = useApi<Sale[]>(`/sales${toQuery(query)}`);
  const receipts = useApi<Receipt[]>(`/receipts${toQuery({ from: query.from, to: query.to, productId: query.productId })}`);

  const tabs: [Tab, string, number | undefined][] = [
    ['sales', 'Продажи', sales.data?.length],
    ['receipts', 'Поступления', receipts.data?.length],
  ];

  function arrows(event: KeyboardEvent) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const next: Tab = tab === 'sales' ? 'receipts' : 'sales';
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  }

  const empty = (form: 'sale' | 'receipt', text: string) => (
    <Empty>
      <p>{text}</p>
      <button type="button" className="btn" onClick={() => openForm(form)}>
        {form === 'sale' ? 'Добавить продажу' : 'Добавить поступление'}
      </button>
    </Empty>
  );

  return (
    <>
      <h1>Операции</h1>
      <div role="tablist" aria-label="Тип операций" className="tabs" onKeyDown={arrows}>
        {tabs.map(([key, name, count]) => (
          <button
            key={key}
            id={`tab-${key}`}
            type="button"
            role="tab"
            aria-selected={tab === key}
            aria-controls="tabpanel"
            tabIndex={tab === key ? 0 : -1}
            onClick={() => setTab(key)}
          >
            {name}{count !== undefined && ` (${count})`}
          </button>
        ))}
      </div>
      <div className="panel" role="tabpanel" id="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'sales' ? (
          <Load state={sales}>
            {(list) => (list.length ? <Sales list={list} onDelete={setDoomed} /> : empty('sale', 'Продаж по этим фильтрам нет.'))}
          </Load>
        ) : (
          <>
            {query.marketplace && <p className="muted">Поступления не зависят от площадки, показаны все.</p>}
            <Load state={receipts}>
              {(list) => (list.length ? <Receipts list={list} onDelete={setDoomed} /> : empty('receipt', 'Поступлений по этим фильтрам нет.'))}
            </Load>
          </>
        )}
      </div>
      {doomed && (
        <ConfirmDialog
          title="Удалить операцию?"
          text={`${doomed.text.replace(/\.$/, '')}. Себестоимость и остатки будут пересчитаны.`}
          action="Удалить"
          onClose={() => setDoomed(undefined)}
          onConfirm={async () => {
            await request(doomed.path, { method: 'DELETE' });
            refreshData();
            notify('Операция удалена. Показатели пересчитаны.');
          }}
        />
      )}
    </>
  );
}

/** Клик по пустому месту строки открывает расчёт; кнопки внутри строки работают сами. */
function rowClick(open: (d: Detail) => void, detail: Detail) {
  return (event: MouseEvent) => {
    if (!(event.target as HTMLElement).closest('button')) open(detail);
  };
}

function Sales({ list, onDelete }: { list: Sale[]; onDelete: (d: Doomed) => void }) {
  const { openDetail } = useApp();
  const [expanded, setExpanded] = useState<number[]>([]);
  const toggle = (id: number) => setExpanded((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));

  return (
    <div className="tableWrap">
      <table className="table">
        <thead>
          <tr>
            <th scope="col">Дата</th>
            <th scope="col">Товар</th>
            <th scope="col" className="r">Кол-во × цена</th>
            <th scope="col" className="r">Выручка</th>
            <th scope="col" className="r">Себестоимость</th>
            <th scope="col" className="r">Расходы</th>
            <th scope="col" className="r">Прибыль</th>
            <th scope="col" className="r">Маржа</th>
            <th scope="col"><span className="srOnly">Действия</span></th>
          </tr>
        </thead>
        <tbody>
          {list.map((sale) => {
            const open = expanded.includes(sale.id);
            const detail: Detail = { kind: 'sale', id: sale.id };
            const value = (key: Exclude<MetricKey, 'margin'>) => (
              <button type="button" className="val" onClick={() => openDetail(detail)}>{money(sale[key])}</button>
            );
            return (
              <Fragment key={sale.id}>
                <tr className="click" onClick={rowClick(openDetail, detail)}>
                  <td>{dateRu(sale.date)}</td>
                  <td>
                    {sale.productName}
                    <br />
                    <span className="muted">{marketName[sale.marketplace]}</span>
                  </td>
                  <td className="r">{sale.qty} × {money(sale.unitPrice)}</td>
                  <td className="r">{value('revenue')}</td>
                  <td className="r">{value('cogs')}</td>
                  <td className="r">{value('expenses')}</td>
                  <td className={`r ${sale.profit < 0 ? 'loss' : ''}`}>
                    {sale.profit < 0 && 'убыток '}
                    {value('profit')}
                  </td>
                  <td className="r">{percent(sale.margin)}</td>
                  <td className="r">
                    <button type="button" className="btn quiet" aria-expanded={open} onClick={() => toggle(sale.id)}>
                      {open ? 'Свернуть' : 'Партии'}
                    </button>
                    <button
                      type="button"
                      className="btn quiet"
                      aria-label={`Удалить продажу ${dateRu(sale.date)}, ${sale.productName}`}
                      onClick={() =>
                        onDelete({
                          path: `/sales/${sale.id}`,
                          text: `Продажа ${dateRu(sale.date)}, ${marketName[sale.marketplace]}, ${sale.productName}, ${pieces(sale.qty)}`,
                        })
                      }
                    >
                      Удалить
                    </button>
                  </td>
                </tr>
                {open && (
                  <tr>
                    <td colSpan={9} className="expanded">
                      <div><AllocationTable sale={sale} /></div>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Receipts({ list, onDelete }: { list: Receipt[]; onDelete: (d: Doomed) => void }) {
  const { openDetail } = useApp();
  return (
    <div className="tableWrap">
      <table className="table">
        <thead>
          <tr>
            <th scope="col">Дата</th>
            <th scope="col">Товар</th>
            <th scope="col" className="r">Кол-во</th>
            <th scope="col" className="r">Цена закупки</th>
            <th scope="col" className="r">Сумма</th>
            <th scope="col" className="r">Осталось</th>
            <th scope="col"><span className="srOnly">Действия</span></th>
          </tr>
        </thead>
        <tbody>
          {list.map((receipt) => {
            const detail: Detail = { kind: 'receipt', id: receipt.id };
            return (
              <tr key={receipt.id} className="click" onClick={rowClick(openDetail, detail)}>
                <td>{dateRu(receipt.date)}</td>
                <td>{receipt.productName}</td>
                <td className="r">{receipt.qty}</td>
                <td className="r">{money(receipt.unitCost)}</td>
                <td className="r">
                  <button type="button" className="val" onClick={() => openDetail(detail)}>{money(receipt.totalCost)}</button>
                </td>
                <td className="r">{receipt.remainingQty}</td>
                <td className="r">
                  <button
                    type="button"
                    className="btn quiet"
                    aria-label={`Удалить поступление ${dateRu(receipt.date)}, ${receipt.productName}`}
                    onClick={() =>
                      onDelete({
                        path: `/receipts/${receipt.id}`,
                        text: `Поступление ${dateRu(receipt.date)}, ${receipt.productName}, ${pieces(receipt.qty)}`,
                      })
                    }
                  >
                    Удалить
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
