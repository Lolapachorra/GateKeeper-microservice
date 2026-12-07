import { Injectable } from '@nestjs/common';
import type { UnitOfWork } from '@/domain/shared/interfaces/unit-of-work.js';
import { GatekeeperDataSource } from './connection.js';
import { TransactionContext } from './transaction-context.js';

@Injectable()
export class TypeormUnitOfWork implements UnitOfWork {
  async execute<T>(work: () => Promise<T>): Promise<T> {
    if (TransactionContext.isInTransaction()) return work();

    return GatekeeperDataSource.transaction((manager) => TransactionContext.run(manager, work));
  }
}
