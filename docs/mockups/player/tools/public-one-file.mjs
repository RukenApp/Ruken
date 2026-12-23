// Builds public.html into one file that opens anywhere: fonts, words, pictures and the clip are all inside it.
//   node docs/mockups/player/tools/public-one-file.mjs <where to put it.html>
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';

const here = new URL('../', import.meta.url), text = (f) => readFileSync(new URL(f, here), 'utf8');
const TYPES = { '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.woff2': 'font/woff2' };
const inside = (f) => `data:${TYPES[extname(f)]};base64,${readFileSync(new URL(f, here)).toString('base64')}`;
const files = ['img/games/', 'img/public/'].flatMap((d) => readdirSync(new URL(d, here)).filter((n) => TYPES[extname(n)]).map((n) => d + n));
const script = (code) => `<script>${code.replaceAll('</script', '<\\/script')}</script>`;

const css = text('shared.css').replace(/url\("(fonts\/[^"]+)"\)/g, (_, f) => `url("${inside(f)}")`);
const page = text('public.html')
  .replace('<link rel="stylesheet" href="shared.css">', () => `<style>${css}</style>`)
  .replace(/<script src="([^"]+)"><\/script>/g, (_, f) => script(text(f)))
  .replace('</head>', () => script(`window.ONE_FILE = ${JSON.stringify(Object.fromEntries(files.map((f) => [f, inside(f)])))};`) + '\n</head>');
const left = page.match(/(?:src|href)="(?:shared|public|fonts|img)[^"$]*"/g)?.filter((x) => !x.includes('img/'));
if (left?.length) throw new Error(`still outside the file: ${left}`);
if (page.length > 8e6) throw new Error(`${(page.length / 1e6).toFixed(1)} MB, over 8`);
writeFileSync(process.argv[2], page);
console.log(`${process.argv[2]}: ${(page.length / 1e6).toFixed(1)} MB`);
