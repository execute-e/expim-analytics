import type { Marketplace, PeriodQuery } from '@expim/contracts';
import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min, ValidateBy, ValidationArguments } from 'class-validator';

export const MARKETPLACES: Marketplace[] = ['OZON', 'WB'];

/** Пределы одной операции. Общий итог всех операций проверяет FifoService. */
export const MAX_QTY = 1_000_000;
export const MAX_MONEY = 1_000_000_000;

function isCalendarDate(value: unknown): boolean {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

export const IsDay = (field: string) =>
  ValidateBy({
    name: 'isDay',
    validator: {
      validate: isCalendarDate,
      defaultMessage: () => `${field}: укажите существующую дату в формате ГГГГ-ММ-ДД`,
    },
  });

const all =
  (...decorators: PropertyDecorator[]): PropertyDecorator =>
  (target, key) =>
    decorators.forEach((decorate) => decorate(target, key));

export const IsQty = () => {
  const message = `Количество должно быть целым числом от 1 до ${MAX_QTY}`;
  return all(IsInt({ message }), Min(1, { message }), Max(MAX_QTY, { message }));
};

/** Сумма в копейках. */
export const IsMoney = (field: string) => {
  const message = `${field}: укажите неотрицательную сумму в целых копейках (не больше ${MAX_MONEY})`;
  return all(IsInt({ message }), Min(0, { message }), Max(MAX_MONEY, { message }));
};

const emptyToUndefined = () => Transform(({ value }) => (value === '' ? undefined : value));

export class PeriodQueryDto implements PeriodQuery {
  @emptyToUndefined()
  @IsOptional()
  @IsDay('Начало периода')
  from?: string;

  @emptyToUndefined()
  @IsOptional()
  @IsDay('Конец периода')
  @ValidateBy({
    name: 'notBeforeFrom',
    validator: {
      validate: (to: string, args?: ValidationArguments) => {
        const { from } = args!.object as PeriodQueryDto;
        return !from || from <= to;
      },
      defaultMessage: () => 'Начало периода не может быть позже его конца',
    },
  })
  to?: string;

  @emptyToUndefined()
  @IsOptional()
  @IsIn(MARKETPLACES, { message: 'Неизвестная площадка: допустимы OZON и WB' })
  marketplace?: Marketplace;

  @Transform(({ value }) => (value === '' || value === undefined ? undefined : Number(value)))
  @IsOptional()
  @IsInt({ message: 'Некорректный идентификатор товара' })
  @Min(1, { message: 'Некорректный идентификатор товара' })
  productId?: number;
}

/** Параметры для SQL: отсутствующий фильтр передаётся как NULL. */
export const periodParams = (query: PeriodQuery) => ({
  from: query.from ?? null,
  to: query.to ?? null,
  marketplace: query.marketplace ?? null,
  productId: query.productId ?? null,
});
