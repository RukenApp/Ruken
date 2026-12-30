<script module lang="ts">
  import { defineMeta } from "@storybook/sveltekit";
  import { previewLook } from "../features/games/games.browser.ts";
  import sets from "./game-sets.json";
  import { TalkShell, TalkForm, TalkList, TalkThread, TalksTile, ReplyBox } from "../features/talks/talks.browser.ts";
  import { loadPostReport } from "../features/actions/actions.browser.ts";
  import TopRow from "../lib/ui/TopRow.svelte";
  import TalkRow from "../lib/ui/TalkRow.svelte";
  import Reply from "../lib/ui/Reply.svelte";
  const { Story } = defineMeta({ title: "Games/Talks" });
  const look = previewLook({ set: 263, order: [0, 1, 2, 3], font: "young" }, sets);
  const noop = () => {};
  const now = Date.UTC(2026, 11, 19);
  const post = {
    id: "first",
    writer: { name: "Leo", maker: false },
    madeAt: new Date(now - 3600000),
    changedAt: new Date(now - 3600000),
    liked: false,
    likeCount: 3,
    hidden: false as const,
    mine: false,
  };
  const game = { slug: "orbit-hop", name: "Orbit Hop" };
  const talk = {
    ...post,
    game,
    title: "How do you reach the moon?",
    body: "I keep landing on the purple planet.",
    pinnedAt: null,
    closedAt: null,
    replyCount: 4,
    lastReplyAt: new Date(now),
  };
  const target = { ...post, id: "jump", parentId: null, words: "Jump from the highest planet." };
  const replies = {
    next: null,
    replies: [
      {
        ...target,
        next: null,
        children: ["That worked!", "Thanks!", "Me too!"].map((words, i) => ({
          ...target,
          parentId: target.id,
          id: String(i),
          words,
          mine: i === 0,
          liked: i === 1,
        })),
      },
    ],
  };
  const checking = { mine: true, hidden: "checking" as const, title: "", body: null };
  const list = { talks: [talk], total: 1, next: null };
  const empty = { talks: [], total: 0, next: null };
  const tile = { now, onstart: noop, onopen: noop };
  const thread = {
    now,
    link: "https://ruken.io/g/orbit-hop/talks/first",
    maker: "Pixel Fern",
    onrefresh: noop,
    ondelete: noop,
    onchange: noop,
    onsignin: noop,
    onlanguage: noop,
  };
  const box = { game: game.name, maker: "Pixel Fern", talk: talk.id, onsaved: noop, oncancel: noop, onsignin: noop };
</script>

<Story asChild name="TalksTile ready"><TalksTile {...tile} onall={noop} {list} phase="ready" /></Story>
<Story asChild name="TalksTile loading"><TalksTile {...tile} onall={noop} list={empty} phase="loading" /></Story>
<Story asChild name="TalksTile empty"><TalksTile {...tile} onall={noop} list={empty} phase="empty" /></Story>
<Story asChild name="TalksTile failed"><TalksTile {...tile} onall={noop} list={empty} phase="failed" /></Story>
<Story asChild name="TalksTile loadingMore">
  <TalksTile {...tile} onall={noop} list={{ ...list, next: "MjA=" }} phase="loadingMore" />
</Story>
<Story asChild name="TalksTile moreFailed">
  <TalksTile {...tile} onall={noop} list={{ ...list, next: "MjA=" }} phase="moreFailed" />
</Story>
<Story asChild name="TalksTile end"><TalksTile {...tile} onall={noop} {list} phase="end" /></Story>
<Story asChild name="TalkList ready">
  <TalkList name={game.name} {...tile} slug={game.slug} sort="busy" onsort={noop} {list} phase="ready" />
</Story>
<Story asChild name="TalkList loading">
  <TalkList name={game.name} {...tile} slug={game.slug} sort="busy" onsort={noop} list={empty} phase="loading" />
</Story>
<Story asChild name="TalkList empty">
  <TalkList name={game.name} {...tile} slug={game.slug} sort="busy" onsort={noop} list={empty} phase="empty" />
</Story>
<Story asChild name="TalkList failed">
  <TalkList name={game.name} {...tile} slug={game.slug} sort="busy" onsort={noop} list={empty} phase="failed" />
