import { Controller, Get, Query } from '@nestjs/common';
import { PeriodQueryDto } from '../common/dto';
import { ReportsService } from './reports.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('summary')
  summary(@Query() query: PeriodQueryDto) {
    return this.reports.summary(query);
  }

  @Get('breakdown')
  breakdown(@Query() query: PeriodQueryDto) {
    return this.reports.breakdown(query);
  }

  @Get('daily')
  daily(@Query() query: PeriodQueryDto) {
    return this.reports.daily(query);
  }

  @Get('stock')
  stock(@Query() query: PeriodQueryDto) {
    return this.reports.stock(query);
  }
}
