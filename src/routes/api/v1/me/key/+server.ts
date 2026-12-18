import { api, maker } from "../../api.server.ts";
export const DELETE = api(async event => {
  const { service, userId, keyId } = await maker(event);
  await service.removeComputer(userId, keyId);
  return Response.json({ signedOut: true });
});
