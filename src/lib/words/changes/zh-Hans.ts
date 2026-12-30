import type { ChangesWords } from "./shape.ts";

// The words of an Owner's OK: what someone who can edit a studio's games changed, and an Owner's yes to it.
const who = (name: string | null) => name ?? "有人";

export const words = {
  locale: "zh-Hans",
  /** Who changed it. Null is someone who left the team. */
  title: {
    page: (name: string | null, game: string) => `${who(name)}更改了《${game}》的页面`,
    first: (name: string | null, game: string) => `${who(name)}想把《${game}》提交审核`,
    /** Nobody asked, or an Owner sent it back already. */
    new: (game: string) => `《${game}》的新内容`,
    award: (name: string | null, award: string, game: string) => `${who(name)}为《${game}》写了“${award}”`,
    language: (name: string | null, language: string, game: string) => `${who(name)}为《${game}》添加了${language}`,
  },
  needs: "需要你批准，我们才会审核。",
  needsLine: "需要所有者批准，我们才会审核",
  look: "查看",
  page: {
    lede: "请仔细看一遍。你同意后，我们会先审核，然后玩家才会看到。",
    back: "你的游戏",
    yes: "同意，提交审核",
    busy: "正在提交",
    no: (name: string | null) => (name === null ? "退回" : `退回给${name}`),
    before: "更改前",
    nothing: "更改前（没有删掉内容）",
    change: (name: string | null) => (name === null ? "更改内容" : `${name}的更改`),
    empty: "还没有内容",
    pictures: (n: number) => `${n}张新图片`,
    clips: (n: number) => `${n}个新片段`,
    allPictures: "图片",
    allClips: "片段",
    noPicture: "不再有图片",
    tells: "上线后，你的关注者会收到通知。",
    files: "新的游戏文件",
    clip: (n: number) => `片段${n}`,
    see: (n: number) => `图片${n}`,
    banner: "横幅图片",
    colours: "颜色和标题字体",
    post: (title: string) => `动态：${title}`,
    getting: "这个片段还没准备好，暂时不能看。",
    deal: "请先同意制作者协议",
    failed: "没有提交成功。请检查Wi-Fi或移动数据，然后重试。",
  },
  sendBack: {
    title: (name: string | null) => (name === null ? "退回？" : `退回给${name}？`),
    line: (name: string | null) =>
      name === null
        ? "说明需要更改什么。你的团队会在这款游戏上看到。"
        : `告诉${name}需要更改什么。${name}会在工作室收件箱里看到。`,
    label: "需要更改什么？",
    letters: (n: number, most: number) => `${n}/${most}字`,
    yes: "退回",
    busy: "正在退回",
    done: (name: string | null) =>
      name === null ? "已退回。" : `已退回给${name}。${name}会在工作室收件箱里看到原因。`,
    /** In a team that sends no notes: for the Owner, and what whoever asked reads in place of one. */
    quiet: "这个团队不能发送备注。请直接告诉对方需要更改什么。",
    instead: "这个团队不能发送备注。请问所有者需要更改什么。",
  },
  sent: "已提交审核。我们会在工作室收件箱里通知你。",
  /** For whoever changed it, on the game. */
  mine: {
    ask: "请所有者批准",
    again: "重新申请",
    asked: "正在等待所有者批准。你仍然可以更改。",
    unasked: "玩家看到的仍是旧版本。改好后，请所有者批准。",
    by: (name: string) => `由${name}更改`,
    back: (name: string | null) => (name === null ? "所有者退回了它" : `${name}退回了它`),
    files: "游戏文件和它使用的网站由所有者添加。",
    checking: "Ruken正在审核。审核后你可以再次更改。",
    draftAsked: "正在等待所有者批准",
    awardAsked: "正在等待所有者批准。你仍然可以更改。",
    up: "玩家已经看到的内容，所有者可以移除。",
    unsent: "已保存。它和其他更改一起等待提交。请在工作室里这款游戏自己的页面上提交。",
    saved: "已保存。请在工作室里这款游戏自己的页面上，请所有者批准。",
  },
  inbox: {
    back: (name: string | null, what: string) => (name === null ? `${what}被退回了` : `${name}退回了${what}`),
    page: (game: string) => `《${game}》的页面`,
    award: (award: string) => `“${award}”`,
    language: (language: string, game: string) => `《${game}》的${language}`,
  },
  yourGames:
    "你可以在这里编辑：更改游戏页面、片段、动态、成就、语言和讨论，每次更改都由所有者批准。只有所有者可以添加游戏。",
  wrong: {
    owner: "只有所有者可以这样做。",
    checking: "Ruken正在审核。审核后你可以再次更改。",
    up: "玩家已经看到了。请让所有者移除。",
    changed: "在你查看时它有了更改。请重新查看。",
    why: "请说明需要更改什么。",
    long: "请控制在300字以内。",
    gone: "现在这里没有需要所有者批准的内容。",
    off: "所有者已把这款游戏从Ruken下架，所以现在只有所有者可以更改它。",
    left: "你不能再更改这款游戏了。",
    award: "请在工作室里查看它的内容，并从那里提交。",
    look: "你团队里的其他人也更改了这款游戏。请在工作室里查看这款游戏的新内容，并从那里提交。",
  },
  cli: {
    ok: (game: string) => `已把《${game}》提交审核。`,
    back: "已退回。",
    none: "这个工作室里没有需要所有者批准的内容。",
    ownStudio: "你在自己的工作室里，所以这里没有需要所有者批准的内容。",
  },
} satisfies ChangesWords;
