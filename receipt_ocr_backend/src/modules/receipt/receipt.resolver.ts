import { 
  Resolver, 
  Mutation, 
  Query, 
  Args, 
  Context, 
  Subscription, 
  Int 
} from '@nestjs/graphql';
import { UseGuards, ParseIntPipe } from '@nestjs/common';
import { ReceiptService } from './receipt.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PubSubService } from '../../shared/services/pubsub.service';
import { 
  ReceiptType, 
  ReceiptUploadResponse, 
  ReceiptConnection,
  ReceiptFilterInput,
  ReceiptSortInput,
  ReceiptStatusUpdate
} from './dto/receipt.dto';
import { FileUpload, GraphQLUpload } from 'graphql-upload-minimal';
import { User } from '@prisma/client';

@Resolver(() => ReceiptType)
@UseGuards(JwtAuthGuard)
export class ReceiptResolver {
  constructor(
    private readonly receiptService: ReceiptService,
    private readonly pubSubService: PubSubService,
  ) {}

  @Mutation(() => ReceiptUploadResponse)
  async uploadReceipt(
    @Args({ name: 'file', type: () => GraphQLUpload })
    file: FileUpload,
    @Context('req') req: any,
  ): Promise<ReceiptUploadResponse> {
    const user: User = req.user;
    const { createReadStream, filename, mimetype } = file;
    const stream = createReadStream();

    return this.receiptService.uploadReceipt(
      user.id,
      stream,
      filename,
      mimetype,
    );
  }

  @Query(() => ReceiptType)
  async receipt(
    @Args('id') id: string,
    @Context('req') req: any,
  ): Promise<ReceiptType> {
    const user: User = req.user;
    const receipt = await this.receiptService.getReceipt(id, user.id);
    return receipt as ReceiptType;
  }

  @Query(() => ReceiptConnection)
  async receipts(
    @Args('filter', { nullable: true }) filter?: ReceiptFilterInput,
    @Args('sort', { nullable: true }) sort?: ReceiptSortInput,
    @Args('page', { type: () => Int, defaultValue: 1 }, ParseIntPipe) page?: number,
    @Args('limit', { type: () => Int, defaultValue: 20 }, ParseIntPipe) limit?: number,
    @Context('req') req?: any,
  ): Promise<ReceiptConnection> {
    const user: User = req.user;
    const result = await this.receiptService.getReceipts(
      user.id,
      filter,
      sort,
      page,
      limit,
    );
    return result as ReceiptConnection;
  }

  @Mutation(() => Boolean)
  async deleteReceipt(
    @Args('id') id: string,
    @Context('req') req: any,
  ): Promise<boolean> {
    const user: User = req.user;
    return this.receiptService.deleteReceipt(id, user.id);
  }

  @Subscription(() => ReceiptStatusUpdate, {
    name: 'receiptStatusUpdates',
    filter: (payload, variables, context) => {
      // Only send updates to the owner of the receipt
      const user: User = context.req?.user;
      return payload.receiptStatusUpdate.receiptId === variables.receiptId ||
             payload.receiptStatusUpdate.userId === user?.id;
    },
  })
  subscribeToReceiptStatusUpdates(
    @Args('receiptId', { nullable: true }) receiptId?: string,
    @Context() context?: any,
  ) {
    return this.pubSubService.asyncIterator(['receiptStatusUpdate']);
  }

  @Subscription(() => ReceiptType, {
    name: 'receiptCompleted',
    filter: (payload, variables, context) => {
      const user: User = context.req?.user;
      return payload.receiptCompleted.userId === user?.id;
    },
  })
  subscribeToReceiptCompleted(@Context() context: any) {
    return this.pubSubService.asyncIterator(['receiptCompleted']);
  }
}

