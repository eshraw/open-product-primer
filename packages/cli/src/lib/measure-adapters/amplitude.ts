// BET-093 — Amplitude: the Chart API over the built-in `fetch`, so no package is needed.
import * as fs from 'fs';
import { generateAmplitudeDefinition } from '../measure';
import type { ExecutionResult, MeasureAdapter } from './types';

async function runAmplitudeMetric(
  definitionPath: string,
  apiKey: string
): Promise<ExecutionResult> {
  const def = JSON.parse(fs.readFileSync(definitionPath, 'utf-8')) as {
    chart_type: string;
    events: Array<{ event_type: string }>;
    aggregation: string;
    window?: { start: string; end: string };
  };

  if (!def.window) {
    return { actual: null, notes: "No date window — set launch_date in the bet's outcomes: block" };
  }

  const startDate = def.window.start.replace(/-/g, '');
  const endDate = def.window.end.replace(/-/g, '');
  const auth = 'Basic ' + Buffer.from(`${apiKey}:`).toString('base64');

  let response: Response;
  if (def.chart_type === 'funnel') {
    response = await fetch('https://amplitude.com/api/2/funnels', {
      method: 'POST',
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        e: def.events,
        m: def.aggregation === 'unique_users' ? 'UNIQUE' : 'TOTALS',
        start: startDate,
        end: endDate,
      }),
    });
  } else {
    const params = new URLSearchParams({
      e: JSON.stringify({ event_type: def.events[0]?.event_type }),
      m: def.aggregation === 'unique_users' ? 'UNIQUE' : 'TOTALS',
      start: startDate,
      end: endDate,
      i: '30',
    });
    response = await fetch(`https://amplitude.com/api/2/events/segmentation?${params}`, {
      headers: { Authorization: auth },
    });
  }

  if (!response.ok) {
    const text = await response.text();
    return { actual: null, notes: `Amplitude API ${response.status}: ${text.slice(0, 200)}` };
  }

  const data = (await response.json()) as Record<string, unknown>;
  const actual = extractAmplitudeScalar(data, def.chart_type);
  return { actual, notes: actual === null ? 'Could not extract scalar from Amplitude response' : null };
}

function extractAmplitudeScalar(data: Record<string, unknown>, chartType: string): number | null {
  if (chartType === 'funnel') {
    const steps = (data as { data?: { steps?: Array<{ overall_conversion_rate?: number }> } })?.data?.steps;
    if (steps && steps.length > 0) {
      const rate = steps[steps.length - 1]?.overall_conversion_rate;
      return typeof rate === 'number' ? rate : null;
    }
    return null;
  }
  const series = (data as { data?: { series?: Array<Array<{ value?: number }>> } })?.data?.series;
  if (series && series.length > 0 && series[0].length > 0) {
    const val = series[0][0]?.value;
    return typeof val === 'number' ? val : null;
  }
  return null;
}

export const amplitudeAdapter: MeasureAdapter = {
  type: 'amplitude',
  label: 'Amplitude',
  env: ['AMPLITUDE_API_KEY'],
  definition: {
    file: (m) => `amplitude-${m.id}.json`,
    render: (m) => JSON.stringify(generateAmplitudeDefinition(m), null, 2),
  },
  run: (file, ctx) => runAmplitudeMetric(file, ctx.env['AMPLITUDE_API_KEY'] as string),
};
