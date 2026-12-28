import { send as sendCommand } from "../actions/actions.browser.ts";
import { pressed } from "./rooms/waiting.browser.ts";

/** Sends a staff press that can change what waits in a room. Once it is done, or somebody else was first, the list of rooms counts again. */
export const send: typeof sendCommand = async (...sent) => {
  const response = await sendCommand(...sent);
  if (response.ok || response.status === 409) pressed();
  return response;
};
