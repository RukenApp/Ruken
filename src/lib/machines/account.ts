// The account this page was opened for: the studio they use Ruken as, by its id, or `me`. Every press says it, and the server does nothing
// when they use another one by then, as someone can switch in another tab. A press keeps the account it was made as, however late it goes.
let shown = "me";
let outdated: (() => void) | undefined;
const pressed = new Map<string, string>();

export const showAccount = (id: string | undefined) => void (shown = id ?? "me");
export const shownAccount = () => shown;
/** The account a press was made as, by its receipt: the one shown when it was first asked. */
export function pressedAs(receipt: string) {
  const as = pressed.get(receipt) ?? shown;
  pressed.set(receipt, as);
  return as;
}

/** What a request says the account with. A 409 answer that carries it too means they use another one now. */
export const AS_HEADER = "x-ruken-as";
export const onOutdated = (tell: () => void) => void (outdated = tell);
/** Says so on the page when the server didn't do this, because the page shows another account than the one in use. */
export function checkAccount(response: Response) {
  if (response.status === 409 && response.headers.has(AS_HEADER)) outdated?.();
  return response;
}
