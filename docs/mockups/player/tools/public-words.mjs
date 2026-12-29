// The words public.html shows without changing one of them: the long reads, Help, the cookie notice and the maker
// agreement, taken from the app's own words files. Run it again when those change:
//   node docs/mockups/player/tools/public-words.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { words as app } from '../../../../src/lib/words/en.ts';
import { words as site } from '../../../../src/lib/words/site/en.ts';
import { words as legal } from '../../../../src/lib/words/legal/en.ts';
import { words as help } from '../../../../src/lib/words/help/en.ts';
import { words as maker } from '../../../../src/lib/words/maker/en.ts';
import { byTopic, changed, featured } from '../../../../src/features/pages/help/articles.ts';
import { COOKIES_CHANGED, PRIVACY_CHANGED, TERMS_CHANGED } from '../../../../src/features/pages/changed.ts';

// long-read.ts reaches a screen through the play feature; only its words are wanted, so screens load as nothing.
registerHooks({ load: (url, context, next) => url.endsWith('.svelte') ? { format: 'module', source: 'export default 0', shortCircuit: true } : next(url, context) });
const { cookieParts, privacyParts, termsSections } = await import('../../../../src/features/pages/long-read.ts');

const { sentBackSays } = await import('../../../../src/features/checks/send-back.ts');

const day = (at) => new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(at));
const agreement = readFileSync(new URL('../../../../src/features/games/library/maker-agreement-v4.txt', import.meta.url), 'utf8').trim().split('\n');
const reasons = JSON.parse(readFileSync(new URL('../../../../src/features/checks/library/send-back-reasons.json', import.meta.url), 'utf8')).map(({ parts: [part], code }) => ({ code, maker: sentBackSays('game', part, code) }));

const W = {
  site: { short: site.longRead.shortVersion, on: site.longRead.onThisPage, closing: site.foot.closing },
  terms: { title: legal.terms.title, changed: site.longRead.changed(day(TERMS_CHANGED)), draft: legal.terms.draft, intro: legal.terms.intro, short: legal.terms.short, parts: termsSections(legal) },
  privacy: { title: legal.privacy.title, changed: site.longRead.changed(day(PRIVACY_CHANGED)), draft: legal.privacy.draft, short: legal.privacy.short, parts: privacyParts(legal) },
  cookies: { title: legal.cookiePage.title, changed: site.longRead.changed(day(COOKIES_CHANGED)), short: legal.cookiePage.short, parts: cookieParts(legal),
    working: legal.cookiePage.working, breaks: legal.cookiePage.breaks, likes: legal.cookiePage.likes, saved: legal.cookiePage.saved },
  agreement: { title: maker.studio.deal, lines: agreement },
  notice: app.cookies, missing: app.notFound, language: app.languageCard,
  help: { ...help, changed: undefined, dates: Object.fromEntries(Object.entries(changed).map(([id, at]) => [id, help.changed(day(at))])), byTopic, featured },
  reasons,
};
writeFileSync(new URL('../public-words.js', import.meta.url), `/* Built by tools/public-words.mjs from the app's words files. Run it again; don't edit. */\nconst W = ${JSON.stringify(W, null, 1)};\n`);
console.log('words written');
