import { DataSource } from 'typeorm';

import * as path from 'path';
import ApplicationEnv from '../../../../config/env';

export const GatekeeperDataSource = new DataSource({
  type: 'postgres',
  url: ApplicationEnv.PostgreUrl,
  //   entities: [Scenario, ScenarioSlot],
  migrations: [path.resolve(__dirname, 'migrations', '*{.js,.ts}')],
  extra: {
    ssl: {
      rejectUnauthorized: false,
    },
  },
});
