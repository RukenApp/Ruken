// An address under Help that has no page is told so by Help, not by the page for every other wrong address.
import { error } from "@sveltejs/kit";

export function load() {
  error(404);
}
