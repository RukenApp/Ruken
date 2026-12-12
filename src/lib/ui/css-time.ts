// A CSS time token read at run time ("4000ms", or "4s" once the build has minified it), in milliseconds.
export function cssTimeMs(value: string): number {
  const amount = Number.parseFloat(value);
  if (!Number.isFinite(amount)) return 0;
  return /\dms\s*$/.test(value) ? amount : /\ds\s*$/.test(value) ? amount * 1000 : amount;
}