</Story>
<Story asChild name="TalkList loadingMore">
  <TalkList
    name={game.name}
    {...tile}
    slug={game.slug}
    sort="busy"
    onsort={noop}
    list={{ ...list, next: "MjA=" }}
    phase="loadingMore"
  />
</Story>
<Story asChild name="TalkList moreFailed">
  <TalkList
    name={game.name}
    {...tile}
    slug={game.slug}
    sort="busy"
    onsort={noop}
    list={{ ...list, next: "MjA=" }}
    phase="moreFailed"
  />
</Story>
<Story asChild name="TalkList end">
  <TalkList name={game.name} {...tile} slug={game.slug} sort="busy" onsort={noop} {list} phase="end" />
</Story>
<Story asChild name="TalkList own taken down">
  <TalkList
    name={game.name}
    {...tile}
    slug={game.slug}
    sort="busy"
    onsort={noop}
    list={{ ...list, talks: [{ ...talk, mine: true, hidden: "down", replyCount: 0, lastReplyAt: null }] }}
    phase="ready"
  />
</Story>
<Story asChild name="TalkList own being checked">
  <TalkList
    name={game.name}
    {...tile}
    slug={game.slug}
    sort="busy"
    onsort={noop}
    list={{ ...list, talks: [{ ...talk, ...checking, replyCount: 0, lastReplyAt: null }] }}
    phase="ready"
  />
</Story>
<Story asChild name="TalkThread ready"><TalkThread {...thread} access="rest" {talk} {replies} /></Story>
<Story asChild name="TalkThread closed">
  <TalkThread {...thread} access="rest" talk={{ ...talk, closedAt: new Date(now) }} {replies} />
</Story>
<Story asChild name="TalkThread no-replies">
  <TalkThread {...thread} access="rest" talk={{ ...talk, replyCount: 0 }} replies={{ replies: [], next: null }} />
</Story>
<Story asChild name="TalkThread gone" tags={["display"]}>
  <TalkThread {...thread} access="rest" talk={null} {replies} />
</Story>
<Story asChild name="TalkThread loading" tags={["display"]}>
  <TalkThread {...thread} access="rest" {talk} {replies} phase="loading" />
</Story>
<Story asChild name="TalkThread failed"><TalkThread {...thread} access="rest" {talk} {replies} phase="failed" /></Story>
<Story asChild name="TalkThread taken down">
  <TalkThread {...thread} access="rest" talk={{ ...talk, mine: true, hidden: "down" }} {replies} />
</Story>
<Story asChild name="TalkThread being checked">
  <TalkThread {...thread} access="rest" talk={{ ...talk, ...checking }} replies={{ replies: [], next: null }} />
</Story>
<Story asChild name="TalkThread own reply being checked">
  <TalkThread
    {...thread}
    access="rest"
    {talk}
    replies={{
      next: null,
      replies: [{ ...target, mine: true, hidden: "checking", words: "", next: null, children: [] }],
    }}
  />
</Story>
<Story asChild name="TalkThread own reply taken down">
  <TalkThread
    {...thread}
    access="rest"
    {talk}
    replies={{ next: null, replies: [{ ...replies.replies[0]!, mine: true, hidden: "down" }] }}
  />
</Story>
<Story asChild name="TalkThread own">
  <TalkThread {...thread} access="rest" talk={{ ...talk, mine: true }} {replies} />
</Story>
<Story asChild name="TalkForm blank">
  <TopRow title={game.name} onback={noop} onlanguage={noop} /><TalkForm {...game} access="rest" onsaved={noop} />
</Story>
<Story asChild name="TalkForm no-title">
  <TopRow title={game.name} onback={noop} onlanguage={noop} /><TalkForm
    {...game}
    access="rest"
    onsaved={noop}
    initial="no-title"
  />
</Story>
<Story asChild name="TalkForm posting">
  <TopRow title={game.name} onback={noop} onlanguage={noop} /><TalkForm
    {...game}
    access="rest"
    onsaved={noop}
    initial="posting"
  />
</Story>
<Story asChild name="TalkForm changing">
  <TopRow title={game.name} onback={noop} onlanguage={noop} /><TalkForm {...game} access="rest" onsaved={noop} {talk} />
