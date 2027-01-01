<!-- What someone writing about Ruken needs (public.html #press): a paragraph to copy, facts, logos, colours and screens.
     Reference: Linktree. -->
<script lang="ts">
  import { asset } from "$app/paths";
  import { page } from "$app/state";
  import CopyButton from "../../../lib/ui/CopyButton.svelte";
  import Icon from "../../../lib/ui/Icon.svelte";
  import { getWords } from "../../../lib/ui/words.ts";
  import { pickCompanyWords } from "../../../lib/words/company/index.ts";
  import { together } from "../../../lib/words/together.ts";
  import { aiLooksFirst } from "../check.ts";
  import Idea from "../Idea.svelte";
  import PageTop from "../PageTop.svelte";
  import icon from "./art/ruken-icon.png";
  // Files of their own, never written into the page, so each one downloads.
  import green from "./art/ruken-logo-green.svg?no-inline";
  import white from "./art/ruken-logo-white.svg?no-inline";
  import { shown, type ColourCodes } from "./colours.ts";
  import { dayText, OPENED } from "../changelog/changes.ts";
  import { devices, fileOf, screens, TAKEN, type Screen } from "./screens.ts";

  let { colours, aiFirst = aiLooksFirst }: { colours: ColourCodes; aiFirst?: boolean } = $props();
  const { locale } = getWords();
  const { press: w, looks } = pickCompanyWords(locale);
  const beta = $derived(page.data.beta);
  const paragraph = $derived(together(w.paragraph, beta?.only));
  const facts = $derived([
    w.facts.name,
    w.facts.where,
    // While Ruken is invite only it isn't open yet.
    ...(beta ? [] : [{ label: w.facts.since, text: dayText(OPENED, locale) }]),
    w.facts.first,
    w.facts.age,
    ...(beta ? [{ label: beta.label, text: beta.home.title }] : []),
    { label: w.facts.getsIn, text: aiFirst ? looks.ai : looks.person },
    w.facts.price,
  ]);
  const logos = [
    { ...w.logos.white, src: white, file: "ruken-logo-white.svg", kind: "white" },
    { ...w.logos.green, src: green, file: "ruken-logo-green.svg", kind: "green" },
    { ...w.logos.icon, src: icon, file: "ruken-icon.png", kind: "icon" },
  ];
  /** The small ones the page shows. For makers shows the two of the feed too, so they stay in its folder. */
  const small = import.meta.glob<string>(["./art/screens/*.jpg", "../makerpages/art/feed-*.jpg"], {
    eager: true,
    query: "?url",
    import: "default",
  });
  const pictured = (name: Screen) =>
    Object.entries(small).find(([path]) => path.split("/").at(-1) === name + ".jpg")?.[1];
</script>

<div class="read" data-state="ready">
  <PageTop title={w.headline} line={w.intro} />
  <div>
    <Idea title={w.short} text={paragraph}>
      {#snippet below()}<CopyButton main label={w.copy} text={paragraph} />{/snippet}
    </Idea>
    <Idea title={w.know}>
      <dl>
        {#each facts as { label, text } (label)}<div>
            <dt>{label}</dt>
            <dd>{text}</dd>
          </div>{/each}
      </dl>
    </Idea>
  </div>
  <section>
    <h2>{w.logo}</h2>
    <ul class="logos">
      {#each logos as { get, alt, src, file, kind } (file)}
        <li>
          <span class={kind}><img {src} {alt} /></span>
          <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- A file to keep, not a page. -->
          <a href={src} download={file}><Icon name="dl" size="small" />{get}</a>
        </li>
      {/each}
    </ul>
  </section>
  <section>
    <h2>{w.colours}</h2>
    <ul class="colours">
      {#each shown as name (name)}<li>
          <i style:background={colours[name]}></i>{w.named[name]}<code>{colours[name]}</code>
        </li>{/each}
    </ul>
  </section>
  <section>
    <div class="head">
      <h2>{w.screens}</h2>
      <p>{w.taken(dayText(TAKEN, locale))}</p>
    </div>
    {#each Object.entries(devices) as [device, { small: size }] (device)}
      <ul class="screens {device}">
        {#each screens.filter(name => name.endsWith(device)) as name (name)}
          <li>
            <img src={pictured(name)} alt={w.shots[name].alt} {...size} loading="lazy" />
            <a href={asset(`press/${fileOf(name)}`)} download={fileOf(name)}>
              <Icon name="dl" size="small" />{w.shots[name].line}
            </a>
          </li>
        {/each}
      </ul>
    {/each}
  </section>
</div>

<style>
  .read {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--site-gap);
    font: var(--weight-text) var(--text-md) / var(--line-text) var(--font-text);
  }
  section {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-5);
  }
  h2 {
    margin: 0;
    font: var(--weight-text) 2rem / 1.12 var(--font-display);
  }
  ul {
    display: grid;
    gap: var(--space-4);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    justify-content: space-between;
    gap: var(--space-2) var(--space-5);
  }
  p,
  dt,
  code {
    color: var(--sage);
  }
  p {
    margin: 0;
  }

  dl {
    display: grid;
    width: 100%;
    margin: 0;
  }
  dl div {
    display: grid;
    grid-template-columns: 9.25rem minmax(0, 1fr);
    gap: var(--space-3);
    padding: 0.625rem 0;
    border-top: var(--thin-line) solid var(--site-line);
    overflow-wrap: break-word;
  }
  dl div:first-child {
    padding-top: 0;
    border-top: 0;
  }
  dt {
    min-width: 0;
  }
  dd {
    min-width: 0;
    margin: 0;
    font-size: 1.125rem;
    font-weight: var(--weight-strong);
  }

  .logos {
    grid-template-columns: 2fr 2fr 1fr;
  }
  .logos li {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2);
    justify-items: start;
    min-width: 0;
  }
  .logos span {
    display: grid;
    place-items: center;
    width: 100%;
    height: 11.875rem;
    border: var(--thin-line) solid var(--site-line);
    border-radius: var(--menu-radius);
  }
  .logos .green {
    background: var(--chalk);
  }
  .logos img {
    width: min(15rem, 60%);
  }
  .logos .icon img {
    width: min(6.5rem, 60%);
    border-radius: var(--radius-tile);
  }
  a {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    min-height: var(--target-small);
    border-radius: var(--radius-chip);
    color: var(--pay-light);
    font: var(--weight-strong) var(--text-md) / var(--line-tight) var(--font-text);
    text-underline-offset: var(--space-1);
  }

  .colours {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
  .colours li {
    display: grid;
    gap: var(--space-1);
    align-content: start;
    line-height: 1.3;
    overflow-wrap: break-word;
  }
  .colours i {
    height: 5.75rem;
    margin-bottom: var(--space-1);
    border: var(--thin-line) solid var(--site-line);
    border-radius: var(--radius-small);
  }
  code {
    font: var(--weight-text) var(--text-sm) / 1.2 var(--font-text);
    user-select: all;
  }

  .screens {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .screens.phone {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .screens li {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2);
    align-content: start;
    justify-items: start;
  }
  .screens img {
    display: block;
    width: 100%;
    height: auto;
    border: var(--thin-line) solid var(--site-line);
    border-radius: var(--radius-small);
  }

  @media (max-width: 62.49rem) {
    .colours {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
  @media (max-width: 37.5rem) and (orientation: portrait), (max-width: 29.99rem) {
    h2 {
      font-size: 1.625rem;
    }
    dl div {
      grid-template-columns: minmax(0, 2fr) minmax(0, 5fr);
    }
    .logos,
    .screens {
      grid-template-columns: minmax(0, 1fr);
    }
    .screens.phone {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .logos span {
      height: 8.75rem;
    }
    .colours {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .colours i {
      height: 4.5rem;
    }
  }
  @media (max-height: 31.25rem) and (min-width: 30rem) and (orientation: landscape) {
    h2 {
      font-size: 1.625rem;
    }
  }
</style>
