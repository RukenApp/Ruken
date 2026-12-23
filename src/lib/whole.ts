/**
 * Whether a row came with each of these. Prisma reads a row first and what it belongs to after, so when that is deleted in
 * between, the field is null whatever its type says. A row like that is on its way out too: treat it as gone.
 */
export const whole = <Row extends object>(row: Row | null | undefined, ...belongsTo: (keyof Row)[]): row is Row =>
  !!row && belongsTo.every(field => row[field]);
