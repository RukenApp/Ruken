import { api, maker } from "../api.server.ts";
export const GET = api(async event => {
  const { service, userId } = await maker(event);
  return Response.json(await service.whoIs(userId));
});
