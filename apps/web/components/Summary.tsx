'use client';

import type { BreakdownRow, DailyRow, Summary as SummaryData } from '@expim/contracts';
import { useApi } from '@/lib/api';
import { toQuery, useFilters } from '@/lib/filters';
import { dateRu, dateShort, marketName, money, percent, pieces } from '@/lib/format';
import { groupRows, metricName, type Group, type MetricKey } from '@/lib/metrics';
import { useApp, type Scope } from './AppContext';
import { Empty, Load } from './ui';
import s from './summary.module.css';

const expenseKeys = ['commission', 'logistics', 'ads'] as const;

export function Summary() {
  const { query } = useFilters();
  const search = toQuery(query);
  const summary = useApi<SummaryData>(`/reports/summary${search}`);
  const breakdown = useApi<BreakdownRow[]>(`/reports/breakdown${search}`);
  const daily = useApi<DailyRow[]>(`/reports/daily${search}`);

  return (
    <>
      <h1 className="srOnly">Сводка</h1>
      <Load state={summary}>{(data) => <Headline data={data} />}</Load>
      {summary.data && summary.data.salesCount > 0 && (
        <>
          <Load state={breakdown}>
            {(rows) => (
              <>
                <div className={s.pair}>
                  <ProfitList title="Прибыль по товарам" groups={groupRows(rows, 'productId')} by="productId" />
                  <ProfitList title="Прибыль по площадкам" groups={groupRows(rows, 'marketplace')} by="marketplace" />
                </div>
                <Expenses total={summary.data!} rows={rows} />
              </>
            )}
          </Load>
          <Load state={daily}>{(days) => <Daily days={days} />}</Load>
        </>
      )}
    </>
  );
}

function Headline({ data }: { data: SummaryData }) {
  const { openDetail, openForm } = useApp();
  const open = (metric: MetricKey) => openDetail({ kind: 'metric', metric });
  const loss = data.profit < 0;

  const stock = (
    <aside className={s.stock} aria-label="Деньги в остатках">
      <h2>Деньги в остатках</h2>
      <button type="button" className={`val num ${s.stockValue}`} onClick={() => openDetail({ kind: 'stock' })}>
        {money(data.stockValue)}
      </button>
      <p className="muted">{pieces(data.stockQty)} на складе на конец периода</p>
    </aside>
  );

  if (data.salesCount === 0) {
    return (
      <div className={s.head}>
        <div className="empty">
          <p>За выбранный период и фильтры продаж нет.</p>
          <p>Расширьте период, сбросьте фильтры или добавьте продажу.</p>
          <button type="button" className="btn" onClick={() => openForm('sale')}>Добавить продажу</button>
        </div>
        {stock}
      </div>
    );
  }

  // Мостик: каждая строка начинается там, где закончилась предыдущая.
  let running = data.revenue;
  const steps = (['cogs', ...expenseKeys] as const).map((key) => {
    const end = running;
    running -= data[key];
    return { key, from: running, to: end };
  });
  const min = Math.min(0, data.profit);
  const span = Math.max(data.revenue, 0) - min || 1;
  const bar = (from: number, to: number, color: string) => (
    <span className={s.track} aria-hidden="true">
      {min < 0 && <span className={s.zero} style={{ left: `${(-min / span) * 100}%` }} />}
      <span
        className={s.fill}
        style={{ left: `${((from - min) / span) * 100}%`, width: `${((to - from) / span) * 100}%`, background: color }}
      />
    </span>
  );
  const share = (value: number) => percent(data.revenue === 0 ? null : value / data.revenue);
  const row = (key: MetricKey, sign: string, value: number, from: number, to: number, color: string, extra = '') => (
    <li key={key} className={extra}>
      <button type="button" onClick={() => open(key)}>
        <span className={s.sign} aria-hidden="true">{sign}</span>
        <span className={s.stepName}>{key === 'profit' && loss ? 'Убыток' : metricName[key]}</span>
        {bar(from, to, color)}
        <span className={`num ${s.stepValue}`}>{money(value)}</span>
        <span className={`num ${s.stepShare}`}>{share(value)}</span>
      </button>
    </li>
  );

  return (
    <>
      <div className={s.head}>
        <div>
          <h2>{loss ? 'Убыток за период' : 'Заработано за период'}</h2>
          <div className={s.hero}>
            <button type="button" className={`val num ${s.profit} ${loss ? 'loss' : ''}`} onClick={() => open('profit')}>
              {money(data.profit)}
            </button>
            <p>
              маржа{' '}
              <button type="button" className="val num" onClick={() => open('margin')}>{percent(data.margin)}</button>
              <br />
              <span className="muted">продаж: {data.salesCount}, товара: {pieces(data.qty)}</span>
            </p>
          </div>
        </div>
        {stock}
      </div>
      <section className="panel" aria-labelledby="bridge">
        <div className={s.title}>
          <h2 id="bridge">Как выручка превращается в прибыль</h2>
          <p>
            Все расходы площадок{' '}
            <button type="button" className="val num" onClick={() => open('expenses')}>{money(data.expenses)}</button>
          </p>
        </div>
        <ul className={s.bridge}>
          {row('revenue', '', data.revenue, 0, data.revenue, 'var(--ink)')}
          {steps.map((step) =>
            row(step.key, '−', data[step.key], step.from, step.to, `var(--${step.key})`),
          )}
          {row('profit', '=', data.profit, Math.min(0, data.profit), Math.max(0, data.profit), loss ? 'var(--loss)' : 'var(--profit)', s.total)}
        </ul>
        <p className={s.hint}>Проценты — доля от выручки. Нажмите на строку, чтобы увидеть операции.</p>
      </section>
    </>
  );
}

