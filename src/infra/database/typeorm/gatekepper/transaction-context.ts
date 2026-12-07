import { AsyncLocalStorage } from 'node:async_hooks';
import type { EntityManager } from 'typeorm';
import { GatekeeperDataSource } from './connection.js';

const asyncLocalStorage = new AsyncLocalStorage<EntityManager>();

export const TransactionContext = {
  getManager(): EntityManager {
    return asyncLocalStorage.getStore() ?? GatekeeperDataSource.manager;
  },

  run<T>(manager: EntityManager, fn: () => Promise<T>): Promise<T> {
    return asyncLocalStorage.run(manager, fn);
  },

  isInTransaction(): boolean {
    return asyncLocalStorage.getStore() !== undefined;
  },
};
