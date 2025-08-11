import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { User } from '@prisma/client';

@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  async findById(id: string): Promise<User> {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { email },
    });
  }

  async getUserStats(userId: string) {
    const [totalReceipts, completedReceipts, failedReceipts] = await Promise.all([
      this.prisma.receipt.count({
        where: { userId },
      }),
      this.prisma.receipt.count({
        where: { userId, status: 'COMPLETED' },
      }),
      this.prisma.receipt.count({
        where: { userId, status: 'FAILED' },
      }),
    ]);

    const totalSpent = await this.prisma.receipt.aggregate({
      where: { userId, status: 'COMPLETED' },
      _sum: { total: true },
    });

    return {
      totalReceipts,
      completedReceipts,
      failedReceipts,
      totalSpent: totalSpent._sum.total || 0,
    };
  }
}

