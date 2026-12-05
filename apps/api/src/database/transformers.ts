import type { ValueTransformer } from 'typeorm';

/**
 * Postgres returns `bigint` and `numeric` as strings to avoid precision loss. Block numbers, areas and
 * consideration amounts in this registry fit comfortably in a double, so they are mapped to numbers.
 */
export const numberTransformer: ValueTransformer = {
  to: (value: number | null | undefined) => value,
  from: (value: string | null) => (value === null ? null : Number(value)),
};
