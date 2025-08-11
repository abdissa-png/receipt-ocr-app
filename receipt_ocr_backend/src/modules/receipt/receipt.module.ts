import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ReceiptService } from './receipt.service';
import { ReceiptResolver } from './receipt.resolver';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'receipt-processing',
    }),
  ],
  providers: [ReceiptService, ReceiptResolver],
  exports: [ReceiptService],
})
export class ReceiptModule {}

