import { Module } from '@nestjs/common';
import { CatalogModule } from './catalog/catalog.module';
import { DatabaseModule } from './database/database.module';
import { DemoModule } from './demo/demo.module';
import { OperationsModule } from './operations/operations.module';
import { ReportsModule } from './reports/reports.module';

@Module({ imports: [DatabaseModule, CatalogModule, OperationsModule, ReportsModule, DemoModule] })
export class AppModule {}
