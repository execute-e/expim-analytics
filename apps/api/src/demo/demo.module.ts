import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module';
import { OperationsModule } from '../operations/operations.module';
import { DemoController } from './demo.controller';
import { DemoService } from './demo.service';

@Module({
  imports: [CatalogModule, OperationsModule],
  controllers: [DemoController],
  providers: [DemoService],
})
export class DemoModule {}