</Story>
<Story asChild name="TalkForm failed">
  <TopRow title={game.name} onback={noop} onlanguage={noop} /><TalkForm
    {...game}
    access="rest"
    onsaved={noop}
    initial="failed"
  />
</Story>
<Story asChild name="ReplyBox signed-out"><ReplyBox {...box} access="signed-out" closed={false} /></Story>
<Story asChild name="ReplyBox cant-yet" tags={["display"]}>
  <ReplyBox {...box} access="cant-yet" closed={false} />
</Story>
<Story asChild name="ReplyBox closed" tags={["display"]}><ReplyBox {...box} access="rest" closed={true} /></Story>
<Story asChild name="ReplyBox rest"><ReplyBox {...box} access="rest" closed={false} /></Story>
<Story asChild name="ReplyBox replying"><ReplyBox {...box} access="rest" closed={false} {target} /></Story>
<Story asChild name="ReplyBox changing"><ReplyBox {...box} access="rest" closed={false} {target} editing /></Story>
<Story asChild name="ReplyBox sending">
  <ReplyBox {...box} access="rest" closed={false} initial="sending" {target} />
</Story>
<Story asChild name="ReplyBox failed">
  <ReplyBox {...box} access="rest" closed={false} initial="failed" {target} />
</Story>
<Story asChild name="TalkRow rest"><TalkRow title={talk.title} who={post.writer.name} replies={4} /></Story>
<Story asChild name="TalkRow pinned"><TalkRow title={talk.title} who={post.writer.name} replies={4} pinned /></Story>
<Story asChild name="TalkRow closed"><TalkRow title={talk.title} who={post.writer.name} replies={4} closed /></Story>
<Story asChild name="Reply rest"><Reply name={post.writer.name} text={target.words} when="1 hour ago" /></Story>
<Story asChild name="Reply liked"><Reply name={post.writer.name} text={target.words} when="1 hour ago" liked /></Story>
<Story asChild name="Reply own"><Reply name={post.writer.name} text={target.words} when="1 hour ago" own /></Story>
<Story asChild name="PostReport talk rest">
  {#await loadPostReport() then PostReport}<PostReport
      kind="talk"
      id="sample"
      initial="rest"
      onclose={noop}
      onlanguage={noop}
    />{/await}
</Story>
<Story asChild name="PostReport talk sending">
  {#await loadPostReport() then PostReport}<PostReport
      kind="talk"
      id="sample"
      initial="sending"
      onclose={noop}
      onlanguage={noop}
    />{/await}
</Story>
<Story asChild name="PostReport reply failed">
  {#await loadPostReport() then PostReport}<PostReport
      kind="reply"
      id="sample"
      initial="failed"
      onclose={noop}
      onlanguage={noop}
    />{/await}
</Story>
<Story asChild name="PostReport reply thanks">
  {#await loadPostReport() then PostReport}<PostReport
      kind="reply"
      id="sample"
      initial="thanks"
      onclose={noop}
      onlanguage={noop}
    />{/await}
</Story>

<Story asChild name="TalksTile themed">
  <TalkShell {look} name={game.name} onback={noop}>
    <div style="padding-inline: var(--edge)">
      <TalksTile {...tile} onall={noop} {list} phase="ready" />
    </div>
  </TalkShell>
</Story>

<Story asChild name="TalkList themed">
  <TalkShell {look} name={game.name} onback={noop}>
    <TalkList name={game.name} {...tile} slug={game.slug} sort="busy" onsort={noop} {list} phase="ready" />
  </TalkShell>
</Story>

<Story asChild name="TalkThread themed">
  <TalkShell {look} name={game.name} onback={noop}>
    <TalkThread {...thread} access="rest" {talk} {replies} />
  </TalkShell>
</Story>

<Story asChild name="TalkForm themed">
  <TalkShell {look} name={game.name} onback={noop}>
    <TalkForm {...game} access="rest" onsaved={noop} />
  </TalkShell>
</Story>

<Story asChild name="ReplyBox themed">
  <TalkShell {look} name={game.name} onback={noop}>
    <ReplyBox {...box} access="rest" closed={false} {target} />
  </TalkShell>
</Story>
