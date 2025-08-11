import { Resolver, Query, Mutation, Args, Context } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { UserService } from './user.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UserType } from '../auth/dto/auth.dto';
import { User } from '@prisma/client';
import { UserStatsType } from './dto/user.dto';
@Resolver(() => UserType)
@UseGuards(JwtAuthGuard)
export class UserResolver {
  constructor(private readonly userService: UserService) {}

  @Query(() => UserType)
  async me(@Context('req') req: any): Promise<UserType> {
    const user: User = req.user;
    return {
      id: user.id,
      email: user.email,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      lastLoginAt: user.lastLoginAt,
    };
  }

  @Query(() => UserStatsType)
  async myStats(@Context('req') req: any): Promise<UserStatsType> {
    const user: User = req.user;
    const stats = await this.userService.getUserStats(user.id);
    return stats;
  }
}



