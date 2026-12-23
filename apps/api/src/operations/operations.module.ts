import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module';
import { FifoModule } from '../fifo/fifo.module';
import { ReceiptsController } from './receipts.controller';
import { ReceiptsService } from './receipts.service';
import { SalesController } from './sales.controller';
import { SalesService } from './sales.service';

@Module({
  imports: [CatalogModule, FifoModule],
  controllers: [ReceiptsController, SalesController],
  providers: [ReceiptsService, SalesService],
  exports: [ReceiptsService, SalesService],
})
export class OperationsModule {}
