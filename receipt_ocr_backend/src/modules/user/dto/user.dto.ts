import { ObjectType, Field, Int, Float } from '@nestjs/graphql';

@ObjectType()
export class UserStatsType {
  @Field(() => Int)
  totalReceipts: number;

  @Field(() => Int)
  completedReceipts: number;

  @Field(() => Int)
  failedReceipts: number;

  @Field(() => Float)
  totalSpent: number;
}