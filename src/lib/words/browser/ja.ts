import type { BrowserWords } from "./shape.ts";

export const words = {
  needs: (name: string) => `「${name}」はこのブラウザでは動きません`,
  how: "ほとんどのパソコンで、最新のChromeかEdgeを使えば動きます。そちらでRukenを開いて遊んでください。",
} satisfies BrowserWords;
