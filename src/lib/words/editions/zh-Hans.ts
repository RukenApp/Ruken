import type { EditionWords } from "./shape.ts";

// Every word about the versions players pick from: the game's page, Studio and what is said when something is wrong.
export const words = {
  /** On the game's page. */
  pick: {
    title: "玩哪个版本？", everyone: "适合所有人", usual: "普通版", line: (game: string) => `大多数人玩的《${game}》。`, play: "开始玩",
  },
  card: {
    title: "供玩家选择的版本", everyone: "适合所有人", these: "这些文件", its: "它自己的文件", noFiles: "还没有文件",
    from: (branch: string) => `分支${branch}`, main: "主分支", adults: "仅限成年人", all: "适合所有人",
    ages: (name: string) => `${name}：单独回答年龄问题`, must: "结果必须是18+", says: (age: string) => `结果是${age}`,
    answer: "回答", change: "更改", changeOf: (name: string) => `更改${name}`, add: "添加版本",
    line: "版本数量由你决定，每个版本都有自己的名字和文件。玩家可以选择玩哪个。仅限成年人的版本只会显示给" +
      "已验证年龄的人，也只有年满18岁的制作者才能提交。每个版本上线前，我们的团队都会查看。" +
      "所有版本共用同样的片段和图片，所以请确保它们适合所有人。",
    failed: "你的其他版本没有加载出来。请过一分钟再试。",
  },
  add: {
    title: "添加版本", name: "它叫什么？", nameHint: "例如：无删减版。",
    line: "用几个字说说有什么不同？", lineHint: "玩家选择时会看到。例如：血更多，头目更吓人。",
    who: "适合谁玩？", everyone: "所有人", everyoneLine: "根据你的回答，适合玩的人都可以选。",
    adults: "仅限成年人", adultsLine: "只有已验证年满18岁的人才能看到。",
    young: "只有年满18岁的制作者才能添加成年人版本。", go: "添加",
  },
  page: {
    words: "名字和介绍", files: "它的文件", filesNone: "选择文件从哪里来。", get: "获取这些文件", getting: "正在获取…", got: "我们已拿到它的文件。",
    ages: "里面有什么内容", agesNone: "告诉我们里面有什么内容，我们会算出适合的年龄。", save: "保存", saved: "已保存。",
    send: "提交审核", sending: "正在提交…", again: "重新提交", play: "试一试",
    left: "提交前还需要", needs: { files: "添加它的文件。", ages: "说明里面有什么内容。", live: "先让你的游戏在Ruken上线。" },
    waiting: "我们的团队正在查看", waitingLine: "每个版本上线前，我们的团队都会查看。如果你现在更改它，请重新提交。",
    waitingAdults: "每个18+版本上线前，我们的团队都会查看。只有已验证年龄的成年人才能玩这个版本。",
    live: "已上线", liveLine: "玩家现在可以选择它。", newer: "你更改了它。在你提交并得到我们同意之前，玩家玩的仍是原来的版本。",
    draft: "还没有提交", sentBack: "已退回", sent: (days: string) => `${days}提交`, since: (days: string) => `${days}对玩家开放`,
    off: "删除", ask: (name: string) => `删除${name}？`, askLine: "它的文件会被删除，谁也不能再玩。此操作无法撤销。",
    keep: "保留", failed: "没有保存成功。请重试。", back: "版本", from: (where: string) => `来自${where}`,
  },
  wrong: {
    name: "请输入3到40个字的名字。", same: "你已经有同名的版本了。请换一个名字。",
    line: "请说明有什么不同，最多60个字。", who: "请说明它适合谁玩。",
    fixed: "玩家已经在玩这个版本，所以适合的人群不能更改。请另外添加一个版本。",
    adult: "只有年满18岁的制作者才能有成年人版本。",
    young: "这个版本仅限成年人，所以结果必须是18+。你的结果年龄更低。请把它改成适合所有人的版本，或更改你的回答。",
    old: "结果是18+，而这个版本适合所有人。请另外添加一个成年人版本。",
    files: "请先添加它的文件。", ages: "请先说明里面有什么内容。", live: "你的游戏在Ruken上线后，你才能提交它。",
    sites: "你的游戏使用的网站有变化。请重新获取这个版本的文件，然后提交。",
    nothing: "它和玩家现在玩的一样。请先做些更改。", missing: "找不到这个版本。", many: "已经有20个版本了。请先删除一个。",
    invalid: "操作没有成功。请重试。",
  },
} satisfies EditionWords;
