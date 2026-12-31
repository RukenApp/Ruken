<!-- "Play it yourself" on a case (staff.html): the button, and the game over the whole screen. Nothing done in it counts. The game
     has none of its extras. `extra` is the code of one to lock and unlock, and `award` an achievement whose note shows once the
     game sends its code. `how` says what to try, here and over the game. -->
<script lang="ts">
  import { tick } from "svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Tabs from "../../lib/ui/Tabs.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickBrowserWords } from "../../lib/words/browser/index.ts";
  import { pickMakerWords } from "../../lib/words/maker/index.ts";
  import { pickSellingWords } from "../../lib/words/selling/index.ts";
  import { timedFetch } from "../../lib/machines/budget.ts";
  import { giveFocus } from "../../lib/ui/give-focus.ts";
  import { GameFrame, PlayNote, runsUnreal, type GameNote } from "../play/play.browser.ts";
  import PressError from "./PressError.svelte";
  let {
    title,
    address,
    version,
    blocked,
    onopened,
    extra,
    award,
    how = [],
  }: {
    title: string;
    /** Where the press goes, with the version this person looks at. */
    address: string;
    version: string | number;
    /** A card is over the page. */
    blocked: boolean;
    /** The game was opened, so an answer that asked for that is out of date. */
    onopened: () => void;
    extra?: string;
    award?: { code: string; name: string };
    how?: string[];
  } = $props();
  const { locale } = getWords(),
    { staff: w } = pickMakerWords(locale),
    { check } = pickSellingWords(locale);
  let frameUrl = $state(""),
    playState = $state("rest"),
    lock = $state("locked"),
    note = $state<GameNote>(),
    problem = $state(""),
    kit = $state(false);
  let session = $state<HTMLDialogElement>(),
    player = $state<HTMLElement>(),
    frame = $state<GameFrame>();
  /** The game covers the whole screen, so what is behind it, the room list too, is shut away while it plays. */
  const covering = (dialog: HTMLDialogElement) => dialog.showModal();
  /** Back to the button that opened the game. A browser that gives a pressed button no focus has none to give back. */
  async function leave(next: "rest" | "failed") {
    const played = session;
    playState = next;
    played?.close();
    frameUrl = "";
    note = undefined;
    await tick();
    if (played) giveFocus(player?.querySelector("button"));
  }
  const stop = () => leave("rest");
  function failed(says: string = w.failed) {
    problem = says;
    void leave("failed");
  }
  /** For a card that sends somebody here before their call. They land on the button, beside anything that goes wrong. */
  export function playNow() {
    giveFocus(player?.querySelector("button"));
    if (playState !== "loading") return play();
  }
  async function play() {
    playState = "loading";
    lock = "locked";
    kit = false;
    try {
      const result = await timedFetch(address, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ do: "look", version, runs: runsUnreal() }),
      });
      // A missing page has no words.
      const said: { look?: string; threads?: boolean; says?: string } | null = await result.json().catch(() => null);
      // An Unreal game this browser can't run isn't opened, so it doesn't count as played. Its own words would read as a broken game.
      if (result.ok && said?.threads && !said.look) return failed(pickBrowserWords(locale).how);
      if (!result.ok || !said?.look) return failed(said?.says);
      frameUrl = said.look;
      onopened();
    } catch {
      failed();
    }
  }
  const tell = (to: string) => frame?.send({ type: "ruken:owned", codes: extra && to === "unlocked" ? [extra] : [] });
  /** A kit always says whether its game takes sound, and keeps what the game says until it is answered. A game without one is told nothing. */
  function answer(sound?: boolean) {
    playState = "ready";
    if (sound === undefined) return;
    kit = true;
    frame?.send({ type: "ruken:mute", muted: false });
    tell(lock);
  }
  function earned(code: string) {
    if (award?.code === code) note = { kind: "achievement", title: award.name, percent: null };
  }
</script>

<div bind:this={player} inert={blocked} data-state={playState}>
  {#if playState === "failed"}<PressError text={problem} />{/if}
  <Button variant="quiet" wide state={playState === "loading" ? "busy" : "rest"} onclick={play}>{w.play}</Button>
  {#each how as line (line)}<p>{line}</p>{/each}
  <small>{w.playing}</small>
</div>
{#if frameUrl}
  <dialog
    bind:this={session}
    {@attach covering}
    class="session rk-solid"
    aria-label={w.playing}
    data-state={playState}
    oncancel={event => {
      event.preventDefault();
      void stop();
    }}
  >
    <header>
      <b>{w.playing}</b>
      {#if extra}<div class="lock">
          <Tabs
            label={title}
            tabs={[
              { value: "locked", label: check.locked },
              { value: "unlocked", label: check.unlocked },
            ]}
            bind:value={lock}
            onchange={tell}
          />
        </div>{/if}
      <Button variant="quiet" onclick={stop}>{w.stop}</Button>
      {#if how.length}<div class="how">
          {#each how as line (line)}<p>{line}</p>{/each}
          <div role="status">
            {#if playState === "ready" && !kit}<p>{check.noKit}</p>{/if}
          </div>
        </div>{/if}
    </header>
    <div class="frame">
      <GameFrame
        bind:this={frame}
        {frameUrl}
        {title}
        paused={false}
        onloaded={() => (playState = "ready")}
        onready={answer}
        onearn={earned}
        onfailed={() => failed()}
      /><PlayNote {note} ongone={() => (note = undefined)} />
    </div>
  </dialog>
{/if}

<style>
  header {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
    justify-content: space-between;
    align-items: center;
    padding: var(--space-3);
  }
  header b {
    flex: 1 1 12rem;
  }
  header :global(button) {
    flex: none;
  }
  .how {
    flex: 1 0 100%;
    display: grid;
    gap: var(--space-1);
  }
  .how p {
    margin: 0;
  }
  .lock {
    flex: 1 1 12rem;
    max-width: 20rem;
  }
  .session {
    position: fixed;
    inset: 0;
    display: grid;
    grid-template-rows: auto 1fr;
    width: 100%;
    max-width: none;
    height: 100%;
    max-height: none;
    margin: 0;
    padding: var(--window-top) 0 0;
    border: 0;
    background: var(--felt);
    color: var(--chalk);
  }
  .frame {
    --window-top: 0rem;
    position: relative;
  }
</style>
