import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ReceiptProcessor } from './receipt.processor';
import { ReceiptModule } from '../receipt/receipt.module';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'receipt-processing',
    }),
    ReceiptModule,
  ],
  providers: [ReceiptProcessor],
})
export class QueueModule {}

