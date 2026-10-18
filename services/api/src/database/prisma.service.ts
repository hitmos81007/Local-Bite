import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super({
      log: [
        { emit: 'event', level: 'query' },
        { emit: 'event', level: 'error' },
        { emit: 'event', level: 'info' },
        { emit: 'event', level: 'warn' },
      ],
    });

    // Mask sensitive fields in logging
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (this as any).$on('error', (e: any) => {
      this.logger.error(`Prisma Query Error: ${this.sanitizeMessage(e.message)}`);
    });
  }

  async onModuleInit() {
    // Avoid blocking startup if DB is offline during build/ci
    try {
      await this.$connect();
      this.logger.log('Database connection initialized successfully.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(
        `Database connection deferred (offline or starting up): ${this.sanitizeMessage(msg)}`,
      );
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
    this.logger.log('Database connection closed.');
  }

  /**
   * Safe transaction runner with automatic rollback on error.
   */
  async runInTransaction<T>(
    operation: (
      prisma: Omit<
        PrismaClient,
        '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
      >,
    ) => Promise<T>,
  ): Promise<T> {
    return this.$transaction(async (tx) => {
      return operation(
        tx as unknown as Omit<
          PrismaClient,
          '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'
        >,
      );
    });
  }

  /**
   * Sanitizes query error messages to prevent leaking credential tokens or secret keys.
   */
  private sanitizeMessage(message: string): string {
    if (!message) return '';
    return message
      .replace(/password=[^&;]+/gi, 'password=***')
      .replace(/token=[^&;]+/gi, 'token=***')
      .replace(/key=[^&;]+/gi, 'key=***');
  }
}
