<!-- Our own keyboard for typing with a gamepad, never the system one (components.md sections 5 and 8, join.html
     `.padkeys`). One is mounted once on a page (AppShell does it); it comes up by itself when the pad's bottom button
     presses a field (`PAD_TYPE`), and takes the bottom of the screen, over a card too, with the field and its button
     kept above it (the page scrolls; a card takes its typing shape). Numbers only for a phone number or a code. The
     D-pad moves the ring over the keys, A types into the field, X deletes, Menu or Done finishes and moves the ring to
     the next field, and Back puts the ring back on the field. What each key does is in src/lib/pad/keyboard.ts. -->
<script module lang="ts">
  // One keyboard answers on a page, even where a story's shell mounts a second: the first mounted.
  const hosts: symbol[] = [];
</script>

<script lang="ts">
  import { tick } from "svelte";
  import Icon from "./Icon.svelte";
  import { LETTERS, NUMBERS, NUMBERS_AND_BACK, pressKey, type Key, type Typed } from "../pad/keyboard.ts";
  import { PAD_DONE, PAD_ERASE, PAD_KEYS, PAD_TYPE, type PadKeys } from "../pad/pad-focus.ts";
  import { getWords } from "./words.ts";
  import { giveFocus } from "./give-focus.ts";
  import { hideOnTop, showOnTop } from "./on-top.ts";
  import { isShown } from "../is-shown.ts";

  const words = getWords();

  type Field = HTMLInputElement | HTMLTextAreaElement;
  let field = $state<Field | null>(null);
  let value = $state("");
  let layout = $state<"letters" | "numbers">("letters");
  let capitals = $state(false);
  let host: HTMLElement | undefined = $state();
  let closedAt = 0;

  const open = $derived(field !== null);
  const numbers = $derived(field !== null && (field.type === "tel" || /numeric|tel|decimal/.test(field.inputMode)));
  const most = $derived(field !== null && field.maxLength > 0 ? field.maxLength : undefined);
  const rows = $derived(numbers ? NUMBERS : layout === "numbers" ? NUMBERS_AND_BACK : LETTERS);

  function tell(height: number): void {
    const root = document.documentElement;
    if (height > 0) {
      root.dataset.padKeys = "up";
      root.style.setProperty("--pad-keys-up", `${height / 16}rem`);
    } else {
      delete root.dataset.padKeys;
      root.style.removeProperty("--pad-keys-up");
    }
    dispatchEvent(new CustomEvent<PadKeys>(PAD_KEYS, { detail: { height, field } }));
  }

  async function bringUp(to: Field): Promise<void> {
    if (!host) return;
    field = to;
    value = to.value;
    layout = "letters";
    capitals = false;
    // Into the field's card, so a modal card does not shut it away; the top layer lifts it over the card.
    showOnTop(host, to.closest("dialog") ?? document.body);
    await tick();
    tell(host.offsetHeight);
    to.scrollIntoView({ block: "nearest" });
    giveFocus(host.querySelector<HTMLElement>(numbers ? ".k" : ".r .k:nth-child(3)"), { focusVisible: true });
  }

  /** The field after this one in its card or page, else the next control there (the main button). */
  function after(from: Field): HTMLElement | null {
    const where = from.closest("dialog") ?? document;
    const all = [
      ...where.querySelectorAll<HTMLElement>(
        "input:not([type=hidden]):not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href]",
      ),
    ].filter(one => !host?.contains(one) && isShown(one, { visibility: true }));
    const rest = all.slice(all.indexOf(from) + 1);
    return rest.find(one => one.matches("input, textarea, .rk-pick")) ?? rest[0] ?? null;
  }

  function putAway(then: "field" | "next"): void {
    const from = field;
    if (from === null) return;
    field = null;
    closedAt = performance.now();
    if (host) hideOnTop(host);
    tell(0);
    const to = then === "next" ? (after(from) ?? from) : from;
    // WebKit alone would scroll to it a moment later, and a quick press before that finds it off screen and goes elsewhere.
    giveFocus(to, { focusVisible: true });
  }

  function write(next: string): void {
    value = next;
    if (field === null) return;
    field.value = next;
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }

  async function press(key: Key): Promise<void> {
    const now: Typed = pressKey({ value, capitals, layout, done: false }, key, most);
    if (now.value !== value) write(now.value);
    capitals = now.capitals;
    if (now.done) return putAway("next");
    if (now.layout !== layout) {
      layout = now.layout;
      // The keys are drawn again: the ring goes to the key that turns them back.
      await tick();
      giveFocus(host?.querySelector<HTMLElement>("[data-job=letters], [data-job=numbers]"), { focusVisible: true });
    }
  }

  const name = (key: Key) =>
    "type" in key
      ? capitals
        ? key.type.toUpperCase()
        : key.type
      : {
          shift: words.keyboard.letters,
          numbers: words.keyboard.numbers,
          letters: words.keyboard.letters,
          space: words.keyboard.space,
          delete: words.keyboard.delete,
          done: words.keyboard.done,
        }[key.job];

  const me = Symbol("keyboard");
  $effect(() => {
    hosts.push(me);
    return () => void hosts.splice(hosts.indexOf(me), 1);
  });

  // The pad asks for it on a field; X deletes and Menu says Done while it is up.
  $effect(() => {
    const type = (event: Event) => hosts[0] === me && void bringUp((event as CustomEvent<Field>).detail);
    const erase = () => open && void press({ job: "delete" });
    const done = () => open && putAway("next");
    addEventListener(PAD_TYPE, type);
    addEventListener(PAD_ERASE, erase);
    addEventListener(PAD_DONE, done);
    return () => {
      removeEventListener(PAD_TYPE, type);
      removeEventListener(PAD_ERASE, erase);
      removeEventListener(PAD_DONE, done);
    };
  });

  // In a card, Back (the card's cancel) puts the keyboard away, not the card; so does the same Escape just after.
  $effect(() => {
    const card = field?.closest("dialog");
    if (!card) return;
    const cancel = (event: Event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (open) putAway("field");
    };
    card.addEventListener("cancel", cancel, { capture: true });
    return () => {
      card.removeEventListener("cancel", cancel, { capture: true });
      const late = (event: Event) => {
        if (performance.now() - closedAt < 150) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      };
      card.addEventListener("cancel", late, { capture: true, once: true });
      setTimeout(() => card.removeEventListener("cancel", late, { capture: true }), 150);
    };
  });

  // A turn of the screen changes its height: the card and the page are told again.
  $effect(() => {
    if (!open || !host) return;
    const keys = host;
    const watch = new ResizeObserver(() => tell(keys.offsetHeight));
    watch.observe(keys);
    return () => watch.disconnect();
  });

  $effect(() => {
    const keys = host;
    return () => {
      if (keys) hideOnTop(keys);
      tell(0);
    };
  });
