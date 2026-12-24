import { colourCodes } from "../../../features/pages/company/colours.ts";
import tokens from "../../../lib/ui/tokens.css?raw";
import type { PageServerLoad } from "./$types";

// Read on the server, so a reader's browser never loads the tokens file a second time.
const colours = colourCodes(tokens);

export const load: PageServerLoad = () => ({ colours });
