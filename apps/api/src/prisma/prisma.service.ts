import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

const RETRYABLE_CODES = new Set(['P1001', 'P1002', 'P1017', 'P2024']);
const READ_OPERATIONS = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
]);
const CONNECT_ATTEMPTS = 5;
const QUERY_RETRIES = 2;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function isRetryable(error: unknown, operation: string): boolean {
  if (error instanceof Prisma.PrismaClientInitializationError) return true;
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (!RETRYABLE_CODES.has(error.code)) return false;
    // P1017 can arrive after a write may have been accepted; retry reads only.
    return error.code !== 'P1017' || READ_OPERATIONS.has(operation);
  }
  return false;
}

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super();
    const logger = this.logger;
    const extended = this.$extends({
      query: {
        async $allOperations({ model, operation, args, query }) {
          for (let attempt = 0; ; attempt += 1) {
            try {
              return await query(args);
            } catch (error) {
              if (
                attempt >= QUERY_RETRIES ||
                !isRetryable(error, operation)
              ) {
                throw error;
              }
              logger.warn(
                `Retrying ${model ?? 'query'}.${operation} after a connection error`,
              );
              await sleep(1000 * (attempt + 1));
            }
          }
        },
      },
    });
    return extended as unknown as PrismaService;
  }

  async onModuleInit(): Promise<void> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        await this.$connect();
        await this.$queryRaw`SELECT 1`;
        return;
      } catch (error) {
        if (attempt >= CONNECT_ATTEMPTS) throw error;
        console.warn(
          `Database wake-up attempt ${attempt}/${CONNECT_ATTEMPTS} failed; retrying...`,
        );
        await sleep(1500 * attempt);
      }
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  /**
   * Runs a callback inside a transaction with the tenant set for RLS.
   * Requires the app to connect as a non-owner role for RLS to be enforced.
   */
  async withTenant<T>(
    tenantId: string,
    fn: (tx: PrismaClient) => Promise<T>,
  ): Promise<T> {
    return this.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_tenant', ${tenantId}, true)`;
      return fn(tx as unknown as PrismaClient);
    });
  }
}
