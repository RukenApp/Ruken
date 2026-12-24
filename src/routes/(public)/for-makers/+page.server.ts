import { sentBackNotes } from "../../../features/pages/makerpages/notes.ts";
import { pickMakerPagesWords } from "../../../lib/words/makerpages/index.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ parent }) => ({
  notes: sentBackNotes(pickMakerPagesWords((await parent()).languages).yourGame),
});
