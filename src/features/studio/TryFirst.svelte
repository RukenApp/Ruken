<!-- Xbox Game Pass, studio.html#preview -->
<script lang="ts">
  import { enhance } from "$app/forms";
  import { resolve } from "$app/paths";
  import Button from "../../lib/ui/Button.svelte";
  import CopyButton from "../../lib/ui/CopyButton.svelte";
  import FieldError from "../../lib/ui/FieldError.svelte";
  import Icon from "../../lib/ui/Icon.svelte";
  import QRBox from "../../lib/ui/QRBox.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickTryWords } from "../../lib/words/tries/index.ts";
  import RoomTop from "../shell/RoomTop.svelte";
  import "./studio.css";
  import { together } from "../../lib/words/together.ts";

  let {
    slug,
    name,
    link,
    stopped,
    playtesters,
    studio = false,
  }: {
    slug: string;
    name: string;
    link: string;
    /** Its 7 days are over. */ stopped: boolean;
    /** Whether its playtesters can open it too: only a game that passed its first check and isn't out has any. */
    playtesters: boolean;
    /** Whether a studio made it, whose Owners can all open it. */ studio?: boolean;
  } = $props();
  const w = pickTryWords(getWords().locale);
  /** As someone would type it. */
  const typed = $derived(link.replace(/^https?:\/\//, ""));
  const play = $derived("/make/" + slug + "/play?from=try");
  let busy = $state(false),
    failed = $state(false);
</script>

<RoomTop href={"/make/" + slug} label={name} say={w.back(name)} />
<section id="preview" class="studio rooms rk-solid" data-state={stopped ? "stopped" : "ready"}>
  <div class="two">
    <div class="stack">
      <h1>{w.title}</h1>
      <p>{together(w.lede(name), (studio ? w.owners : w)[playtesters ? "team" : "you"], w.days)}</p>
      {#if stopped}
        <div class="panel group" role="status">
          <b>{w.stopped}</b>
          <p>{w.renew}</p>
        </div>
        <form
          method="post"
          action="?/new"
          use:enhance={() => {
            busy = true;
            failed = false;
            return async ({ result, update }) => {
              // Kit would put its error page in place of this one.
              failed = result.type === "error" || result.type === "failure";
              if (!failed) await update();
              busy = false;
            };
          }}
        >
          <Button type="submit" variant="quiet" state={busy ? "busy" : "rest"}><Icon name="restart" />{w.make}</Button>
          {#if failed}<FieldError text={w.failed} />{/if}
        </form>
      {:else}
        <div class="panel link"><code>{typed}</code><CopyButton label={w.copy} text={link} /></div>
      {/if}
      <a class="main" data-pad-first="" data-sveltekit-preload-data="off" href={resolve(play)}>
        <Icon name="play" />{w.play}
      </a>
    </div>
    {#if !stopped}
      <div class="panel code">
        <QRBox {name} {link} label={w.code(name)} />
        <div class="group">
          <b>{w.point}</b>
          <p>{w.opens}</p>
        </div>
      </div>
    {/if}
  </div>
</section>

<style>
  .two {
    display: grid;
    gap: var(--space-6);
    grid-template-columns: minmax(0, 1fr);
    align-items: center;
  }
  .link {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-3) var(--space-3) var(--space-5);
  }
  code {
    font-size: var(--text-md);
    overflow-wrap: anywhere;
  }
  .code {
    display: grid;
    justify-items: center;
    gap: var(--space-4);
    text-align: center;
  }
  form {
    display: grid;
    gap: var(--space-2);
    justify-items: start;
  }
  .main {
    justify-content: center;
    justify-self: start;
    min-height: var(--target);
    padding: 0 var(--space-6);
    border-radius: var(--radius-button);
    background: var(--pay);
    color: var(--chalk);
    text-decoration: none;
  }
  @media (min-width: 48rem) {
    .two {
      grid-template-columns: minmax(0, 1fr) auto;
    }
  }
  /* On a phone the link is already where it is wanted. */
  @media (max-width: 37.5rem), (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .code {
      display: none;
    }
    code {
      font-size: var(--text-sm);
    }
    .two {
      grid-template-columns: minmax(0, 1fr);
    }
    .main {
      justify-self: stretch;
    }
  }
</style>