</script>

<!-- Escape from any key inside the keyboard puts it away. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
  bind:this={host}
  class="host"
  popover="manual"
  hidden={!open}
  role="group"
  aria-label={words.keyboard.label}
  data-pad-scope={open ? "" : undefined}
  data-state={!open ? "closed" : numbers || layout === "numbers" ? "numbers" : "letters"}
  onkeydown={event => {
    if (event.key !== "Escape" || !open) return;
    event.preventDefault();
    event.stopPropagation();
    putAway("field");
  }}
>
  {#if open}
    <div class="keys">
      <p class="hints" aria-hidden="true">
        <span>
          <svg class="pic" viewBox="0 0 32 32">
            <circle class="off" cx="16" cy="6.5" r="4.3" /><circle class="lit" cx="16" cy="25.5" r="5.6" /><circle
              class="off"
              cx="6.5"
              cy="16"
              r="4.3"
            /><circle class="off" cx="25.5" cy="16" r="4.3" />
          </svg>{words.keyboard.type}
        </span>
        <span>
          <svg class="pic" viewBox="0 0 32 32">
            <circle class="off" cx="16" cy="6.5" r="4.3" /><circle class="off" cx="16" cy="25.5" r="4.3" /><circle
              class="lit"
              cx="6.5"
              cy="16"
              r="5.6"
            /><circle class="off" cx="25.5" cy="16" r="4.3" />
          </svg>{words.keyboard.delete}
        </span>
        <span>
          <svg class="pic" viewBox="0 0 32 32">
            <rect class="line" x="4" y="7" width="24" height="18" rx="9" /><path
              class="line"
              d="M11 13h10M11 16h10M11 19h10"
            />
          </svg>{words.keyboard.done}
        </span>
        <span>
          <svg class="pic" viewBox="0 0 32 32">
            <path class="lit" d="M12 2.5h8v9.5h9.5v8H20v9.5h-8V20H2.5v-8H12z" /><path
              class="arrow"
              d="M16 5.5l2.6 3.6h-5.2zM16 26.5l2.6-3.6h-5.2zM5.5 16l3.6-2.6v5.2zM26.5 16l-3.6-2.6v5.2z"
            />
          </svg>{words.keyboard.move}
        </span>
      </p>
      {#each rows as row, at (at)}
        <div class="r">
          {#each row as key, i (i)}
            <button
              class="k"
              class:job={"job" in key}
              class:ok={"job" in key && key.job === "done"}
              class:space={"job" in key && key.job === "space"}
              class:on={"job" in key && key.job === "shift" && capitals}
              type="button"
              class:del={"job" in key && key.job === "delete"}
              aria-label={"job" in key && key.job === "shift"
                ? words.keyboard.shift
                : "job" in key && key.job === "delete"
                  ? words.keyboard.delete
                  : undefined}
              aria-pressed={"job" in key && key.job === "shift" ? capitals : undefined}
              data-job={"job" in key ? key.job : undefined}
              onclick={() => void press(key)}
            >
              {#if "job" in key && key.job === "delete"}<Icon name="del" size="small" />{/if}<span class="word">
                {name(key)}
              </span>
            </button>
          {/each}
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .host {
    position: fixed;
    inset: auto 0 0 0;
    width: 100%;
    max-width: none;
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
    overflow: visible;
  }
  .keys {
    display: grid;
    gap: var(--space-2);
    padding: var(--space-3) var(--space-3) var(--space-4);
    background: var(--keys-bg);
  }
  .hints {
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-3);
    margin: 0;
    color: var(--chalk);
    font: var(--weight-strong) var(--text-xs) / 1 var(--font-text);
  }
  .hints span {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
  }
  .pic {
    width: var(--hint-key);
    height: var(--hint-key);
  }
  .lit {
    fill: var(--chalk);
  }
  .off {
    fill: none;
    stroke: var(--chalk);
    stroke-opacity: 0.55;
    stroke-width: 1.6;
  }
  .line {
    fill: none;
    stroke: var(--chalk);
    stroke-width: 1.7;
    stroke-linecap: round;
  }
  .arrow {
    fill: var(--felt-deep);
  }
  .r {
    display: flex;
    gap: var(--space-2);
  }
  .k {
    flex: 1 1 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-1);
    min-width: 0;
    min-height: var(--key-height);
    padding: 0;
    border: 0;
    border-radius: var(--radius-chip);
    background: var(--key);
    color: var(--chalk);
    font: var(--weight-strong) var(--text-lg) / 1 var(--font-text);
    cursor: pointer;
  }
  .job {
    flex-grow: 1.6;
    min-width: min-content;
    font-size: var(--text-sm);
  }
  .job:not(:lang(en)) {
    padding: 0 var(--space-1);
  }
  .space {
    flex-grow: 5;
  }
  .ok,
  .on {
    background: var(--key-on);
  }
  /* Ten keys across leave Delete no room for its word on an upright phone: its picture says it, and its name is read. */
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    .host[data-state="letters"] .del .word {
      display: none;
    }
  }
  @media (min-width: 30rem) and (orientation: landscape) {
    .host {
      left: 50%;
      right: auto;
      width: min(var(--keyboard-width), 100%);
      transform: translateX(-50%);
    }
    .keys {
      border-radius: var(--radius-card-phone);
      border-bottom-left-radius: var(--radius-none);
      border-bottom-right-radius: var(--radius-none);
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    .keys {
      gap: var(--space-1);
      padding: var(--space-2);
    }
    .r {
      gap: var(--space-1);
    }
    .k {
      min-height: var(--key-height-sideways);
      font-size: var(--text-md);
    }
  }
</style>
