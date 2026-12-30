import { agoIn } from "../relative-time.ts";
import type { VersionWords } from "./shape.ts";

// Every word a maker reads about sending a .zip and about the versions of a game. How long ago comes in as whole days.
// A `label` is a version's number, such as 1.3.
const connection = "请检查Wi-Fi或移动数据，然后重试。";
const didntSend = `没有提交成功。${connection}`;
const span = (days: number) =>
  days < 7
    ? `${days}天`
    : days < 30
      ? `${Math.floor(days / 7)}周`
      : days < 365
        ? `${Math.floor(days / 30)}个月`
        : `${Math.floor(days / 365)}年`;
const ago = (days: number) => (days < 1 ? "今天" : `${span(days)}前`);

export const words = {
  ago,
  zip: {
    computer: "在我的电脑上",
    hint: "拖入一个.zip，里面要有index.html。",
    limit: "最大500 MB。它必须能在浏览器里启动。",
    pick: "选择.zip",
    drop: "或拖放到这里",
    sending: (name: string) => `正在上传${name}`,
    progress: (sent: string, all: string) => `已上传${sent}/${all}`,
    opening: "正在打开…",
    stop: "停止",
    done: "已上传。游戏可以启动。",
    change: "更改",
    another: "换一个",
    retry: "重试",
    failed: "没有上传成功",
    failedLine: connection,
    big: (size: string) => `这个文件有${size}`,
    bigLine: "游戏最大500 MB。请缩小后重新选择。",
    refused: "这个.zip不能使用",
    noIndex: "里面没有index.html。请把index.html放在.zip的最上层文件夹里，然后重新选择。",
    notZip: "请选择以.zip结尾的文件。",
    broken: "我们无法打开这个.zip。请重新制作，然后重新选择。",
    locked: "这个.zip有密码。请制作一个没有密码的，然后重新选择。",
    link: (path: string) => `${path}是指向另一个文件的链接。请把文件本身放进.zip，然后重新选择。`,
    lfs: (path: string) => `${path}是用Git LFS存储的，所以文件本身不在.zip里。请把文件放进去，然后重新选择。`,
    expired: "上传时间太长了。请重新选择.zip。",
  },
  send: {
    title: "新版本",
    line: "提交你的最新文件。在我们审核新版本之前，玩家玩到的仍是现在的版本。",
    have: "玩家正在玩",
    newest: (label: string) => `GitHub上的最新文件，将成为${label}版`,
    ago: agoIn("zh-Hans", "刚刚"),
    noGit: (label: string) => `没有连接GitHub。拖入一个.zip，里面要有index.html。它将成为${label}版。`,
    git: "GitHub现在没有响应。你仍然可以提交最新文件。",
    post: "发布到最新动态",
    postLine: "上线后，你的游戏页面会显示：",
    change: "修改文字",
    postTitle: "标题",
    body: "有什么新内容",
    letters: (n: number, of: number) => `${n}/${of}字。`,
    send: "提交审核",
    sending: "正在提交…",
    retry: "重试",
    failed: didntSend,
    needZip: "请先选择含有最新文件的.zip。",
  },
  list: {
    title: "版本",
    line: "你提交过的每个版本。可以试玩、提交，或一键回到旧版本。",
    send: "提交最新版本",
    tile: (label: string) => `玩家正在玩${label}版`,
    tileNone: "提交新版本，或回到旧版本",
    named: (label: string, name: string) => `${label}版 · “${name}”`,
    first: (label: string) => `${label}版 · 第一个版本`,
    live: "已上线",
    waiting: "等待审核",
    waits: (days: number) => `${ago(days)}提交 · 等待审核`,
    has: (days: number, size: string) =>
      days < 1 ? `玩家正在玩 · 从今天开始 · ${size}` : `玩家已经玩了${span(days)} · ${size}`,
    before: (days: number, size: string) => `${ago(days)} · ${size}`,
    unused: (days: number, size: string) => `${ago(days)}提交 · 玩家从未玩过 · ${size}`,
    sentBack: (days: number) => `${ago(days)}退回`,
    again: "重新提交",
    try: "试玩",
    back: "回到这个版本",
    forward: "前进到这个版本",
    one: "提交新版本后，旧版本会显示在这里，你可以随时回到它。",
    note: "回到旧版本后，存档仍然可用。每个版本会保留一年。",
    askBack: (label: string) => `回到${label}版？`,
    askForward: (label: string) => `前进到${label}版？`,
    ask: (label: string, from: string, back: boolean) =>
      `玩家会马上玩到${label}版。它以前通过了审核，所以不用等我们。你可以随时再${back ? "前进" : "回"}到${from}版。`,
    yesBack: (label: string) => `回到${label}版`,
    yesForward: (label: string) => `前进到${label}版`,
    keep: (label: string) => `保留${label}版`,
    now: (label: string) => `玩家又能玩到${label}版了。`,
    failedBack: (label: string) => `没能回到旧版本。玩家仍在玩${label}版。`,
    failedForward: (label: string) => `没能前进到新版本。玩家仍在玩${label}版。`,
  },
  notReady: "没有审核，玩家不能再玩到那个版本。请把它的文件作为新版本提交。",
} satisfies VersionWords;
