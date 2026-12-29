import { api, maker } from "../../api.server.ts";
export const DELETE = api(async event => {
  const { service, userId, keyId, scope } = await maker(event);
  await (scope ? service.removeHelperKey(userId, keyId) : service.removeComputer(userId, keyId));
  return Response.json({ signedOut: true });
});
