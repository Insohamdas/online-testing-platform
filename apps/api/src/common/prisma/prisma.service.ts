import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '../../generated/prisma';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super({
      log: process.env.NODE_ENV === 'development'
        ? [{ emit: 'event', level: 'query' }, 'error', 'warn']
        : ['error', 'warn'],
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
    this.logger.log('Database connected');
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  async cleanDatabase(): Promise<void> {
    if (process.env.NODE_ENV !== 'test') throw new Error('Only allowed in test env');
    const models = Object.keys(this).filter((k) => !k.startsWith('_') && !k.startsWith('$'));
    for (const model of models) {
      const delegate = (this as Record<string, unknown>)[model] as { deleteMany?: () => Promise<unknown> } | undefined;
      await delegate?.deleteMany?.();
    }
  }
}
