import { Injectable, Logger, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue, Job } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { ImageProcessorService } from '../../shared/services/image-processor.service';
import { OcrService } from '../../shared/services/ocr.service';
import { LlmService } from '../../shared/services/llm.service';
import { StorageService } from '../../shared/services/storage.service';
import { PubSubService } from '../../shared/services/pubsub.service';
import { Readable } from 'stream';
import { ReceiptStatus } from '@prisma/client';

export interface ReceiptJobData {
  receiptId: string;
  userId: string;
  imagePath: string;
  imageUrl: string;
}

@Injectable()
export class ReceiptService {
  private readonly logger = new Logger(ReceiptService.name);

  constructor(
    @InjectQueue('receipt-processing') private readonly receiptQueue: Queue,
    private readonly prisma: PrismaService,
    private readonly imageProcessor: ImageProcessorService,
    private readonly ocrService: OcrService,
    private readonly llmService: LlmService,
    private readonly storageService: StorageService,
    private readonly pubSubService: PubSubService,
  ) {}

  async uploadReceipt(
    userId: string,
    stream: Readable,
    filename: string,
    mimetype?: string,
  ) {
    try {
      this.logger.debug(`Processing receipt upload for user ${userId}`);

      // Validate file stream
      const chunks: Buffer[] = [];
      for await (const chunk of stream) {
        chunks.push(chunk);
      }
      const buffer = Buffer.concat(chunks);

      // Validate image
      if (!await this.imageProcessor.validateImage(buffer)) {
        throw new BadRequestException('Invalid image file');
      }

      // Upload file to storage
      const uploadResult = await this.storageService.uploadFile(
        Readable.from(buffer),
        filename,
        mimetype,
      );

      // Create receipt record
      const receipt = await this.prisma.receipt.create({
        data: {
          userId,
          jobId: '', // Will be updated when job is created
          status: ReceiptStatus.QUEUED,
          imageUrl: uploadResult.url,
          imagePath: uploadResult.path,
          imageSize: uploadResult.size,
          mimeType: uploadResult.mimeType,
        },
      });

      // Create job
      const jobData: ReceiptJobData = {
        receiptId: receipt.id,
        userId,
        imagePath: uploadResult.path,
        imageUrl: uploadResult.url,
      };

      const job = await this.receiptQueue.add('process-receipt', jobData, {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: 10,
        removeOnFail: 5,
      });

      // Update receipt with job ID
      await this.prisma.receipt.update({
        where: { id: receipt.id },
        data: { jobId: job.id as string },
      });

      this.logger.log(`Receipt queued for processing: ${receipt.id}, Job: ${job.id}`);

      return {
        jobId: job.id as string,
        status: ReceiptStatus.QUEUED,
        message: 'Receipt uploaded and queued for processing',
      };
    } catch (error) {
      this.logger.error('Failed to upload receipt', error);
      throw error;
    }
  }

