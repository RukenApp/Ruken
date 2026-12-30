import { pressTypedChat, typedChat } from "../../../../../../features/staff/staff.ts";
import { decides, opens } from "../../staff.server.ts";

export const GET = opens(typedChat);
export const POST = decides(pressTypedChat);
