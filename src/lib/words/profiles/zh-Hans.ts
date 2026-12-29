import type { ProfileWords } from "./shape.ts";

export const words = {
  /** Stands in for a name that is hidden. Everybody has one. */
  standIn: (n: number) => `玩家${n}`,
  makerPage: {
    edit: "编辑页面", more: "更多", links: "链接", games: "游戏", gameCount: () => "游戏", team: "团队", elsewhere: "其他平台", share: "分享这个页面",
    kinds: { label: "显示的身份", member: "用户", maker: "制作者", creator: "创作者" }, play: (game: string) => `玩《${game}》`,
    gone: "找不到这个页面", moved: "它已移走，或已被撤下。", back: "回到推荐",
    gameOn: (site: string) => `${site}上的游戏`,
    title: "请给链接起个名字。", titleLong: "链接的名字最多60个字符。",
    addressLong: "这个地址太长了。", https: "链接要以https://开头",
    limit: "最多可以有30个链接。", kind: "请选择链接类型。",
    unknown: "我们还没有这个网站的图标。请把它添加为普通链接。",
    sections: "每个板块只能选一次。",
    photoType: "照片必须是JPEG、PNG或WebP图片。",
    photoLarge: (size: string) => `这张照片有${size} MB。照片最大5 MB。`,
    photoBad: "这个文件好像不是图片。请保存为JPEG或PNG，然后重试。",
    taken: "已经有人用了。请换一个。", address: "请使用3到30个字母、数字、点或连字符。",
    name: "请使用1到40个字符。", line: "最多100个字符。", theme: "请选择这里显示的颜色。",
    confirm: "请输入你页面的地址。", missing: "找不到这个链接。",
    sites: { steam: "Steam", itch: "itch.io", google: "Google Play", apple: "App Store", epic: "Epic Games", gog: "GOG" },
  },
  pageEditor: {
    title: "你的页面", back: "返回", save: "保存", saving: "正在保存…", next: "下一步",
    failed: "没能保存。请重试。", see: "查看你的页面",
    opened: (count: number) => `已被打开${count}次。`,
    rooms: { banner: "横幅", sections: "板块", address: "地址", name: "名字", about: "关于你", photo: "照片", colours: "颜色", links: "链接" },
    use: "使用这个", takeOff: "移除横幅", saved: "已保存",
    sections: { links: "链接", activity: "好友能看到什么", reposts: "转发", reviews: "评价", games: "游戏" },
    questions: {
      banner: "为你的页面选一张横幅", sections: "你的页面上放什么？",
      address: "选择你页面的地址", name: "你的页面怎么称呼你？", about: "用一句话介绍自己",
      photo: "为你的页面添加照片", colours: "选择你页面的颜色", "take-down": "撤下你的页面？",
    },
    address: (handle: string) => `ruken.io/@${handle}`,
    fanLink: "你的“带来粉丝”链接会随地址一起改变。旧链接会失效，如果别人用了你的旧地址，带来的粉丝会算在对方名下。所以请分享你的新链接。",
    photo: "选择照片", another: "换一张照片", original: "Ruken", theme: (id: number) => `和田配色${id}`,
    previous: "上一组颜色", more: "更多颜色",
    range: (from: number, to: number, total: number) => `第${from}–${to}组，共${total}组`,
    add: "添加链接", change: "更改", hide: "隐藏", show: "显示", up: "上移", down: "下移", remove: "移除",
    what: "链接上写什么？", where: "链接到哪里？", label: "链接名字", kind: "链接类型",
    kinds: { link: "普通链接", game_elsewhere: "其他平台上的游戏", social: "小图标，用于YouTube、Discord等" },
    takeDown: "撤下", putBack: "重新公开", unlisted: "你的页面已撤下。",
    confirm: (handle: string) => `你的游戏不会下架。请输入@${handle}来撤下你的页面。`,
  },
  // A name or a line of theirs that we hid. They can pick a new one at once.
  hid: {
    waits: { row: "已隐藏，等待人工查看", name: "我们隐藏了你的名字，等待人工查看。你现在就可以换一个新名字。", line: "我们隐藏了你的介绍，等待人工查看。你现在就可以写一句新的。" },
    down: { row: "已撤下", name: "我们撤下了你的名字。你现在就可以换一个新名字。", line: "我们撤下了你的介绍。你现在就可以写一句新的。" },
  },
  checks: {
    held: "正在审核", note: "在人工查看之前，玩家看不到它。你现在就可以换一张。",
    refused: { photo: "你的新图片不能使用", banner: "你的新横幅不能使用" },
    keeps: { photo: "会保留你的旧图片。", banner: "会保留你的旧横幅。" },
    another: { photo: "换一张图片", banner: "换一张横幅" },
    link: "这个链接不能使用",
    linkReasons: {
      sexual: "它指向裸露或性内容。", violence: "它指向过于血腥的内容。", hateful: "它指向恶意攻击或仇恨内容。",
      copied: "它冒充他人。", unsafe: "那个网站不安全。", scam: "它是诈骗，或索要密码。",
      other: "它指向我们不允许的内容。",
    },
    pictureReasons: {
      sexual: "它含有裸露或性内容。", violence: "它过于血腥。", hateful: "它含有恶意攻击或仇恨内容。",
      copied: "它是别人的作品。", unsafe: "它对玩家不安全。", scam: "它看起来像诈骗。",
      other: "它含有我们不允许的内容。",
    },
  },
  // Said to a page's owner while Ruken has it down. The keys are the reasons staff can give.
  takenDown: {
    title: "Ruken撤下了你的页面", line: "其他人都看不到你的页面。",
    reasons: {
      sexual: "它不适合儿童。", hateful: "它含有恶意攻击或仇恨内容。", copied: "它冒充他人。",
      scam: "有链接指向不良网站。", other: "它含有我们不允许的内容。",
    },
  },
  pageReport: {
    title: "举报这个页面", withdraw: "撤回", change: "更改举报",
    reasons: { sexual: "不适合儿童", hateful: "恶意攻击或仇恨内容",
      copied: "冒充他人", scam: "有链接指向不良网站" },
    failed: "你的举报没有加载出来。", kept: "没能撤回你的举报。",
  },
} satisfies ProfileWords;
