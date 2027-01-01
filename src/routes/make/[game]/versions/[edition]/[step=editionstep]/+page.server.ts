import { gameFilesOf } from "../../../../../../features/gamefiles/gamefiles.ts";
import { editionPage } from "../../edition.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const page = await editionPage(event),
    { step } = event.params;
  return {
    ...page,
    menu: false,
    step,
    projects: step === "files" ? await gameFilesOf(event.locals.root).repositories(event.locals.viewer!.userId) : [],
  };
};
