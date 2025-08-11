import { ObjectType, Field, InputType, registerEnumType, Int, Float } from '@nestjs/graphql';
import { ReceiptStatus } from '@prisma/client';
import { IsDate, IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';

// Register enum for GraphQL
registerEnumType(ReceiptStatus, {
  name: 'ReceiptStatus',
});

@ObjectType()
export class LineItemType {
  @Field()
  id: string;

  @Field()
  name: string;

  @Field(() => Float)
  quantity: number;

  @Field(() => Float)
  unitPrice: number;

  @Field({ nullable: true })
  category?: string;

  @Field()
  createdAt: Date;

  @Field()
  updatedAt: Date;
}

@ObjectType()
export class ReceiptType {
  @Field()
  id: string;

  @Field()
  userId: string;

  @Field()
  jobId: string;

  @Field(() => ReceiptStatus)
  status: ReceiptStatus;

  @Field({ nullable: true })
  storeName?: string;

  @Field({ nullable: true })
  storeAddress?: string;

  @Field({ nullable: true })
  date?: Date;

  @Field(() => Float, { nullable: true })
  total?: number;

  @Field(() => Float, { nullable: true })
  subtotal?: number;

  @Field(() => Float, { nullable: true })
  tax?: number;

  @Field()
  currency: string;

  @Field({ nullable: true })
  rawText?: string;

  @Field(() => Float, { nullable: true })
  confidence?: number;

  @Field({ nullable: true })
  imageUrl?: string;

  @Field({ nullable: true })
  imagePath?: string;

  @Field(() => Int, { nullable: true })
  imageSize?: number;

  @Field({ nullable: true })
  mimeType?: string;

  @Field(() => [LineItemType])
  items: LineItemType[];

  @Field({ nullable: true })
  processingStartedAt?: Date;

  @Field({ nullable: true })
  processingCompletedAt?: Date;

  @Field({ nullable: true })
  errorMessage?: string;

  @Field(() => Int)
  retryCount: number;

  @Field()
  createdAt: Date;

  @Field()
  updatedAt: Date;
}

@ObjectType()
export class ReceiptUploadResponse {
  @Field()
  jobId: string;

  @Field(() => ReceiptStatus)
  status: ReceiptStatus;

  @Field()
  message: string;
}

@InputType()
export class ReceiptFilterInput {
  @Field(() => ReceiptStatus, { nullable: true })
  @IsOptional()
  @IsEnum(ReceiptStatus)
  status?: ReceiptStatus;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  storeName?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsDate()
  dateFrom?: Date;

  @Field({ nullable: true })
  @IsOptional()
  @IsDate()
  dateTo?: Date;

  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsNumber()
  minTotal?: number;

  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsNumber()
  maxTotal?: number;
}

@InputType()
export class ReceiptSortInput {
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  field?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  direction?: string;
}

@ObjectType()
export class ReceiptConnection {
  @Field(() => [ReceiptType])
  receipts: ReceiptType[];

  @Field(() => Int)
  totalCount: number;

  @Field(() => Int)
  pageSize: number;

  @Field(() => Int)
  currentPage: number;

  @Field(() => Int)
  totalPages: number;

  @Field()
  hasNextPage: boolean;

  @Field()
  hasPreviousPage: boolean;
}

@ObjectType()
export class ReceiptStatusUpdate {
  @Field()
  receiptId: string;

  @Field(() => ReceiptStatus)
  status: ReceiptStatus;

  @Field({ nullable: true })
  message?: string;

  @Field()
  timestamp: Date;
}

