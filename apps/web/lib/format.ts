const rub0 = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const rub2 = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = new Intl.NumberFormat('ru-RU', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });
const int = new Intl.NumberFormat('ru-RU');

/** Копейки -> «1 610 ₽». Минус типографский. */
export function money(kopecks: number): string {
  const abs = Math.abs(kopecks);
  const body = (abs % 100 === 0 ? rub0 : rub2).format(abs / 100);
  return `${kopecks < 0 ? '−' : ''}${body}\u00a0₽`;
}

export const percent = (share: number | null): string => (share === null ? '—' : pct.format(share).replace('-', '−'));
export const pieces = (qty: number): string => `${int.format(qty)}\u00a0шт.`;
export const dateRu = (iso: string): string => iso.split('-').reverse().join('.');
export const dateShort = (iso: string): string => iso.slice(5).split('-').reverse().join('.');
export const marketName = { OZON: 'Ozon', WB: 'Wildberries' } as const;

/** «1 000,5» -> 100050. Разбор по строке, без чисел с плавающей точкой. null, если не сумма. */
export function parseKopecks(input: string): number | null {
  const match = /^(\d+)(?:[.,](\d{0,2}))?$/.exec(input.replace(/[\s₽]/g, ''));
  if (!match) return null;
  const value = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return Number.isSafeInteger(value) ? value : null;
}

export function todayIso(): string {
  const d = new Date();
  return isoOf(d);
}

export function isoOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
