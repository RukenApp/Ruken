import * as site from "../../../inbox/+server.ts";
import { notice, type InboxPage } from "../../../../../features/inbox/inbox.ts";
import { pickInboxWords } from "../../../../../lib/words/inbox/index.ts";
import { pickProfileWords } from "../../../../../lib/words/profiles/index.ts";
import { pickTalkWords } from "../../../../../lib/words/talks/index.ts";
import { asPlayer } from "../player.server.ts";

const words = pickInboxWords("en"),
  own = pickProfileWords("en"),
  { ago } = pickTalkWords("en");

/** Their notices in words, as the inbox on the site says them. */
export const GET = asPlayer(async (event: Parameters<typeof site.GET>[0]) => {
  const response = await site.GET(event);
  if (!response.ok) return response;
  const { rows, next, asOf, seenAt }: InboxPage = await response.json();
  return Response.json(
    {
      next,
      asOf,
      rows: rows.map(row => {
        const { title, line, quote, time, href, care } = notice(row, asOf, words, own, ago);
        return {
          title,
          line: line ?? null,
          quote: quote ?? null,
          time,
          href,
          care: care ?? [],
          isNew: row.at > seenAt,
        };
      }),
    },
    { headers: { "cache-control": "private, no-store" } },
  );
});
