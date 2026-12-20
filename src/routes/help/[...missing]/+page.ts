// Kit sends unmatched URLs to the root error page. Keep unknown Help paths inside Help.
import { error } from "@sveltejs/kit";

export function load() {
  error(404);
}
