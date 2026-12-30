<!-- Steam discussions, Xbox Game Pass page and actions. -->
<script lang="ts">
  import Icon from "../../lib/ui/Icon.svelte";
  import Button from "../../lib/ui/Button.svelte";
  import Spinner from "../../lib/ui/Spinner.svelte";
  import LoadMore from "../../lib/ui/LoadMore.svelte";
  import Reply from "../../lib/ui/Reply.svelte";
  import Toast from "../../lib/ui/Toast.svelte";
  import { getWords } from "../../lib/ui/words.ts";
  import { pickTalkWords } from "../../lib/words/talks/index.ts";
  import { loadPostReport, LookAgainRoom } from "../actions/actions.browser.ts";
  import { shareVia } from "../feed/feed.browser.ts";
  import { readPage, writer, type Thread, type Replies, type Answer, type Access } from "./calls.browser.ts";
  import ReplyBox from "./ReplyBox.svelte";
  import { together } from "../../lib/words/together.ts";

  let {
    talk,
    replies,
    maker,
    access,
    now,
    link,
    onrefresh,
    ondelete,
    onchange,
    onsignin,
    onlanguage,
    phase,
    posted,
  }: {
    talk: Thread | null;
    replies: Replies;
    maker: string;
    access: Access;
    now: number;
    link: string;
    onrefresh: () => void;
    ondelete: () => void;
    onchange: () => void;
    onsignin: () => void;
    onlanguage: () => void;
    phase?: "loading" | "failed";
    posted?: boolean;
  } = $props();
  const words = getWords(),
    w = pickTalkWords(words.locale);
  let rows = $derived(replies);
  const view = $derived(
    phase ?? (!talk ? "gone" : talk.closedAt ? "closed" : rows.replies.length ? "ready" : "no-replies"),
  );
  let expanded = $state<Record<string, boolean>>({});
  let paging = $state<Record<string, "loadingMore" | "moreFailed" | "ready">>({});
  let report = $state<{ kind: "talk" | "reply"; id: string }>();
  let sharing = $state(false);
  let draft = $state<{ target?: Answer; editing?: boolean }>({});
  let deleting = false;
  let status = $state<"sending" | "failed" | "done">();
  let retry = $state<() => void>();
  const save = writer(value => {
    status = value;
    if (value === "done") {
      if (deleting) ondelete();
      else onrefresh();
    }
  });
  function action(item: Answer | Thread, remove = false) {
    if (access === "signed-out") return onsignin();
    if (status === "sending") return;
    const path = ("title" in item ? "/api/talks/" : "/api/replies/") + item.id;
    deleting = remove && "title" in item;
    retry = () => action(item, remove);
    if (remove) save(path, "DELETE");
    else save(path + "/like", "PUT", { on: !item.liked });
  }
  function flag(kind: "talk" | "reply", id: string) {
    if (access === "signed-out") onsignin();
    else report = { kind, id };
  }
  function when(item: Thread | Answer) {
    return together(
      w.ago(now - new Date(item.madeAt).getTime()),
      new Date(item.changedAt) > new Date(item.madeAt) && w.changed,
    );
  }
  async function more(parent?: Replies["replies"][number]) {
    const key = parent?.id ?? "";
    const cursor = parent ? parent.next : rows.next;
    if (!talk || !cursor || paging[key] === "loadingMore") return;
    paging[key] = "loadingMore";
    const query = new URLSearchParams(parent ? { cursor, under: key } : { cursor });
    try {
      const page = await readPage<Replies>("/api/talks/" + talk.id + "/replies?" + query);
      if (parent) {
        const ids = new Set(parent.children.map(child => child.id));
        rows = {
          ...rows,
          replies: rows.replies.map(row =>
            row.id === key
              ? {
                  ...row,
                  next: page.next,
                  children: [...row.children, ...page.replies.filter(child => !ids.has(child.id))],
                }
              : row,
          ),
        };
      } else {
        const ids = new Set(rows.replies.map(row => row.id));
        rows = { next: page.next, replies: [...rows.replies, ...page.replies.filter(row => !ids.has(row.id))] };
      }
      paging[key] = "ready";
    } catch {
      paging[key] = "moreFailed";
    }
  }
</script>

