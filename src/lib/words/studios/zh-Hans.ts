import type { StudiosWords } from "./shape.ts";

// The words of a studio's team: Your studios, starting one, the team, an invite, and leaving.
export const words = {
  locale: "zh-Hans",
  role: { owner: "所有者", edit: "可以编辑", numbers: "可以查看数据" },
  roleLine: {
    owner: "一切，包括团队、价格和从Ruken下架游戏。",
    edit: "游戏页面、片段、动态、成就和讨论。每次更改都要先得到所有者同意，我们才会审核。不包括团队、价格和下架游戏。",
    numbers: "只能查看数据和评价。不能更改任何内容。",
  },
  /** The way to the team, on Your games. */
  tile: { own: "你自己的工作室", team: (role: string) => `${role} · 团队和设置`, switch: "你的工作室", yours: "你加入的" },
  numbersOnly: "你可以在这里查看数据。点一款游戏，查看它的数据和评价。你不能更改任何内容。",
  notLive: "它还没有上线，所以没有数据或评价可看。",
  noGames: "这里还没有游戏。由所有者添加。",
  switch: {
    title: "你的工作室", line: "选择你要使用的工作室。", own: "只有你", row: (role: string, n: number) => `${role} · ${n}款游戏`,
    now: "你正在使用这个", start: "创建新工作室", team: (studio: string) => `${studio}的团队`,
  },
  /** A studio Ruken paused, for its team. */
  paused: {
    title: (studio: string) => `${studio}已暂停`, closed: (studio: string) => `${studio}已关闭`, row: (role: string) => `${role} · 被Ruken暂停`,
    askOwner: "它的所有者知道原因。", stays: "它的游戏会保留在原处。工作室会自动恢复。", leaveLine: "如果它恢复，所有者可以再次邀请你。",
    // As the page of a paused account says them (words/site, `held`), which only the pages about the site may read.
    until: (day: string) => `直到${day}。`, forGood: "它已被永久关闭。", why: "原因",
    reasons: {
      hateful: "恶意攻击他人或散布仇恨", sexual: "性内容", scam: "诈骗，或获取他人信息", copied: "抄袭他人作品",
      harassment: "针对、骚扰他人", fraud: "欺诈", threats: "威胁", other: "违反我们的规则",
    },
    asked: "我们会重新审核。我们很快会通知你。", kept: "我们重新审核了。决定不变。", help: "获取帮助",
  },
  start: {
    title: "你的工作室叫什么？", line: "新工作室有自己的页面、游戏和团队。你自己的页面和游戏保持不变。",
    name: "工作室名字", address: "它的地址", hint: (handle: string) => `它的页面：ruken.io/@${handle || "..."}`,
    go: "创建工作室", busy: "正在创建", young: "年满18岁后才能创建工作室。在那之前，好友可以邀请你加入他们的工作室。",
  },
  team: {
    title: (studio: string) => `${studio}的团队`, count: (n: number) => n === 1 ? "只有你" : `${n}人`, back: "你的游戏", you: (name: string) => `${name}（你）`,
    shown: "在页面上显示", hidden: "在页面上隐藏", show: "在工作室页面上显示我", young: "未满18岁时，你不会显示在工作室页面上。",
    invite: "邀请成员", waiting: (role: string) => `${role} · 等待对方同意`, takeBack: "撤回", takeBackOf: (name: string) => `撤回给${name}的邀请`,
    change: (name: string) => `更改${name}的权限`, who: "谁能做什么", page: "工作室页面",
    money: "加入团队绝不会改变任何人的收入份额。", leave: (studio: string) => `退出${studio}`,
  },
  invite: {
    title: (studio: string) => `邀请加入${studio}`, address: "对方的Ruken名字或链接", example: "leo或ruken.io/@leo", role: "对方能做什么",
    go: "发送邀请", busy: "正在发送", sent: (name: string) => `已向${name}发送邀请`, back: (name: string) => `已撤回给${name}的邀请`,
  },
  change: {
    title: (name: string) => `${name}能做什么`, save: "保存", busy: "正在保存", remove: (name: string) => `把${name}移出团队`,
    owner: (name: string) => `让${name}成为所有者？`, ownerLine: (name: string) => `之后${name}可以更改价格和团队，也可以从Ruken下架游戏。你可以随时改回来。`,
    ownerYes: "设为所有者", keep: "保持不变",
    removeAsk: (name: string) => `把${name}移出团队？`, removeLine: (name: string) => `${name}不能再打开工作室的游戏。${name}制作的内容会保留。`, removeYes: "移除",
    saved: { owner: (name: string) => `${name}现在是所有者`, edit: (name: string) => `${name}现在可以编辑`, numbers: (name: string) => `${name}现在只能查看数据` }, removed: (name: string) => `${name}已被移出团队`,
    notOwner: "对方现在不能成为所有者。", notEditor: "对方现在只能查看数据。",
  },
  leave: {
    ask: (studio: string) => `退出${studio}？`, line: "你不能再打开它的游戏。所有者可以再次邀请你。", yes: "退出", stay: "留在团队",
    who: (studio: string) => `谁来接管${studio}？`, whoLine: "你是它唯一的所有者，所以你离开后需要有人照看它的游戏。对方会立即成为所有者，我们会通知对方。",
    heir: "成为所有者。一切保持不变。",
    keep: "把游戏交给Ruken", keepLine: "工作室会关闭。它的游戏不会下架，玩家的存档和买过的东西也会保留。",
    off: "从Ruken下架这些游戏", offLine: "工作室会关闭。玩家不能再找到或玩它的游戏。",
    go: (name: string) => `让${name}成为所有者并退出`, busy: "正在退出", next: "下一步",
    sure: (studio: string) => `永久关闭${studio}？`, sureKeep: "它的页面和团队会消失，游戏由Ruken照看。谁都无法撤销此操作。", sureOff: "它的页面、团队和游戏都会消失。谁都无法撤销此操作。", sureYes: "关闭",
  },
  join: {
    title: (by: string, studio: string) => `${by}邀请你加入${studio}`,
    as: { owner: "你将成为所有者。你可以更改一切，包括团队、价格和从Ruken下架游戏。",
      edit: "你将可以编辑：更改游戏页面、片段、动态、成就和讨论。每次更改都要先得到所有者同意，Ruken才会审核。",
      numbers: "你将可以看到工作室的数据和评价。你不能更改任何内容。" },
    seen: "你的名字和照片会显示在工作室页面上。你可以随时关闭。", seenYoung: "团队可以看到你的名字。未满18岁时，你不会显示在工作室页面上。",
    yes: (studio: string) => `加入${studio}`, no: "不加入", busy: "正在加入",
    gone: "这个邀请已被撤回", goneLine: "如果你觉得弄错了，请问问邀请你的人。", inbox: "返回你的收件箱", inboxName: "收件箱",
  },
  notice: {
    asked: (by: string, studio: string) => `${by}邀请你加入${studio}`, askedLine: "看看你在那里能做什么",
    handed: (studio: string) => `你现在是${studio}的所有者`, handedLine: "你可以更改那里的一切。",
    held: (studio: string) => `Ruken暂停了${studio}`, back: (studio: string) => `${studio}已恢复`, warned: (studio: string) => `${studio}收到了一次警告`,
    joined: (name: string) => `${name}加入了团队`,
  },
  wrong: {
    name: "请起一个1到40个字的名字。", handle: "请使用3到30个小写字母或数字。", taken: "这个地址已被占用。请换一个。",
    most: "你拥有的工作室已达到个人上限。", young: "你需要年满18岁才能这样做。",
    person: "你不能邀请叫这个名字的人。请检查拼写，或向对方要ruken.io链接。", notOwner: "对方现在不能成为所有者。", notEditor: "对方现在只能查看数据。",
    member: "对方已经在团队里了。", asked: "对方已经收到邀请，正在等待对方同意。", full: "团队已满。",
    last: "请先说明由谁接管。", gone: "在你查看时，这里有了变化。请重新加载页面。", many: "一次操作太多了。请过一会儿再试。",
    failed: "操作没有成功。请检查Wi-Fi或移动数据，然后重试。", signedOut: "你已退出登录。请登录后重试。",
  },
  cli: {
    ownStudio: "你在自己的工作室里，这里没有团队。运行npx @ruken/cli studios查看其他工作室。", noStudio: "你不能使用叫这个名字的工作室。运行npx @ruken/cli studios查看你的工作室。",
    noInvite: "没有来自这个工作室的邀请。运行npx @ruken/cli invites查看你的邀请。", noMember: "团队里没有叫这个名字的人，或者你不能在这里更改对方的权限。",
    badRole: "你邀请的人可以查看数据，或可以编辑。要让某人成为所有者，请到 ruken.io 设置。",
    numbersOnly: "你在这个工作室里只能查看数据。要更改内容，请找所有者。", ownerOnly: "你不能在这个工作室里这样做。请找所有者。",
  },
} satisfies StudiosWords;
