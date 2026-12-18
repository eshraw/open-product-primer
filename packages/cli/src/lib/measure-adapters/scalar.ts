/** The first column of a warehouse result's first row as a number, or `null`. */
export function firstScalar(rows: unknown[] | null | undefined): { actual: number | null; notes: string | null } {
  if (!rows || rows.length === 0) return { actual: null, notes: 'query returned zero rows' };
  const first = Object.values((rows[0] ?? {}) as Record<string, unknown>)[0];
  if (typeof first === 'number') return { actual: first, notes: null };
  if (typeof first === 'bigint') return { actual: Number(first), notes: null };
  if (first !== null && first !== undefined) {
    const parsed = parseFloat(String(first));
    if (!isNaN(parsed)) return { actual: parsed, notes: null };
  }
  return { actual: null, notes: 'could not extract a scalar from the first row' };
}
