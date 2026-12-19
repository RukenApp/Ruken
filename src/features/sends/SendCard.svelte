<!-- Instagram Reels share sheet. Mount at the Share tap. -->
<script lang="ts">
  import { onMount, untrack } from "svelte";
  import { WAIT_BUDGET_MS } from "../../lib/machines/budget.ts";
  import { startCommand } from "../../lib/machines/command.ts";
  import ShareCard from "../../lib/ui/ShareCard.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickSendWords } from "../../lib/words/sends/index.ts";
  import { send, undo } from "../actions/actions.browser.ts";
  import type { Friend } from "./ports.ts";

  type Phase = "rest" | "loading" | "sending" | "sent" | "failed" | "undoing" | "undone";

  let {
    open = $bindable(true), game, name, link, signedIn, onsignin, onclose, onway, onsent, initial,
  }: {
    open?: boolean;
    game: string;
    name: string;
    link: string;
    signedIn: boolean;
    onsignin?: () => void;
    onclose?: () => void;
    onway: (key: string) => void;
    onsent?: (count: number) => void;
    initial?: { friends: Friend[]; picked?: string[]; now?: Phase; view?: "share" | "friends" | "ways" | "qr" };
  } = $props();

  const words = pickSendWords(getWords().locale);
  const start = untrack(() => initial);
  let friends = $state<Friend[]>(start?.friends ?? []);
  let picked = $state(start?.picked ?? []);
  let now = $state<Phase>(start?.now ?? (untrack(() => signedIn) && !start ? "loading" : "rest"));
  let loadFailed = $state(false);
  let undoFailed = $state(false);
  let queued = $state(false);
  let controller: AbortController | undefined;
  let command: ReturnType<typeof startCommand> | undefined;
  let sentId: string | null = null;

  async function load() {
    now = "loading";
    loadFailed = false;
    const request = new AbortController();
    controller = request;
    const timer = setTimeout(() => request.abort(), WAIT_BUDGET_MS);
    try {
      const response = await fetch("/api/friends", { signal: request.signal });
      const data = response.ok && await response.json();
      if (!Array.isArray(data.friends)) throw new Error();
      friends = data.friends;
      now = "rest";
    } catch {
      loadFailed = true;
      now = "failed";
    } finally {
      clearTimeout(timer);
    }
  }

  onMount(() => {
    if (signedIn && !start) void load();
    return () => {
      controller?.abort();
      command?.leave();
    };
  });

  function reset() {
    command?.leave();
    command = undefined;
    now = "rest";
  }

  function run(undoId: string | null) {
    if (now === "sending" || now === "undoing") return;
    if (command?.machine.state === "failed") {
      command.retry();
      return;
    }
    const body = { game, to: [...picked] };
    const task = startCommand(async id => {
      const response = await (undoId ? undo(undoId) : send("/api/sends", { method: "POST", id, body }));
      if (!response.ok) return false;
      const result = await response.json();
      return undoId ? result.undone === true : result.sent === body.to.length;
    });
    command = task;
    task.machine.subscribe(state => {
      queued = state === "queued";
      if (state === "sending" || state === "queued") {
        undoFailed = false;
        now = undoId ? "undoing" : "sending";
      }
      if (state === "failed") {
        undoFailed = undoId !== null;
        now = "failed";
      }
      if (state === "done") {
        sentId = undoId ? null : task.pendingId;
        now = undoId ? "undone" : "sent";
        if (!undoId) onsent?.(body.to.length);
      }
    });
    task.tap();
  }
</script>

<ShareCard bind:open {name} {link} {signedIn} {onway} {onsignin} {onclose} bind:picked {now} {undoFailed}
  view={start?.view} pick={words.pick} undoing={words.undoing}
  friends={friends.map(({ name, handle, photoKey }) => ({ name, id: handle, face: photoKey ? "/media/" + photoKey : undefined }))}
  notice={loadFailed ? words.loadingFailed : queued ? words.queued : picked.length >= 50 ? words.full : undefined}
  retryLoad={loadFailed ? load : undefined}
  onpick={reset} onsend={() => run(null)} onundo={() => { if (sentId) run(sentId); }} />
