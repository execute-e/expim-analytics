import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { PeriodQueryDto } from '../common/dto';
import { parseId } from '../common/http';
import { CreateReceiptDto } from './operations.dto';
import { ReceiptsService } from './receipts.service';

@Controller('receipts')
export class ReceiptsController {
  constructor(private readonly receipts: ReceiptsService) {}

  @Get()
  list(@Query() query: PeriodQueryDto) {
    return this.receipts.list(query);
  }

  @Post()
  create(@Body() body: CreateReceiptDto) {
    return this.receipts.create(body);
  }

  @Delete(':id')
  remove(@Param('id', parseId) id: number) {
    this.receipts.remove(id);
    return { ok: true };
  }
}
