import { timedFetch, WAIT_BUDGET_MS } from "../../../lib/machines/budget.ts";

export async function downloadStatement(path: string) {
  const response = await timedFetch(path);
  const file = response.ok && response.headers.get("content-disposition")?.match(/filename="(.+)"/)?.[1];
  if (!file) throw new Error(String(response.status));
  const link = document.createElement("a"),
    href = URL.createObjectURL(await response.blob());
  Object.assign(link, { href, download: file }).click();
  setTimeout(() => URL.revokeObjectURL(href), WAIT_BUDGET_MS);
}
