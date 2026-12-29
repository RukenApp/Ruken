import { typedList } from "../../../../features/staff/staff.ts";
import { opens } from "./staff.server.ts";

export const GET = opens(typedList);
