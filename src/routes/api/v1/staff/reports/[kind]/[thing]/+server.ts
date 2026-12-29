import { decideTypedReport, typedReport } from "../../../../../../../features/staff/staff.ts";
import { decides, opens } from "../../../staff.server.ts";

export const GET = opens(typedReport);
export const POST = decides(decideTypedReport);
