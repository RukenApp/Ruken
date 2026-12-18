export function validHandle(handle: string): boolean {
  return handle.length >= 3 && handle.length <= 30 && /^[a-z0-9]+([.-][a-z0-9]+)*$/.test(handle);
}

export async function suggestHandles(handle: string, free: (handle: string) => Promise<boolean>) {
  if (!validHandle(handle)) return [];
  const suggestions: string[] = [];
  for (let i = 1; suggestions.length < 3; i++) {
    const suffix = String(i);
    const candidate = handle.slice(0, 30 - suffix.length).replace(/[.-]$/, "") + suffix;
    if (candidate !== handle && await free(candidate)) suggestions.push(candidate);
  }
  return suggestions;
}
