import { decideTypedGame, typedGame } from "../../../../../../features/staff/staff.ts";
import { decides, opens } from "../../staff.server.ts";

export const GET = opens(typedGame);
export const POST = decides(decideTypedGame);
