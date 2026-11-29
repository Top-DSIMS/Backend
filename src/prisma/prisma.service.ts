import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { prisma, prismaPgPool } from './prisma.client';

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  get client() {
    return prisma;
  }

  async onModuleInit() {
    await prisma.$connect();
  }

  async onModuleDestroy() {
    await prisma.$disconnect();
    await prismaPgPool.end();
  }
}
