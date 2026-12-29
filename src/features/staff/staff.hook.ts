// What the request hook asks of the staff pages, on every request. It loads as the Worker starts, so it brings the door alone and no room.
export { isStaffAccount, STAFF_HEADERS, STAFF_SIGN_IN, staffOf, staffRoute } from "./rooms/sign-in.ts";