  async processReceipt(job: Job<ReceiptJobData>): Promise<void> {
    const { receiptId, userId, imagePath } = job.data;
    const jobId = job.id as string;

    this.logger.debug(`Processing receipt ${receiptId} (Job: ${jobId})`);

    try {
      // Update status to processing
      await this.updateReceiptStatus(receiptId, ReceiptStatus.PROCESSING, {
        processingStartedAt: new Date(),
      });

      // Load image
      const imageBuffer = await this.loadImageFromPath(imagePath);

      // Step 1: Preprocess image
      this.logger.debug(`Preprocessing image for receipt ${receiptId}`);
      const processedImage = await this.imageProcessor.preprocessForOcr(imageBuffer);

      // Step 2: Extract text using OCR
      this.logger.debug(`Extracting text from receipt ${receiptId}`);
      const ocrResult = await this.ocrService.extractText(processedImage.buffer);
      console.log('ocrResult', ocrResult);
      // Validate OCR result
      if (!await this.ocrService.validateOcrResult(ocrResult)) {
        throw new Error('OCR result validation failed - image may not be a receipt');
      }

      // Step 3: Parse text using LLM
      this.logger.debug(`Parsing receipt data for ${receiptId}`);
      const receiptData = await this.llmService.parseReceipt(ocrResult.text);
      // Validate parsed data
      console.log('receiptData', receiptData);  
      if (!await this.llmService.validateReceiptData(receiptData)) {
        throw new Error('Parsed receipt data validation failed');
      }

      // Step 4: Save to database
      const updatedReceipt = await this.prisma.receipt.update({
        where: { id: receiptId },
        data: {
          status: ReceiptStatus.COMPLETED,
          storeName: receiptData.storeName,
          storeAddress: receiptData.storeAddress,
          date: receiptData.date,
          total: receiptData.total,
          subtotal: receiptData.subtotal,
          tax: receiptData.tax,
          currency: receiptData.currency,
          rawText: ocrResult.text,
          confidence: ocrResult.confidence,
          processingCompletedAt: new Date(),
          items: {
            create: receiptData.items.map(item => ({
              name: item.name,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              category: item.category,
            })),
          },
        },
        include: {
          items: true,
        },
      });

      // Publish completion event
      await this.pubSubService.publishReceiptCompleted(updatedReceipt);

      this.logger.log(`Receipt processing completed: ${receiptId}`);
    } catch (error) {
      this.logger.error(`Receipt processing failed: ${receiptId}`, error);

      // Update status to failed
      await this.updateReceiptStatus(receiptId, ReceiptStatus.FAILED, {
        errorMessage: error.message,
        processingCompletedAt: new Date(),
      });

      // Publish failure event
      await this.pubSubService.publishReceiptFailed(receiptId, userId, error.message);

      throw error;
    }
  }

  async getReceipt(id: string, userId: string) {
    const receipt = await this.prisma.receipt.findFirst({
      where: { id, userId },
      include: { items: true },
    });

    if (!receipt) {
      throw new NotFoundException('Receipt not found');
    }

    return receipt;
  }

  async getReceipts(
    userId: string,
    filter?: any,
    sort?: any,
    page = 1,
    limit = 20,
  ) {
    const where: any = { userId };

    // Apply filters
    if (filter?.status) {
      where.status = filter.status;
    }
    if (filter?.storeName) {
      where.storeName = { contains: filter.storeName, mode: 'insensitive' };
    }
    if (filter?.dateFrom || filter?.dateTo) {
      where.date = {};
      if (filter.dateFrom) where.date.gte = filter.dateFrom;
      if (filter.dateTo) where.date.lte = filter.dateTo;
    }
    if (filter?.minTotal) {
      where.total = { gte: filter.minTotal };
    }
    if (filter?.maxTotal) {
      where.total = { ...where.total, lte: filter.maxTotal };
    }

    // Apply sorting
    const orderBy: any = {};
    if (sort?.field && sort?.direction) {
      orderBy[sort.field] = sort.direction.toLowerCase();
    } else {
      orderBy.createdAt = 'desc';
    }

    const [receipts, totalCount] = await Promise.all([
      this.prisma.receipt.findMany({
        where,
        include: { items: true },
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.receipt.count({ where }),
    ]);

    const totalPages = Math.ceil(totalCount / limit);

    return {
      receipts,
      totalCount,
      pageSize: limit,
      currentPage: page,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    };
  }

  async deleteReceipt(id: string, userId: string): Promise<boolean> {
    const receipt = await this.prisma.receipt.findFirst({
      where: { id, userId },
    });

    if (!receipt) {
      throw new NotFoundException('Receipt not found');
    }

    // Delete associated files
    if (receipt.imagePath) {
      await this.storageService.deleteFile(receipt.imagePath);
    }

    // Delete from database (cascade will handle line items)
    await this.prisma.receipt.delete({
      where: { id },
    });

    this.logger.log(`Receipt deleted: ${id}`);
    return true;
  }

  private async updateReceiptStatus(
    receiptId: string,
    status: ReceiptStatus,
    additionalData?: any,
  ) {
    await this.prisma.receipt.update({
      where: { id: receiptId },
      data: {
        status,
        ...additionalData,
      },
    });

    // Publish status update
    await this.pubSubService.publishReceiptStatusUpdate(receiptId, '', {
      status,
      timestamp: new Date(),
    });
  }

  private async loadImageFromPath(imagePath: string): Promise<Buffer> {
    const fs = await import('fs/promises');
    return fs.readFile(imagePath);
  }
}

