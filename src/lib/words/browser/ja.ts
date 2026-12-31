import type { BrowserWords } from "./shape.ts";

export const words = {
  needs: (name: string) => `「${name}」はこのブラウザでは動きません`,
  how: "ほとんどのパソコンで、最新のChromeかEdgeを使えば動きます。そちらでRukenを開いて遊んでください。",
  pad: (name: string) => `「${name}」にはゲームパッドが必要です`,
  connect: "ゲームパッドをつないで、どれかボタンを押してください。ゲームが自動で始まります。",
  computer: "パソコンでRukenを開けば、キーボードとマウスでも遊べます。",
  anyway: "このまま遊ぶ",
} satisfies BrowserWords;
