// BET-093 — BigQuery through the optional peer dependency `@google-cloud/bigquery`.
// Only the minimal shape used here is typed, so the CLI builds without the SDK (INV-MEASURE-01).
import * as fs from 'fs';
import { generateBigQuerySQL } from '../measure';
import { firstScalar } from './scalar';
import type { MeasureAdapter } from './types';

interface BigQuerySdk {
  BigQuery: new () => {
    createQueryJob(opts: { query: string }): Promise<[{ getQueryResults(): Promise<[unknown[]]> }]>;
  };
}

export const bigqueryAdapter: MeasureAdapter = {
  type: 'bigquery',
  label: 'BigQuery',
  env: ['GOOGLE_APPLICATION_CREDENTIALS'],
  pkg: '@google-cloud/bigquery',
  definition: { file: (m) => `bigquery-${m.id}.sql`, render: generateBigQuerySQL },
  run: async (file, ctx) => {
    const { BigQuery } = ctx.sdk as BigQuerySdk;
    const [job] = await new BigQuery().createQueryJob({ query: fs.readFileSync(file, 'utf-8') });
    const [rows] = await job.getQueryResults();
    const result = firstScalar(rows);
    return { actual: result.actual, notes: result.notes && `BigQuery ${result.notes}` };
  },
};
