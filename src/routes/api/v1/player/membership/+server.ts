import { membershipOf } from "../../../../../features/membership/membership.ts";
import { reads } from "../player.server.ts";

export const GET = reads(({ locals: { viewer, root } }) => membershipOf(root).mine(viewer.userId));
