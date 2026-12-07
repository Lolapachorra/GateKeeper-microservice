import { Logger } from '@nestjs/common';
import { GatekeeperDataSource } from './typeorm/gatekepper/connection.js';

export const connect = async () => {
  try {
    Logger.log('[DATABASE] Connecting...');

    await Promise.all([GatekeeperDataSource.initialize()]);

    Logger.log('[DATABASE] Connected.');
  } catch (error) {
    Logger.log('[DATABASE] Conection error.', error);

    throw error;
  }
};
