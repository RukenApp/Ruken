import type { PageServerLoad } from "./$types";
import { payPage, WALLET_NETWORK } from "../../../../../features/money/money.ts";
import { payer } from "../../payer.server.ts";

export const load: PageServerLoad = async event => {
  const { userId } = payer(event), { state, check, tax } = await payPage(userId);
  return { menu: false, wallet: event.url.searchParams.has("wallet"), network: WALLET_NETWORK, stands: { state, check, tax } };
};
