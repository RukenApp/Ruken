import type { GetHelpWordsShape } from "./shape.ts";

export const words = {
  locale: "zh-Hans",
  title: (maker: string) => `向${maker}求助`,
  hint: "对方的团队会看到。如果任何一方举报，Ruken工作人员也会看到。回复会发到你的收件箱。",
  topics: { wont_start: "游戏无法启动", save: "我的存档", other: "其他问题" },
  happened: "发生了什么？", pick: "选择问题类型", say: "说说发生了什么",
  send: (name: string) => `发送给${name}`, sending: "正在发送", retry: "重试",
  failed: "没有发送成功。请检查Wi‑Fi或移动数据，然后重试。",
  sent: (maker: string) => `已发送给${maker}`, sentHint: "回复会发到你的收件箱。", done: "完成",
  /** Under a question that nobody can write in any more. It doesn't say why, as that would tell where the other one lives. */
  shut: "这里不能再发送消息了。",
  thread: {
    title: "你的问题", hint: (maker: string) => `你和${maker}的团队能看到。如果任何一方举报，Ruken工作人员也会看到。`,
    hidden: "这条回复已被撤下。", hiddenMessage: "这条消息已被撤下。", checking: "我们正在审核这条消息。",
    sent: (maker: string) => `${maker}已收到。有回复时，我们会在你的收件箱里通知你。`,
    add: "补充", waiting: (maker: string) => `${maker}已经2天没有回复了。`,
    waitingHint: "你可以补充说明，或看看“帮助”。", help: "帮助", ask: "改问Ruken",
    fix: "问题解决了", reply: "回复", report: "举报这条回复",
    replyTo: (maker: string) => `回复${maker}`, addTo: "补充你的问题",
    write: "写在这里…", failed: "没有发送成功。你写的内容还在这里。",
    fixed: (maker: string) => `很高兴问题解决了。我们已经告诉${maker}。`,
    reopen: "我还需要帮助", loadFailed: "你的问题没有加载出来",
  },
  answer: {
    title: (player: string) => `${player}需要帮助`,
    hint: (player: string) => `${player}和你的团队能看到。如果任何一方举报，Ruken工作人员也会看到。你的回复会发到${player}的收件箱。`,
    details: (game: string, topic: string, time: string) => `${game} · ${topic} · ${time}`,
    write: (player: string) => `写给${player}`, sending: "正在发送…",
    failed: "没有发送成功。请检查Wi-Fi或移动数据，然后重试。",
    sent: (player: string) => `已发到${player}的收件箱。`,
    sentHint: (player: string) => `如果${player}回复，会显示在你的工作室收件箱里。`,
    back: "返回工作室收件箱", report: "举报这条消息",
  },
  report: {
    title: "它有什么问题？",
    reasons: { hateful: "恶意攻击或仇恨内容", scam: "索要我的密码或钱", spam: "垃圾信息", other: "其他问题" },
    note: "告诉我们哪里有问题（可以不填）", send: "提交举报", thanks: "谢谢你告诉我们",
    sent: "Ruken的工作人员会查看。你的问题会继续保留。",
    sentMaker: "Ruken的工作人员会查看。我们会在工作室收件箱里通知你。",
  },
  /** Under the line that says who sees the chat, while our AI checks messages. `harm` is for when it can't hide a scam: then only the harm is said. */
  checks: {
    all: "我们的AI会检查消息中是否有诈骗和对儿童的伤害。它可以隐藏这样的消息，之后Ruken工作人员会看到那条消息。",
    harm: "我们的AI会检查消息中是否有对儿童的伤害。它可以隐藏这样的消息，之后Ruken工作人员会看到那条消息。",
  },
} satisfies GetHelpWordsShape;
