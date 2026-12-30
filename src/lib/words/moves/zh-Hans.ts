import type { MovesWords } from "./shape.ts";

// The words of moving a game someone already has into a studio of theirs.
export const words = {
  locale: "zh-Hans",
  title: "把游戏移到工作室",
  back: "你的游戏",
  /** The way there, on Your games: from their own, and from a studio. */
  row: "把游戏移到工作室",
  bring: "把你的一款游戏移到这里",
  line: "玩家的存档会保留，游戏的评价和关注者也会保留。已上线的游戏会继续在线。",
  which: "哪款游戏？",
  where: "哪个工作室？",
  what: "会有哪些变化",
  changes: {
    owners:
      "工作室的所有者可以更改游戏的一切，也能看到玩家发给你的问题。团队其他成员可以查看它的数据，有编辑权限的人可以更改它的页面。",
    page: "游戏页面会显示它由工作室制作。关注你的人仍然关注你，你在讨论里写的内容会保留你的名字。你拉黑的人在这款游戏里不再被拉黑。",
    history:
      "历史记录会一起移过去，所以所有者和有编辑权限的人能看到更改了什么、由谁更改。你自己游戏的密钥不能再操作它，工作室的密钥可以。",
    github: "如果它的文件来自GitHub，请先在工作室里连接GitHub，再提交新文件。",
  },
  go: "移动",
  busy: "正在移动",
  ask: (game: string, studio: string) => `把《${game}》移到${studio}？`,
  askLine: "从那时起它就属于工作室。你无法把它移回来。",
  keep: "留在原处",
  moved: "已移动。游戏现在在这里了。",
  /** Why a game stays where it is, under its name. */
  stays: {
    waiting: "我们正在审核。审核完成后你就可以移动它。",
    down: "Ruken已把它下架，所以不能移动。",
    money: "它已经有收入，我们目前还不能移动这样的游戏。",
  },
  noGames: "你没有可以移动的游戏。",
  noStudio: "你需要先有工作室。创建一个，然后回到这里。",
  start: "创建新工作室",
} satisfies MovesWords;
