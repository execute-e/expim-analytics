import { Module } from '@nestjs/common';
import { FifoService } from './fifo.service';

@Module({ providers: [FifoService], exports: [FifoService] })
export class FifoModule {}
