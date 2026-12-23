'use client';

import type { CreateReceipt, CreateSale, Marketplace, Product } from '@expim/contracts';
import { useState, type FormEvent, type ReactNode } from 'react';
import { refreshData, request, useApi } from '@/lib/api';
import { useFilters } from '@/lib/filters';
import { dateRu, marketName, parseKopecks, pieces, todayIso } from '@/lib/format';
import { useApp } from './AppContext';
import { Dialog, ErrorBox } from './ui';

const NEW_PRODUCT = 'new';

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

class Invalid extends Error {}

function amount(form: FormData, name: string, label: string, optional = false): number {
  const text = String(form.get(name) ?? '').trim();
  if (!text && optional) return 0;
  const value = parseKopecks(text);
  if (value === null) throw new Invalid(`${label}: введите сумму в рублях, например 1500 или 99,90.`);
  return value;
}

function quantity(form: FormData): number {
  const value = Number(String(form.get('qty') ?? '').trim());
  if (!Number.isInteger(value) || value <= 0) throw new Invalid('Количество: введите целое число больше нуля.');
  return value;
}

export function OperationForm({ kind, onClose }: { kind: 'sale' | 'receipt'; onClose: () => void }) {
  const products = useApi<Product[]>('/products');
  const { query } = useFilters();
  const { notify } = useApp();
  const [productValue, setProductValue] = useState(query.productId ? String(query.productId) : '');
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    setError(undefined);
    try {
      const date = String(form.get('date'));
      const qty = quantity(form);
      const newName = String(form.get('newProductName') ?? '').trim();
      const productName =
        productValue === NEW_PRODUCT ? newName : (products.data?.find((p) => String(p.id) === productValue)?.name ?? '');
      if (!productName) throw new Invalid('Укажите товар.');

      let body: CreateReceipt | CreateSale;
      let marketplace: Marketplace | undefined;
      if (kind === 'receipt') {
        body = {
          date,
          qty,
          unitCost: amount(form, 'unitCost', 'Цена закупки'),
          ...(productValue === NEW_PRODUCT ? { newProductName: newName } : { productId: Number(productValue) }),
        };
      } else {
        marketplace = form.get('marketplace') as Marketplace;
        body = {
          date,
          marketplace,
          qty,
          productId: Number(productValue),
          unitPrice: amount(form, 'unitPrice', 'Цена продажи'),
          commission: amount(form, 'commission', 'Комиссия', true),
          logistics: amount(form, 'logistics', 'Логистика', true),
          ads: amount(form, 'ads', 'Реклама', true),
        };
      }
      setSaving(true);
      await request(kind === 'sale' ? '/sales' : '/receipts', { method: 'POST', body });
      const hidden =
        (query.from && date < query.from) ||
        (query.to && date > query.to) ||
        (marketplace && query.marketplace && marketplace !== query.marketplace) ||
        (query.productId && String(query.productId) !== productValue);
      refreshData();
      notify(
        `${kind === 'sale' ? 'Продажа добавлена' : 'Поступление добавлено'}: ${productName}, ${pieces(qty)}, ${dateRu(date)}.` +
          (hidden ? ' Запись не попадает под выбранные фильтры.' : ' Показатели пересчитаны.'),
      );
      onClose();
    } catch (caught) {
      setError((caught as Error).message);
      setSaving(false);
    }
  }

  return (
    <Dialog title={kind === 'sale' ? 'Добавить продажу' : 'Добавить поступление'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {products.error && <ErrorBox message={products.error} onRetry={products.retry} />}
        <div className="formGrid">
          <Field label="Дата">
            <input type="date" name="date" defaultValue={todayIso()} required />
          </Field>
          {kind === 'sale' && (
            <Field label="Площадка">
              <select name="marketplace" defaultValue={query.marketplace ?? 'OZON'}>
                <option value="OZON">{marketName.OZON}</option>
                <option value="WB">{marketName.WB}</option>
              </select>
            </Field>
          )}
          <Field label="Товар">
            <select value={productValue} onChange={(e) => setProductValue(e.target.value)}>
              <option value="">Выберите товар</option>
              {products.data?.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
              {kind === 'receipt' && <option value={NEW_PRODUCT}>Новый товар…</option>}
            </select>
          </Field>
          {productValue === NEW_PRODUCT && (
            <Field label="Название нового товара">
              <input name="newProductName" autoComplete="off" />
            </Field>
          )}
          <Field label="Количество, шт.">
            <input name="qty" inputMode="numeric" autoComplete="off" />
          </Field>
          {kind === 'receipt' ? (
            <Field label="Цена закупки за 1 шт., ₽">
              <input name="unitCost" inputMode="decimal" autoComplete="off" />
            </Field>
          ) : (
            <>
              <Field label="Цена продажи за 1 шт., ₽">
                <input name="unitPrice" inputMode="decimal" autoComplete="off" />
              </Field>
              <Field label="Комиссия, ₽" hint="За всю продажу">
                <input name="commission" inputMode="decimal" autoComplete="off" placeholder="0" />
              </Field>
              <Field label="Логистика, ₽" hint="За всю продажу">
                <input name="logistics" inputMode="decimal" autoComplete="off" placeholder="0" />
              </Field>
              <Field label="Реклама, ₽" hint="За всю продажу">
                <input name="ads" inputMode="decimal" autoComplete="off" placeholder="0" />
              </Field>
            </>
          )}
        </div>
        {error && <ErrorBox message={error} />}
        <div className="actions">
          <button type="button" className="btn" onClick={onClose}>Отмена</button>
          <button type="submit" className="btn primary" disabled={saving}>
            {saving ? 'Сохраняем…' : kind === 'sale' ? 'Добавить продажу' : 'Добавить поступление'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function ConfirmDialog({
  title,
  text,
  action,
  onConfirm,
  onClose,
}: {
  title: string;
  text: string;
  action: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  return (
    <Dialog title={title} onClose={onClose}>
      <p>{text}</p>
      {error && <ErrorBox message={error} />}
      <div className="actions">
        <button type="button" className="btn" onClick={onClose} autoFocus>Отмена</button>
        <button
          type="button"
          className="btn danger"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            setError(undefined);
            onConfirm().then(onClose, (caught: Error) => {
              setError(caught.message);
              setBusy(false);
            });
          }}
        >
          {action}
        </button>
      </div>
    </Dialog>
  );
}
