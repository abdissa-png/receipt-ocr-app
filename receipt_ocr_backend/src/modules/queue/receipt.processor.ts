import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { ReceiptService, ReceiptJobData } from '../receipt/receipt.service';

@Processor('receipt-processing', { 
  concurrency: parseInt(process.env.QUEUE_CONCURRENCY || '5', 10),
  connection: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD,
    db: parseInt(process.env.REDIS_DB || '0', 10),
  },
})
export class ReceiptProcessor extends WorkerHost {
  private readonly logger = new Logger(ReceiptProcessor.name);

  constructor(private readonly receiptService: ReceiptService) {
    super();
  }

  // Implement abstract method from WorkerHost
  async process(job: Job<ReceiptJobData>): Promise<void> {
    // If using named jobs, handle routing here
    if (job.name && job.name !== 'process-receipt') {
      this.logger.debug(`Ignoring job ${job.id} with name ${job.name}`);
      return;
    }

    this.logger.debug(`Processing receipt job ${job.id} with data:`, job.data);
    try {
      await this.receiptService.processReceipt(job as any);
      this.logger.log(`Receipt processing completed for job ${job.id}`);
    } catch (error) {
      this.logger.error(`Receipt processing failed for job ${job.id}:`, error as any);
      throw error; // Re-throw to let BullMQ handle retries
    }
  }

  async onCompleted(job: Job<ReceiptJobData>) {
    this.logger.log(`Job ${job.id} completed successfully`);
  }

  async onFailed(job: Job<ReceiptJobData>, err: Error) {
    this.logger.error(`Job ${job.id} failed:`, err);
  }

  async onStalled(job: Job<ReceiptJobData>) {
    this.logger.warn(`Job ${job.id} stalled`);
  }
}

