/** Works something out the first time it is asked for, and keeps it. For what takes long to work out and most requests never need. */
export function once<T>(make: () => T): () => T {
  let made: { value: T } | undefined;
  return () => (made ??= { value: make() }).value;
}
