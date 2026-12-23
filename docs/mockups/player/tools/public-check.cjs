// Checks public.html in a real browser and takes its pictures. Every page and state in #index, at four sizes: nothing
// wider than the screen or cut inside its box, every button and link big enough, text easy to read on what's behind it,
// every link going somewhere, no broken picture and no error.
// ONLY=home,paid checks just those pages; SHOTS=844x390 takes the pictures at other sizes.
//   NODE_PATH=<folder holding playwright-core> node docs/mockups/player/tools/public-check.cjs [folder for pictures] [page.html]
const { chromium } = require('playwright-core');
const fs = require('fs'), path = require('path');
const OUT = process.argv[2], PAGE = path.resolve(process.argv[3] || path.join(__dirname, '../public.html'));
const SIZES = [[1440, 900], [820, 1180], [360, 640], [844, 390]], SHOTS = (process.env.SHOTS || '1440x900,360x640').split(',');
const EXTRA = ['home.pad', 'home.pad.padhelp', 'home.menu', 'home.menu.more', 'home.more', 'games', 'index', 'answer.github', 'answer.record-screen', 'answer.how-the-feed-works', 'post.friends', 'post.studio', 'post.pictures', 'kind.cute', 'nowhere'];

const look = () => {
  const bad = [], seen = (el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && el.checkVisibility(); };
  const name = (el) => `${el.tagName.toLowerCase()}.${el.className?.baseVal ?? el.className} "${(el.textContent || '').trim().slice(0, 40)}"`;
  const W = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > W) bad.push(`page is ${document.documentElement.scrollWidth} wide in ${W}`);
  const rgb = (c) => (c.match(/[\d.]+/g) || []).map(Number), lum = ([r, g, b]) => { const f = (v) => ((v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('svg, script, style') || !seen(el)) continue;
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    if (!el.closest('.scr2, .pfig') && (r.right > W + 1 || r.left < -1)) bad.push(`off the side: ${name(el)}`);
    if (['hidden', 'clip', 'visible'].includes(s.overflowX) && el.scrollWidth > el.clientWidth + 1 && el.clientWidth && s.display !== 'inline' && !el.closest('.scr2, .pfig, .barx') && !el.matches('.padq')) bad.push(`cut or spilling: ${name(el)} ${el.scrollWidth}>${el.clientWidth}`);
    if (el.matches('a, button, input, summary, [role=switch]') && !el.closest('.mock, .gal, .idx') && s.pointerEvents !== 'none' && (r.height < 47.5 || r.width < 40)) bad.push(`small target ${Math.round(r.width)}x${Math.round(r.height)}: ${name(el)}`);
    if (el.matches('img') && el.complete && !el.naturalWidth) bad.push(`broken picture ${el.src.slice(-50)}`);
    if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) {
      let b = el, bg = null; while (b) { const c = rgb(getComputedStyle(b).backgroundColor); if (c.length === 3 || c[3] > .85) { bg = c; break; } b = b.parentElement; }
      const a = lum(rgb(s.color)), z = lum(bg || [17, 47, 44]), k = (Math.max(a, z) + .05) / (Math.min(a, z) + .05), big = parseFloat(s.fontSize) >= 24;
      if (k < (big ? 3 : 4.5)) bad.push(`hard to read ${k.toFixed(2)}: ${name(el)}`);
      if (parseFloat(s.fontSize) < 12.5) bad.push(`tiny words ${s.fontSize}: ${name(el)}`);
    }
  }
  const said = [...document.querySelectorAll('main *, #over *, #padhelp *')].filter((el) => seen(el) && !el.closest('svg, .scr2') && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((el) => [el, el.getBoundingClientRect(), el.closest('#over, #padhelp')]);
  said.forEach(([a, r, top], n) => said.slice(n + 1).forEach(([b, q, over]) => { if (top === over && !a.contains(b) && Math.min(r.right, q.right) - Math.max(r.left, q.left) > 3 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 6 && getComputedStyle(a).display !== 'inline' && getComputedStyle(b).display !== 'inline') bad.push(`words on words: ${name(a)} and ${name(b)}`); }));
  const links = [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href').slice(1));
  return { bad: [...new Set(bad)], links, files: [...document.querySelectorAll('a[data-out]')].map((a) => a.getAttribute('href')), h1: document.querySelector('h1')?.textContent };
};

(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  const first = await b.newPage(); await first.goto('file://' + PAGE); const index = await first.evaluate(() => INDEX.flatMap(([, l]) => l.map(([to]) => to))); await first.close();
  const only = process.env.ONLY?.split(','), all = [...new Set([...index, ...EXTRA])].filter((x) => !only || only.some((o) => x === o || x.startsWith(o + '.'))), jobs = SIZES.flatMap(([w, h]) => [0, 1].map((half) => [w, h, all.filter((_, n) => n % 2 === half)]));
  let wrong = 0; const links = new Set(), files = new Set();
  const run = async ([w, h, list]) => { const cx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' }), pg = await cx.newPage();
    const say = (hash, text) => { wrong++; console.log(`${w}x${h} #${hash}: ${text}`); }; let hash = '';
    pg.on('pageerror', (e) => say(hash, 'error ' + e.message)); pg.on('console', (m) => m.type() === 'error' && say(hash, 'console ' + m.text()));
    await pg.goto('file://' + PAGE + '?bare=1');
    for (hash of list) { await pg.evaluate((x) => { location.hash = x; }, hash); await pg.waitForTimeout(60);
      await pg.evaluate(() => Promise.all([...document.images].map((im) => { im.loading = 'eager'; return im.complete || new Promise((r) => { im.onload = im.onerror = r; }); })));
      const { bad, links: ls, files: fs2, h1 } = await pg.evaluate(look); bad.forEach((t) => say(hash, t)); ls.forEach((x) => links.add(x)); fs2.forEach((x) => files.add(x));
      if (hash !== 'missing' && hash !== 'nowhere' && /can’t find|can't find/.test(h1 || '')) say(hash, 'goes to the not-found page');
      const size = `${w}x${h}`; if (OUT && (SHOTS.includes(size) || hash.startsWith('home') && !/more|menu/.test(hash))) await pg.screenshot({ path: path.join(OUT, `${hash}-${size}.png`), fullPage: !/menu|more|notice|lang|signin|padhelp|playing/.test(hash) }); }
    await cx.close(); };
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await run(jobs.shift()); }));
  const pg = await b.newPage(); await pg.goto('file://' + PAGE);
  for (const x of links) { await pg.evaluate((y) => { location.hash = y; }, x); await pg.waitForTimeout(10); const h1 = await pg.evaluate(() => document.querySelector('h1')?.textContent || ''); if (x !== 'missing' && /can't find|couldn't find/.test(h1)) { wrong++; console.log(`#${x} goes nowhere`); } }
  for (const f of files) if (!/^(http|#)/.test(f) && !fs.existsSync(path.join(__dirname, '..', f.split('#')[0]))) { wrong++; console.log(`${f} isn't there`); }
  await b.close(); console.log(`${all.length} pages and states at ${SIZES.length} sizes, ${links.size} links inside, ${files.size} links out: ${wrong ? wrong + ' things to fix' : 'all good'}`); process.exitCode = wrong ? 1 : 0;
})();
