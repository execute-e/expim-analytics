import type { CreateReceipt, CreateSale, Marketplace } from '@expim/contracts';
import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsString, MaxLength, Min, ValidateIf } from 'class-validator';
import { IsDay, IsMoney, IsQty, MARKETPLACES } from '../common/dto';

export class CreateReceiptDto implements CreateReceipt {
  @IsDay('Дата поступления')
  date: string;

  @ValidateIf((dto: CreateReceiptDto) => dto.productId != null || dto.newProductName == null)
  @IsInt({ message: 'Выберите товар или укажите название нового' })
  @Min(1, { message: 'Некорректный идентификатор товара' })
  productId?: number;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @ValidateIf((dto: CreateReceiptDto) => dto.newProductName != null)
  @IsString({ message: 'Название товара должно быть строкой' })
  @IsNotEmpty({ message: 'Название нового товара не может быть пустым' })
  @MaxLength(200, { message: 'Название товара не длиннее 200 символов' })
  newProductName?: string;

  @IsQty()
  qty: number;

  @IsMoney('Цена закупки')
  unitCost: number;
}

export class CreateSaleDto implements CreateSale {
  @IsDay('Дата продажи')
  date: string;

  @IsIn(MARKETPLACES, { message: 'Неизвестная площадка: допустимы OZON и WB' })
  marketplace: Marketplace;

  @IsInt({ message: 'Выберите товар' })
  @Min(1, { message: 'Некорректный идентификатор товара' })
  productId: number;

  @IsQty()
  qty: number;

  @IsMoney('Цена продажи')
  unitPrice: number;

  @IsMoney('Комиссия')
  commission: number;

  @IsMoney('Логистика')
  logistics: number;

  @IsMoney('Реклама')
  ads: number;
}
