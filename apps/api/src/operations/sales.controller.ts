import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { PeriodQueryDto } from '../common/dto';
import { parseId } from '../common/http';
import { CreateSaleDto } from './operations.dto';
import { SalesService } from './sales.service';

@Controller('sales')
export class SalesController {
  constructor(private readonly sales: SalesService) {}

  @Get()
  list(@Query() query: PeriodQueryDto) {
    return this.sales.list(query);
  }

  @Post()
  create(@Body() body: CreateSaleDto) {
    return this.sales.create(body);
  }

  @Delete(':id')
  remove(@Param('id', parseId) id: number) {
    this.sales.remove(id);
    return { ok: true };
  }
}
