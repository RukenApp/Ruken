import { fansOpen } from "../../../features/money/money.ts";
import { sentBackNotes } from "../../../features/pages/makerpages/notes.ts";
import { pickMakerPagesWords } from "../../../lib/words/makerpages/index.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ parent, locals }) => ({
  fans: fansOpen(locals.root),
  notes: sentBackNotes(pickMakerPagesWords((await parent()).languages).yourGame),
});