{#snippet answer(item: Answer, toLabel?: string)}
  <Reply
    {toLabel}
    name={item.writer.name}
    maker={item.writer.maker}
    when={when(item)}
    text={item.words}
    own={item.mine}
    likes={item.likeCount}
    liked={item.liked}
    hiddenLabel={item.hidden === "checking" ? words.common.checking : item.hidden ? w.hidden : undefined}
    closed={!!talk?.closedAt || access === "cant-yet"}
    changeLabel={w.change}
    onlike={() => action(item)}
    onreport={() => flag("reply", item.id)}
    ondelete={() => action(item, true)}
    onreply={() => (access === "signed-out" ? onsignin() : (draft = { target: item }))}
    onchange={() => (draft = { target: item, editing: true })}
  />
  {#if item.hidden === "down" && item.mine}<LookAgainRoom kind="reply" id={item.id} />{/if}
{/snippet}

<main data-talk-thread data-state={view} data-command={status}>
  {#if phase === "loading"}<Spinner />
  {:else if phase === "failed"}<Button onclick={onrefresh}>{words.common.tryAgain}</Button>
  {:else if !talk}<h1>{w.gone}</h1>
  {:else}
    {@const post = talk}
    <div class="conversation">
      <header>
        {#if post.pinnedAt}<strong>{words.talk.pinned}</strong>{/if}
        <h1>{post.hidden === "checking" ? words.common.checking : post.title}</h1>
        {#if post.closedAt}<strong class="closed"><Icon name="lock" size="small" />{w.closedBy(maker)}</strong>{/if}
        <span>{post.writer.name} {post.writer.maker ? words.talk.maker : ""} · {when(post)}</span>
        {#if post.body}<p>{post.body}</p>{/if}
        {#if post.hidden === "down"}<strong>{w.hidden}</strong>{/if}
        {#if post.hidden === "down" && post.mine}<LookAgainRoom kind="talk" id={post.id} />{/if}
        <div class="actions">
          {#if !post.hidden}
            <Button variant="quiet" aria-pressed={post.liked} onclick={() => action(post)}>
              <Icon name="heart" size="small" />{words.talk.like} · {post.likeCount}
            </Button>
            <Button variant="plain" onclick={() => (sharing = true)}>
              <Icon name="share" size="small" />{w.share}
            </Button>
            {#if post.mine}<Button variant="plain" onclick={onchange}>
                <Icon name="edit" size="small" />{w.change}
              </Button>
            {:else}<Button variant="plain" onclick={() => flag("talk", post.id)}>
                <Icon name="flag" size="small" />{words.talk.report}
              </Button>{/if}
          {/if}
          {#if post.mine}<Button variant="remove" onclick={() => action(post, true)}>
              <Icon name="bin" size="small" />{words.review.delete}
            </Button>{/if}
        </div>
      </header>
      {#if !post.hidden}
        <strong>{post.replyCount ? words.talk.replies(post.replyCount) : w.none}</strong>
        {#each rows.replies as row (row.id)}
          <div>
            {@render answer(row)}
            <div class="children">
              {#each row.children.slice(0, expanded[row.id] ? undefined : 2) as child (child.id)}
                {@render answer(child, w.replying(row.writer.name))}
              {/each}
              {#if !expanded[row.id] && row.children.length > 2}
                <Button variant="link" onclick={() => (expanded[row.id] = true)}>
                  {w.more(row.children.length - 2, row.writer.name)}
                </Button>
              {:else if row.next}
                <LoadMore now={paging[row.id]} onmore={() => more(row)} onretry={() => more(row)} />
              {/if}
            </div>
          </div>
        {/each}
        {#if rows.next}<LoadMore now={paging[""]} onmore={() => more()} onretry={() => more()} />{/if}
      {/if}
    </div>
    {#if !post.hidden}
      {#key draft}
        <ReplyBox
          focusNow={!!draft.target}
          {access}
          {maker}
          game={post.game.name}
          talk={post.id}
          closed={!!post.closedAt}
          {...draft}
          {onsignin}
          oncancel={() => (draft = {})}
          onsaved={() => {
            draft = {};
            onrefresh();
          }}
        />
      {/key}
    {/if}
    {#if sharing}
      {#await import("../sends/sends.browser.ts") then { SendCard }}
        <SendCard
          talk={post.id}
          name={post.title}
          {link}
          signedIn={access !== "signed-out"}
          {onsignin}
          onclose={() => (sharing = false)}
          onway={key => shareVia(key, post.title, link)}
        />
      {:catch}<Toast message={w.actionFailed} ongone={() => (sharing = false)} />{/await}
    {/if}
    {#if report}
      {#await loadPostReport() then PostReport}
        <PostReport {...report} {onlanguage} onclose={() => (report = undefined)} />
      {:catch}<Toast message={w.actionFailed} ongone={() => (report = undefined)} />{/await}
    {/if}
    {#if posted}<Toast message={w.posted} />{/if}
    {#if status === "failed"}<Toast message={w.actionFailed} kind="failed" onretry={retry} />{/if}
  {/if}
</main>

<style>
  main {
    display: flex;
    flex-direction: column;
    min-height: calc(100dvh - var(--top-row-height));
    max-width: var(--talk-width);
    color: var(--pg-text);
    padding: var(--edge);
    margin: auto;
    overflow-wrap: anywhere;
  }
  .conversation {
    flex: 1;
    align-content: start;
    grid-template-columns: minmax(0, 1fr);
  }
  .closed {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--pg-accent);
  }
  header :global(.button.remove) {
    color: var(--coral-light);
  }
  .conversation,
  header {
    display: grid;
    gap: var(--space-3);
    margin-bottom: var(--space-3);
  }
  header {
    background: var(--pg-card);
    border-radius: var(--radius-tile);
    padding: var(--space-4);
  }
  h1,
  p {
    margin: 0;
  }
  h1 {
    font: var(--weight-strong) var(--title-sm)/var(--line-tight) var(--font-text);
  }
  p {
    white-space: pre-wrap;
    line-height: var(--line-text);
  }
  span {
    color: var(--pg-soft);
    font-size: var(--text-sm);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }
  .actions :global([aria-pressed="true"]) {
    color: var(--coral);
  }
  .children {
    margin-inline-start: var(--space-5);
  }
  @media (max-width: 37.5rem), (max-height: 31.25rem) {
    main:has(:global([data-reply-box][data-writing="true"])) .conversation {
      display: none;
    }
  }
</style>
