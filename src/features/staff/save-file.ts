import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";

/** Saves the file that an answer holds, under the name the server gave it, and says that name. */
export async function saveFile(response: Response): Promise<string> {
  const file = response.headers.get("content-disposition")!.match(/filename="(.+)"/)![1]!;
  const link = document.createElement("a"),
    href = URL.createObjectURL(await response.blob());
  Object.assign(link, { href, download: file }).click();
  setTimeout(() => URL.revokeObjectURL(href), WAIT_BUDGET_MS);
  return file;
}
