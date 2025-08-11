import { Injectable, Logger } from '@nestjs/common';
import { PubSub } from 'graphql-subscriptions';

@Injectable()
export class PubSubService {
  private readonly logger = new Logger(PubSubService.name);
  private readonly pubSub: PubSub;

  constructor() {
    // In production, you might want to use Redis PubSub for scaling
    // const RedisPubSub = require('graphql-redis-subscriptions').RedisPubSub;
    // this.pubSub = new RedisPubSub({
    //   connection: {
    //     host: process.env.REDIS_HOST,
    //     port: process.env.REDIS_PORT,
    //   },
    // });
    
    this.pubSub = new PubSub();
    this.logger.log('PubSub service initialized');
  }

  async publish(triggerName: string, payload: any): Promise<void> {
    try {
      await this.pubSub.publish(triggerName, payload);
      this.logger.debug(`Published to ${triggerName}:`, payload);
    } catch (error) {
      this.logger.error(`Failed to publish to ${triggerName}`, error);
      throw error;
    }
  }

  asyncIterator<T>(triggers: string | string[]): AsyncIterator<T> {
    return this.pubSub.asyncIterableIterator(triggers);
  }

  // Specific methods for receipt processing events
  async publishReceiptStatusUpdate(receiptId: string, userId: string, status: any): Promise<void> {
    await this.publish('receiptStatusUpdate', {
      receiptStatusUpdate: {
        receiptId,
        userId,
        ...status,
      },
    });
  }

  async publishReceiptCompleted(receipt: any): Promise<void> {
    await this.publish('receiptCompleted', {
      receiptCompleted: receipt,
    });
  }

  async publishReceiptFailed(receiptId: string, userId: string, error: string): Promise<void> {
    await this.publish('receiptFailed', {
      receiptFailed: {
        receiptId,
        userId,
        error,
        timestamp: new Date().toISOString(),
      },
    });
  }
}

