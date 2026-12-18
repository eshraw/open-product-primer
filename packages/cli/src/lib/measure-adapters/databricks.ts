// BET-093 (absorbs BET-082) — Databricks SQL warehouses through the optional peer dependency
// `@databricks/sql`. Only the minimal shape used here is typed (INV-MEASURE-01).
import * as fs from 'fs';
import { generateDatabricksSQL } from '../measure';
import { firstScalar } from './scalar';
import type { MeasureAdapter } from './types';

interface Closable {
  close(): Promise<unknown>;
}
interface DatabricksSdk {
  DBSQLClient: new () => Closable & {
    connect(opts: { host: string; path: string; token: string }): Promise<unknown>;
    openSession(): Promise<
      Closable & { executeStatement(sql: string): Promise<Closable & { fetchAll(): Promise<unknown[]> }> }
    >;
  };
}

export const databricksAdapter: MeasureAdapter = {
  type: 'databricks',
  label: 'Databricks',
  env: ['DATABRICKS_HOST', 'DATABRICKS_HTTP_PATH', 'DATABRICKS_TOKEN'],
  pkg: '@databricks/sql',
  definition: { file: (m) => `databricks-${m.id}.sql`, render: generateDatabricksSQL },
  run: async (file, ctx) => {
    const { DBSQLClient } = ctx.sdk as DatabricksSdk;
    const client = new DBSQLClient();
    await client.connect({
      host: String(ctx.env['DATABRICKS_HOST']).replace(/^https?:\/\//, '').replace(/\/+$/, ''),
      path: String(ctx.env['DATABRICKS_HTTP_PATH']),
      token: String(ctx.env['DATABRICKS_TOKEN']),
    });
    try {
      const session = await client.openSession();
      try {
        const op = await session.executeStatement(fs.readFileSync(file, 'utf-8'));
        try {
          const result = firstScalar(await op.fetchAll());
          return { actual: result.actual, notes: result.notes && `Databricks ${result.notes}` };
        } finally {
          await op.close();
        }
      } finally {
        await session.close();
      }
    } finally {
      await client.close();
    }
  },
};