function ProfitList({ title, groups, by }: { title: string; groups: Group[]; by: 'productId' | 'marketplace' }) {
  const { openDetail } = useApp();
  const max = Math.max(...groups.map((g) => Math.abs(g.profit)), 1);
  return (
    <section className="panel">
      <h2>{title}</h2>
      <ul className={s.profits}>
        {groups.map((g) => {
          const name = by === 'productId' ? g.productName : marketName[g.marketplace];
          const scope: Scope = by === 'productId' ? { productId: g.productId } : { marketplace: g.marketplace };
          return (
            <li key={g.key}>
              <button type="button" onClick={() => openDetail({ kind: 'metric', metric: 'profit', scope, label: name })}>
                <span>{name}</span>
                <strong className={`num ${g.profit < 0 ? 'loss' : ''}`}>
                  {g.profit < 0 && 'убыток '}
                  {money(g.profit)}
                </strong>
                <span className={s.meter} aria-hidden="true">
                  <span
                    style={{
                      width: `${(Math.abs(g.profit) / max) * 100}%`,
                      background: g.profit < 0 ? 'repeating-linear-gradient(135deg, var(--loss) 0 4px, #e9b3ac 4px 7px)' : 'var(--profit)',
                    }}
                  />
                </span>
                <small className="num">маржа {percent(g.margin)}, выручка {money(g.revenue)}</small>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Expenses({ total, rows }: { total: SummaryData; rows: BreakdownRow[] }) {
  const { openDetail } = useApp();
  const share = (value: number, revenue: number) => percent(revenue === 0 ? null : value / revenue);
  const sorted = [...rows].sort((a, b) => b.expenses - a.expenses);
  const columns = [...expenseKeys, 'expenses'] as const;
  const highest = Object.fromEntries(columns.map((key) => [key, Math.max(...rows.map((r) => r[key]))]));
  const biggest = [...expenseKeys].sort((a, b) => total[b] - total[a])[0]!;

  return (
    <section className="panel" aria-labelledby="expenses">
      <div className={s.title}>
        <h2 id="expenses">Где самые высокие расходы</h2>
        {total.expenses > 0 && (
          <p>Крупнейшая статья: {metricName[biggest].toLowerCase()}, {money(total[biggest])}</p>
        )}
      </div>
      {total.expenses > 0 && (
        <div className={s.stack} aria-hidden="true">
          {expenseKeys.map((key) => (
            <span key={key} style={{ flexGrow: total[key], background: `var(--${key})` }} title={`${metricName[key]}: ${money(total[key])}`} />
          ))}
        </div>
      )}
      <ul className={s.legend}>
        {expenseKeys.map((key) => (
          <li key={key}>
            <i style={{ background: `var(--${key})` }} aria-hidden="true" />
            {metricName[key]}{' '}
            <button type="button" className="val num" onClick={() => openDetail({ kind: 'metric', metric: key })}>{money(total[key])}</button>
            <span className="muted num">{share(total[key], total.revenue)} выручки</span>
          </li>
        ))}
      </ul>
      <div className="tableWrap">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Товар и площадка</th>
              {columns.map((key) => (
                <th scope="col" className="r" key={key}>{key === 'expenses' ? 'Всего' : metricName[key]}</th>
              ))}
              <th scope="col" className="r">Доля от выручки</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((row) => {
              const scope = { productId: row.productId, marketplace: row.marketplace };
              const label = `${row.productName}, ${marketName[row.marketplace]}`;
              return (
                <tr key={`${row.productId}-${row.marketplace}`}>
                  <th scope="row">{label}</th>
                  {columns.map((key) => {
                    const top = rows.length > 1 && row[key] > 0 && row[key] === highest[key];
                    return (
                      <td className={`r ${top ? s.top : ''}`} key={key}>
                        <button type="button" className="val" onClick={() => openDetail({ kind: 'metric', metric: key, scope, label })}>
                          {money(row[key])}
                        </button>
                        {top && <span className="srOnly"> — наибольшее в столбце</span>}
                      </td>
                    );
                  })}
                  <td className="r">{share(row.expenses, row.revenue)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {rows.length > 1 && <p className={s.hint}>Жирным на выделенном фоне — наибольшая сумма в столбце.</p>}
    </section>
  );
}

function Daily({ days }: { days: DailyRow[] }) {
  const { openDetail } = useApp();
  const up = Math.max(0, ...days.map((d) => d.profit));
  const down = Math.max(0, ...days.map((d) => -d.profit));
  const unit = 120 / (up + down || 1);
  return (
    <section className={`panel ${s.daily}`} aria-labelledby="daily">
      <div className={s.title}>
        <h2 id="daily">Прибыль по дням</h2>
        <p className="muted">только дни с продажами</p>
      </div>
      <ol className={s.days}>
        {days.map((d) => (
          <li key={d.date}>
            <button
              type="button"
              onClick={() => openDetail({ kind: 'metric', metric: 'profit', scope: { date: d.date }, label: dateRu(d.date) })}
              aria-label={`${dateRu(d.date)}: ${d.profit < 0 ? 'убыток' : 'прибыль'} ${money(d.profit)}, выручка ${money(d.revenue)}`}
              title={`${dateRu(d.date)}\nВыручка ${money(d.revenue)}\nРасходы ${money(d.expenses)}\nМаржа ${percent(d.margin)}`}
            >
              <span className={`num ${d.profit < 0 ? 'loss' : ''}`}>{money(d.profit)}</span>
              <span className={s.up} style={{ height: up * unit }}>
                {d.profit > 0 && <i style={{ height: d.profit * unit }} />}
              </span>
              <span className={s.down} style={{ height: down * unit }}>
                {d.profit < 0 && <i style={{ height: -d.profit * unit }} />}
              </span>
              <span className="muted num">{dateShort(d.date)}</span>
            </button>
          </li>
        ))}
      </ol>
      {days.length === 0 && <Empty>Нет дней с продажами.</Empty>}
    </section>
  );
}
