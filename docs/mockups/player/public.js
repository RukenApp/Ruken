/* The public pages (public.html). The games come first: one line each, so a real picture or a new name is one change. */

// Ruken's own 8 games. The names are working titles and the pictures are placeholders. When a game is made, put its
// picture in img/games/ and change its line here. All 8 are always free, with no account.
const own = (id, name, type, line, how, kinds, wide = `img/games/${id}-wide.svg`, tall = `img/games/${id}-tall.svg`) => ({ id, name, type, line, how, kinds, wide, tall, own: true });
const OWN = [
  own('dust-bunny', 'Dust Bunny', 'Incremental', 'A tiny vacuum, 30 seconds and a very dusty house.', 'A tiny vacuum cleans for 30 seconds and buys upgrades. It grows from under the sofa to the whole house.', ['Cute', 'Cozy']),
  own('night-market', 'Night Market', 'Merge', 'Combine snacks and serve the queue before it leaves.', 'Combine snacks into better ones, and serve the queue before it leaves.', ['Puzzle', 'Cute']),
  own('who-lives-where', 'Who Lives Where', 'Daily logic puzzle', 'Read the clues, put everyone in the right home. One a day.', 'Put neighbours in the right flats from their clues. One a day.', ['Puzzle', 'Story']),
  own('rooftop-golf', 'Rooftop Golf', 'Sports', 'Putt across city rooftops. A new hole every day.', 'Pull back and putt across city rooftops. A new hole every day.', ['Sports', 'Short levels']),
  own('one-more-lap', 'One More Lap', 'Racing', 'Hold to drift, let go to straighten, beat your best lap.', 'Hold to drift, let go to straighten, and race your own best lap.', ['Racing', 'Short levels']),
  own('still-water', 'Still Water', 'Cozy fishing', 'Cast, wait for the bite and fill a book of odd fish.', 'Cast, feel the bite, and fill a book of odd fish.', ['Cozy']),
  own('lamplighter', 'Lamplighter', 'Survival', 'Just keep moving. Your lantern fights the dark.', 'Moving is all you do. Your lantern fights the dark, for 5 minutes.', ['Scary', 'Hard']),
  own('soup-of-the-day', 'Soup of the Day', 'Card roguelike', 'Play cards into the pot and win over fussy guests.', 'Play ingredient cards into a pot, chain flavours, and win over fussier guests.', ['Cards', 'Funny']),
];
// The one game that is out on ruken.io today, by a maker, with its real clip, pictures and words.
const FLOOR = { id: 'floor-fifty', name: 'Floor Fifty', maker: 'mcthaydt', line: 'Bounce higher, race together.', kinds: [], wide: 'img/public/floor-fifty.jpg', clip: 'img/public/floor-fifty.mp4',
  stills: [['img/public/floor-fifty-city.jpg', 'A race up over the city'], ['img/public/floor-fifty-snow.jpg', 'A gate in the snow'], ['img/public/floor-fifty-moon.jpg', 'A combo under the moon']],
  why: 'Bounce up 20 floors before the others do. It makes sense in seconds, and losing makes you want another go.' };

const POSTS = [
  { id: 'friends', on: 'December 21, 2026', title: 'Your own page, and friends', line: 'Follow someone who follows you back and you’re friends.',
    text: ['Everyone on Ruken now has a page, with your name, a picture and one line about you. If you’re under 18, only friends can see it. You can take yours down any time.', 'Follow someone who follows you back and you’re friends. Friends can send each other games, and see what you’re playing. You can turn that off in Settings.', 'You can mute, restrict or block anyone. We never tell them.'] },
  { id: 'open', on: 'December 20, 2026', title: 'Ruken is open', line: 'Quick, fun games in your browser, and a person plays every one before it goes out.', pic: 'img/public/floor-fifty.jpg', alt: 'Floor Fifty: racers bouncing up platforms over a city at dusk',
    text: ['Ruken is open at ruken.io. It’s a place to find quick, fun games and play them right in your browser, on your phone, tablet or computer.', 'A person plays every game before it goes out. There are no ads, and there’s nothing to download.', 'The first game is Floor Fifty. Bounce higher, race together.', 'Joining is free in the public beta, and we don’t ask for a card. From launch it’s $9.99 a month. You won’t be charged unless you add a payment method.'] },
  { id: 'studio', on: 'December 20, 2026', title: 'Send your game in from Studio', line: 'Add your game step by step, try it, then send it for a check.',
    text: ['Makers can now send a game in from Studio. It asks one thing at a time: your game’s name, its files on GitHub, clips of it being played, and what’s in it.', 'You can try your game first, then press Send for a check. Nothing goes out until a person has played it. If something needs fixing, the note says what.'], more: ['Read the maker guide', 'answer.get-your-game-on-ruken'] },
];

const LANGS = [['English', 'English'], ['Español', 'Spanish'], ['Português', 'Portuguese'], ['Français', 'French'], ['Deutsch', 'German'], ['日本語', 'Japanese'], ['Italiano', 'Italian'], ['Bahasa Indonesia', 'Indonesian'], ['Tiếng Việt', 'Vietnamese'], ['Türkçe', 'Turkish'], ['Polski', 'Polish'], ['Filipino', 'Filipino'], ['한국어', 'Korean'], ['العربية', 'Arabic'], ['हिन्दी', 'Hindi'], ['Nederlands', 'Dutch'], ['Kiswahili', 'Swahili'], ['ไทย', 'Thai']];

/* Small pieces. */
let st = new Set(), page = 'home', arg = '', later = false;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const i = (name, cls = '') => icon(name, cls);
const slug = (s) => s.toLowerCase().replace(/\W+/g, '-');
const home = () => (later ? 'home.later' : 'home');
const go = (hash, label) => `<a class="go" href="#${hash}">${label}${i('next')}</a>`;
const out = (href, label, cls = 'go') => `<a class="${cls}" href="${href}" data-out>${label}${cls === 'go' ? i('next') : ''}</a>`;
// The app writes a straight apostrophe everywhere. The one-file copy carries its pictures inside it.
const plain = (html) => html.replaceAll('’', "'").replace(/img\/(?:games|public)\/[\w.-]+/g, (f) => window.ONE_FILE?.[f] || f);
const gal = (text) => `<span class="gal">${text}</span>`;
const PLACE = 'Placeholder art, games still being made';
// Said wherever the pages say what AI does: src/lib/server/root.ts turns it off on ruken.io.
const AI_OFF = 'AI checking isn’t switched on yet. Today a person sees every game sent in.';
// Words the owner still has to say yes to sit between [[ and ]], and show marked.
const mk = (s) => esc(s).replace(/\[\[(.+?)\]\]/g, '<mark class="chg">$1</mark>');
// Explore is the feed, which a visitor can already watch. The one-file copy opens the real one.
const explore = (cls, inside) => `<a class="${cls}" href="feed-a-reels.html" data-out data-live="https://ruken.io/feed">${inside}</a>`;
const COMPASS = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="m16 8-2.4 5.6L8 16l2.4-5.6z"/></svg>';
const kindsNow = () => [...new Set(OWN.flatMap((g) => g.kinds))].sort();
const chips = (on) => `<nav class="chips" aria-label="Kinds of games"><a class="chip" href="#home.later.wall"${on ? '' : ' aria-current="page"'}>All</a>${kindsNow().map((k) => `<a class="chip" href="#kind.${slug(k)}"${on === slug(k) ? ' aria-current="page"' : ''}>${k}</a>`).join('')}</nav>`;
const tile = (g, { soon, where } = {}) => {
  const mark = soon ? '<span class="tag">Coming soon</span>' : g.own ? '<span class="tag free">Always free</span>' : '', by = where && g.own ? 'Made by Ruken. No sign-in needed.' : g.maker ? `by ${g.maker}` : '';
  const inside = `<span class="pic"><img class="art" src="${g.wide}" alt="" loading="lazy"></span>
    <span class="tx"><span class="top"><span class="nm">${g.name}</span>${soon ? '' : `<span class="pl">${i('play', 'fill')}</span>`}</span><span class="ln">${g.line}</span>${by ? `<span class="ln quiet">${by}</span>` : ''}<span class="mt">${mark}${g.kinds.length ? `<span class="kd">${g.kinds.join(', ')}</span>` : ''}</span></span>`;
  return soon ? `<div class="gm">${inside}</div>` : `<a class="gm" href="#${g.own ? 'playing.' + g.id : home() + '.signin'}" aria-label="Play ${g.name}. ${g.line}">${inside}</a>`;
};
const makerBtns = (pf) => `<div class="btns">${out('studio.html#home.signedout', 'Send your game in', `btn solid${pf ? ' pf' : ''}`)}<a class="btn line" href="#answer.get-your-game-on-ruken">Read the maker guide</a></div>`;

/* The frame every page sits in. */
const MORE = () => [
  ['Help', [['help', 'Help'], ['answer.get-your-game-on-ruken', 'Help for makers'], ['texts', 'Our texts'], ...(later ? [['apps', 'Get the apps']] : [])]],
  ['Ruken', [['about', 'About'], ['news', 'News'], ['press', 'Press kit']]],
  ['The small print', [['terms', 'Terms'], ['privacy', 'Privacy'], ['cookies', 'Cookies'], ['agreement', 'Maker agreement'], ['decide', 'How we decide']]],
];
const here = (hash) => { const [p, a] = hash.split('.'); return p === page && (['topic', 'answer', 'post'].includes(p) ? a === arg : true) ? ' aria-current="page"' : ''; };
const moreLinks = () => MORE().map(([h, links]) => `<div><b class="h">${h}</b>${links.map(([to, label]) => `<a href="#${to}"${here(to)}>${label}</a>`).join('')}</div>`).join('');
const MENU = () => [['home', home(), 'Home'], ['check', 'choose', 'How we choose'], ['code', 'makers', 'For makers']];
const menuRows = () => explore('mi', COMPASS + 'Explore') + MENU().map(([ic, to, label]) => `<a class="mi" href="#${to}"${here(to)}>${i(ic)}${label}</a>`).join('');
const joinCard = () => st.has('alpha') ? `<div class="joinc"><b>Invite only for now</b><p>We’re trying Ruken with a small group first. Got an invite? Open the link you were sent.</p>${out('sheets.html#signup.wl', 'Join the wait list', 'btn line')}${out('sheets.html#signin', 'Sign in', 'in2')}</div>` : `<div class="joinc"><b>Make a free account</b><p>Keep your saves on every device, save games for later and follow the makers you like.</p>${out('join.html#join.signedout', 'Join free', 'btn line')}${out('sheets.html#signin', 'Sign in', 'in2')}</div>`;
const lang = (cls, label = 'English') => `<button class="${cls}" onclick="state('lang', true)" aria-label="Language: English">${i('globe')}${label}</button>`;
const padBtn = `<button class="sq padq" onclick="state('padhelp', true)" aria-label="Gamepad help">${i('pad')}<b>?</b></button>`;
const frame = (inner) => `<div class="frame">
  <nav class="rail" aria-label="Main">
    <a class="mark" href="#${home()}" aria-label="Ruken, home">Ruken</a>${menuRows()}
    <button class="mi" aria-expanded="${st.has('more') && !st.has('menu')}" onclick="state('more', !st.has('more'))">${i('more', 'fill')}More<span class="end">${i('next', 'end')}</span></button>
    ${joinCard()}${lang('mi lang')}
  </nav>
  <div class="body">
    <header class="bar"><a class="mark" href="#${home()}" aria-label="Ruken, home">Ruken</a>${padBtn}${lang('sq', '')}${out('sheets.html#signin', 'Sign in', 'si')}<button class="sq" aria-expanded="${st.has('menu')}" aria-label="${st.has('menu') ? 'Close the menu' : 'Menu'}" onclick="state('menu', !st.has('menu'))">${st.has('menu') ? i('close') : '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>'}</button></header>
    <main id="main" tabindex="-1"><div class="in" style="display:grid;gap:inherit;">${inner}</div></main>
    <footer class="foot"><div class="in"><nav aria-label="Small print"><a href="#help">Help</a><a href="#terms">Terms</a><a href="#privacy">Privacy</a><a href="#cookies">Cookies</a></nav><p>${W.site.closing}</p></div></footer>
  </div></div>`;

/* Home and the ways to find a game. */
const cost = () => `<section><div class="rowh"><h2>What it costs</h2></div><div class="cost">
  ${st.has('alpha') ? '<div><small>Now, in the private beta</small><b>Free</b><p>Every game, once you’re in.</p></div>' : '<div><small>Now, in the public beta</small><b>Free</b><p>Every game, with a free account.</p></div>'}
  <div><small>From launch</small><b>$9.99 a month</b><p>Opens every game by other makers. You won’t be charged unless you add a payment method.</p></div>
  <div><small>Always</small><b>Free, no <span class="nb">sign-in</span></b><p>${later ? 'The games Ruken makes. No account and no membership, ever.' : 'The games Ruken makes, when they’re out. No account and no membership, ever.'}</p></div></div></section>`;
const promises = `<section class="proms" aria-label="What we promise">
  <div><b>No slop</b>A person plays every game before it goes out.</div><div><b>No ads</b>Not before a game, not during one.</div>
  <div><b>Nothing to download</b>Play on your phone, tablet or computer.</div><div><b>Got a controller?</b>Every game works with one.</div></section>`;
const headline = () => `<header class="top2"><div><h1>Quick, fun games.<br>${st.has('alt') ? 'A person played every one.' : 'Play anywhere.'}</h1></div>
  <div class="say"><p class="big">${st.has('alt') ? 'Play on your phone, tablet or computer.' : 'A person plays every game before it goes out.'}</p><p>No slop. No ads. Nothing to download.</p>${go('choose', 'How we choose')}</div></header>`;
const feature = () => `<section><div class="rowh"><h2>Picked for today</h2></div><div class="feat">
  <div class="fl"><div class="clipb"><video src="${FLOOR.clip}" poster="${FLOOR.wide}" muted loop playsinline aria-label="A clip of Floor Fifty being played"></video>
    <div class="ct"><button data-clip="play" aria-label="Pause the clip">${i('pause')}</button><button data-clip="sound" aria-label="Turn the sound on">${i('muted')}</button></div></div>
    <div class="stills">${FLOOR.stills.map(([src, alt]) => `<img src="${src}" alt="${alt}">`).join('')}</div></div>
  <div class="fr"><div class="info"><h2>${FLOOR.name}</h2><p>${FLOOR.line}</p><p class="quiet">by ${FLOOR.maker}</p>
    <a class="btn solid pf" href="#${home()}${st.has('alt') ? '.alt' : ''}.signin">${i('play', 'fill')}Play</a><p class="quiet">${st.has('alpha') ? 'Sign in to play. Ruken is invite only for now, and free until launch.' : 'Sign in to play. Free in the public beta, then $9.99 a month from launch.'}</p></div>
    <div class="note"><b>Why we picked it</b><p>${FLOOR.why}</p><span>A person at Ruken</span></div></div></div></section>`;
// The top of Home once Ruken's own games are out: one of them, which plays at once.
const featureOwn = (g) => `<section><div class="rowh"><h2>Try it now. Nothing to sign up for.</h2>${gal(PLACE)}</div><div class="feat ownf">
  <a class="clipb" href="#playing.${g.id}" tabindex="-1" aria-hidden="true"><img src="${g.wide}" alt=""></a>
  <div class="info"><h2>${g.name}</h2><p class="quiet">Made by Ruken</p><p class="how">${g.how}</p><p><span class="tag free">Always free</span></p>
    <a class="btn solid pf" href="#playing.${g.id}">${i('play', 'fill')}Play</a><p class="quiet">No account, no sign-in. It starts straight away.</p></div></div></section>`;
const fromMakers = () => `<section><div class="rowh"><div><h2>From makers</h2><p>Sign in to play. Free in the public beta, then $9.99 a month from launch.</p></div></div><div class="mrow">${tile(FLOOR)}
  <div class="note"><b>Why we picked it</b><p>${FLOOR.why}</p><span>A person at Ruken</span></div>
  <div class="yours"><h3>Made a game?</h3><p>Our AI turns down the obvious noes. A person plays everything else. If it’s good, it goes out here.</p>${gal(AI_OFF)}<a class="btn line" href="#makers">For makers</a></div></div></section>`;
const nextUp = () => `<section class="nextup"><div><h2>We’d rather show you one good game than a hundred bad ones.</h2></div>
  <div><p>Our AI turns down the obvious noes, like a game that doesn’t start. A person plays everything else, and only the good ones go out here.</p>${gal(AI_OFF)}<div class="btns"><a class="btn line" href="#choose">How we choose</a><a class="btn line" href="#makers">Send your game in</a></div></div></section>`;

const PAGES = {
  home: () => headline() + (later
    ? `${featureOwn(OWN[0])}
      <section id="free" tabindex="-1"><div class="rowh"><div><h2>Always free</h2><p>Made by Ruken. No sign-in needed: press Play and you’re in.</p></div>${gal(PLACE)}</div>${chips()}<div class="wall eight" style="margin-top:28px">${OWN.map((g) => tile(g)).join('')}</div></section>${fromMakers()}`
    : `${feature()}${nextUp()}
      <section><div class="rowh"><div><h2>Coming soon from Ruken</h2><p>We’re making eight games of our own. When they’re out, they’re free forever, with no sign-in.</p></div>${gal(PLACE)}</div><div class="wall eight">${OWN.map((g) => tile(g, { soon: true })).join('')}</div></section>`) +
    cost() + promises,

  kind: () => { const k = kindsNow().find((x) => slug(x) === arg) || 'Puzzle', got = OWN.filter((g) => g.kinds.includes(k)), seen = new Set(got), rest = kindsNow().filter((x) => x !== k).map((x) => { const g = OWN.find((y) => y.kinds.includes(x) && !seen.has(y)); seen.add(g); return [x, g]; }).filter(([, g]) => g).slice(0, 4);
    return `<header class="hero" style="max-width:none"><h1>${k} games</h1>${chips(slug(k))}</header>
      <section><div class="rowh"><p>${got.length === 1 ? 'One game' : got.length + ' games'}, and a person played each one before it went out.</p>${gal(PLACE)}</div><div class="wall big">${got.map((g) => tile(g, { where: true })).join('')}</div></section>
      <section><div class="rowh"><h2>More to try</h2></div><div class="wall">${rest.map(([x, g]) => `<a class="gm" href="#kind.${slug(x)}"><span class="pic"><img class="art" src="${g.wide}" alt="" loading="lazy"></span><span class="tx"><span class="nm">${x}</span></span></a>`).join('')}</div></section>`; },

  /* How we choose, and the maker pages. */
  choose: () => { const says = (c) => W.reasons.find((r) => r.code === c).maker; return `<header class="hero"><h1>Nothing gets in until a person plays it.</h1><p class="lede">The big stores get thousands of new games a month. Ruken is picky. Not every game gets in. Getting in means something.</p></header>
    <div class="ideas">
      <section class="idea"><div><h2>What happens to a game</h2></div><div><ol class="steps">
        <li><b>The maker sends it in</b><span>With clips of the game being played, and answers about what’s in it.</span></li>
        <li><b>Our AI looks first</b><span>It turns down only the obvious noes, such as a game that doesn’t start, has ads or is a copy.</span>${gal(AI_OFF)}</li>
        <li><b>A person plays everything else</b><span>Is it fun? Does it work? Is it the game you see on its page?</span></li>
        <li><b>It goes out, or it goes back</b><span>If it goes back, the maker gets a note that says why.</span></li>
        <li><b>Every change is checked too</b><span>Players keep playing the old version while the maker waits.</span></li></ol></div></section>
      <section class="idea"><div><h2>What gets a game in</h2></div><div><ul class="ticks">${['It’s fun. We wanted another go.', 'It starts, and it keeps going.', 'It’s a game, and it’s the one you saw on its page.', 'It works with a gamepad.', 'Its name, words and pictures are its own.', 'The age on it is right.', 'It has no pornography, gambling or ads.'].map((x) => `<li>${i('check')}<span>${x}</span></li>`).join('')}</ul></div></section>
      <section class="idea"><div><h2>When one gets in, we say why</h2><p>The person who played it writes the note.</p></div><div><div class="gotin" style="width:100%"><img class="art" src="${FLOOR.wide}" alt="Floor Fifty: racers bouncing up platforms over a city at dusk"><div class="note"><b>Why we picked Floor Fifty</b><p>${FLOOR.why}</p><span>A person at Ruken</span></div></div></div></section>
      <section class="idea"><div><h2>What gets one sent back</h2><p>These are the notes makers get, word for word.</p></div><div><div class="notes"><div class="note new"><b>When it isn’t good enough yet</b><p>We played your game. It works, but it isn’t fun enough for Ruken yet. Here’s what we’d change first: <u class="eg">nothing happens for the first minute, so start with the first jump.</u> Change that, then send it again. We’d like another go.</p></div>${gal('New, for the owner to say yes to. The underlined part is an example: the person who played the game writes it.')}${['breaks', 'wont_start', 'ads', 'not_listed'].map((c) => `<div class="note"><p>${says(c)}</p></div>`).join('')}</div></div></section>
      <section class="idea"><div><h2>Sent back isn’t the end</h2></div><div><p class="lede">The note says what to fix. Fix it, then send it again. If a maker thinks we got it wrong, they can ask us to look again, once for each decision. A person does that look, every time.</p>${gal('Asking us to look again isn’t built yet. Today a maker fixes the game and sends it again.')}</div></section>
      <section class="idea"><div><h2>How it was made doesn’t matter</h2></div><div><p class="lede">Makers can use any tools they like, AI too. We judge the game, not how it was made. And nobody can pay to move a game up the feed.</p></div></section>
    </div>
    <section class="close"><h2>See what got in.</h2><div class="btns"><a class="btn solid pf" href="#${home()}">See the games</a><a class="btn line" href="#makers">Send your game in</a></div></section>`; },

  makers: () => `<header class="hero"><h1>Your game, next to good ones.</h1><p class="lede">Ruken is picky. A person plays every game before it goes out, so yours sits next to good ones.</p>${makerBtns(true)}</header>
    <div class="ideas">
      <section class="idea"><div><h2>A person decides what gets in.</h2></div><div><p class="lede">Our AI looks first, and turns down only the obvious noes: a game that doesn’t start, has ads or is a copy. A person plays everything else. If something needs fixing, you get a note that says what.</p>${gal(AI_OFF)}<div class="notes"><div class="note"><b>A note makers get</b><p>${W.reasons.find((r) => r.code === 'breaks').maker}</p></div></div>${go('choose', 'How we choose')}</div></section>
      <section class="idea"><div><h2>Made with AI? Welcome. Slop? Not here.</h2></div><div><p class="lede">Use any tools you like. We judge the game, not how it was made. If it runs in a browser, you can send it.</p><p class="tools">${['Three.js', 'PixiJS', 'Godot', 'Unity', 'Unreal', 'GameMaker', 'Bevy'].map((x) => `<span>${x}</span>`).join('')}</p></div></section>
      <section class="idea"><div><h2>It’s still your game.</h2></div><div><p class="lede">Not exclusive. Keep it on itch.io or anywhere else too. You can take it off Ruken any time.</p></div></section>
      <section class="idea"><div><h2>Players find it.</h2></div><div><p class="lede">New games go near the top so they get seen. Good games rise because people play them. Nobody can pay to move a game up the feed.</p><div class="feeds"><img src="img/public/ruken-feed-computer.jpg" alt="The Ruken feed on a computer: Floor Fifty’s clip fills the screen, with its name and a Play button"><img src="img/public/ruken-feed-phone.jpg" alt="The Ruken feed on a phone: Floor Fifty’s upright clip, with its name and a Play button"></div><p class="quiet">The feed, on a computer and on a phone. Your clip fills the screen, and Play is right there. Anyone can watch without signing in.</p></div></section>
      <section class="idea"><div><h2>Two ways to get paid.</h2></div><div><ul class="ticks"><li>${i('check')}<span>Keep 70% of every extra you sell.</span></li><li>${i('check')}<span>Half of every membership goes to makers, shared by how long people play.</span></li></ul><p>Ruken’s own games take nothing from the makers’ pool. Memberships start at launch: Ruken is free in the public beta.</p>${go('paid', 'See how makers are paid')}</div></section>
      <section class="idea"><div><h2>How to send a game in</h2></div><div><ol class="steps">
        <li><b>Join Ruken</b><span>With your phone number. It’s free.</span></li><li><b>Add your game</b><span>Open Studio, connect GitHub and choose your game’s files. Add clips of it being played.</span></li>
        <li><b>Try it, then send it</b><span>Play it on Ruken yourself first. Then press Send for a check.</span></li><li><b>Wait to hear</b><span>Our AI turns down only the obvious noes. A person plays everything else. Your game’s page in Studio says when you’ll hear.</span></li><li><b>Players find it</b><span>Your clip goes in the feed, and your game gets its own link to share.</span></li></ol></div></section>
    </div>
    <section class="close"><h2>Made a game?</h2>${makerBtns()}</section>`,

  paid: () => { const bar = (parts, label) => `<div class="split"><div class="barx" role="img" aria-label="${label}">${parts.map(([n, k]) => `<i class="${k}" style="flex:${n}"></i>`).join('')}</div><ul class="key">${parts.map(([n, k, t]) => `<li><i class="${k}"></i><span>${t}</span><b>$${n.toFixed(2)}</b></li>`).join('')}</ul></div>`;
    const eg = [['Game A, played 6 hours', 2.82, 60, OWN[6]], ['Game B, played 3 hours', 1.41, 30, OWN[5]], ['Game C, played 1 hour', .47, 10, OWN[3]]];
    const q = [['Is there money in the pool now?', 'Not yet. Ruken is free in the public beta, so there are no memberships to share. This is how it works from launch.'],
      ['Do Ruken’s own games take a share?', 'No. Ruken’s own games take nothing from the makers’ pool. Other makers share all of it.'],
      ['What counts as play?', 'Only real play counts. The game is on the player’s screen and they’re using it. A game left in a hidden tab adds nothing. Playing your own game adds nothing.'],
      ['What if a member plays nothing that month?', 'Their part follows everyone else’s hours that month.'],
      ['What about someone I bring to Ruken?', 'Bring a fan, and half of the makers’ part of their membership goes to you for their first 12 months.'],
      ['Can players get refunds on extras?', 'No. Extras can’t be refunded, so they must work as you say.'],
      ['Can I pay to be seen more?', 'No. Nobody can pay to move a game up the feed.']];
    return `<header class="hero"><h1>Makers’ pay, in the open.</h1><p class="lede">You keep 70% of every extra you sell. Half of every membership goes to makers, shared by how long people play. Tax and payment fees come off first.</p>${makerBtns(true)}</header>
    <div class="ideas">
      <section class="idea"><div><h2>When someone buys an extra</h2><p>You get 70% of what’s left after tax and the payment fee.</p><span class="tag">Example</span></div><div><h3>An example: a $4.99 extra, with no tax to pay</h3>${bar([[3.19, 'k1', 'You, the maker'], [1.36, 'k2', 'Ruken'], [.44, 'k3', 'The payment fee']], 'Of $4.99: you $3.19, Ruken $1.36, the payment fee 44 cents')}</div></section>
      <section class="idea"><div><h2>When someone pays for a month</h2><p>Half goes into the makers’ pool. The other half runs Ruken.</p><span class="tag">Example</span></div><div><h3>An example: one $9.99 membership, with no tax to pay</h3>${bar([[4.70, 'k1', 'The makers’ pool'], [4.70, 'k2', 'Ruken'], [.59, 'k3', 'The payment fee']], 'Of $9.99: makers $4.70, Ruken $4.70, the payment fee 59 cents')}</div></section>
      <section class="idea"><div><h2>Where that member’s $4.70 goes</h2><p>To the games they played that month, by how long they played each one.</p><span class="tag">Example</span></div><div><h3>An example: they played for 10 hours</h3><ul class="hours" style="--one:1">${eg.map(([t, n, w]) => `<li style="grid-template-columns:minmax(0,1fr)"><div><span>${t}</span><b>$${n.toFixed(2)}</b></div><s style="width:${w}%"></s></li>`).join('')}</ul><p>Ruken’s own games take nothing from the makers’ pool.</p></div></section>
      <section class="idea"><div><h2>When you’re paid</h2></div><div><ul class="dates"><li><b>The month ends</b><span>We add up what your games earned.</span></li><li><b>The 10th</b><span>Your statement is final.</span></li><li><b>The 15th</b><span>You’re paid, once you’re owed $25.</span></li></ul></div></section>
      <section class="idea"><div><h2>Questions</h2></div><div class="qa" style="gap:0;justify-items:stretch">${q.map(([a, b], n) => `<details${n ? '' : ' open'}><summary>${a}${i('down')}</summary><p>${b}</p></details>`).join('')}</div></section>
    </div>
    <section class="close"><h2>It’s all written down.</h2><p>How makers are paid is written down for anyone to read. No secret formula.</p><div class="btns">${out('studio.html#home.signedout', 'Send your game in', 'btn solid')}<a class="btn line" href="#agreement">Read the maker agreement</a></div></section>`; },

  about: () => `<header class="hero"><h1>What is Ruken?</h1><p class="lede">Ruken is a place to find quick, fun games and play them right in your browser. A person plays every game before it goes out.</p></header>
    <img class="art" src="${FLOOR.wide}" style="aspect-ratio:1280/648;border-radius:40px" alt="Floor Fifty, the first game on Ruken: racers bouncing up platforms over a city at dusk">
    <div class="ideas">
      <section class="idea"><div><h2>You don’t have to be a gamer.</h2></div><div><p class="lede">Short, good games for the bus, the couch or your break. Watch a few seconds first. Play the ones you like. Five minutes or an hour, and stop any time.</p></div></section>
      <section class="idea"><div><h2>Why we’re picky</h2></div><div><p class="lede">The big stores get thousands of new games a month, and most get almost no players. Our AI turns down the obvious noes. A person plays everything else, and only the good ones go out. Getting in means something.</p>${gal(AI_OFF)}${go('choose', 'How we choose')}</div></section>
      <section class="idea"><div><h2>Who makes the games</h2></div><div><p class="lede">Makers do. They keep their games, and they get paid when people play. Ruken is making eight of its own too. Those will always be free to play, with no <span class="nb">sign-in</span>, and they take nothing from the makers’ pool.</p>${go('makers', 'For makers')}</div></section>
      <section class="idea"><div><h2>What we never do</h2></div><div><ul class="ticks">${['Ruken has no ads.', 'We don’t sell your data.', 'Nobody can pay to move a game up the feed.', 'We don’t make numbers up. Every play and like comes from a real person.'].map((x) => `<li>${i('block')}<span>${x}</span></li>`).join('')}</ul></div></section>
      <section class="idea"><div><h2>Built in the open.</h2></div><div><p class="lede">Most of Ruken’s code is on GitHub for anyone to read. The parts that pick what’s in your feed and stop cheats stay private.</p>${out('https://github.com/RukenApp/Ruken', 'See the code on GitHub')}</div></section>
    </div>
    <section class="close"><h2>See for yourself.</h2><div class="btns"><a class="btn solid pf" href="#${home()}">See the games</a>${out('join.html#join.signedout', 'Join free', 'btn line')}</div></section>`,

  /* News, Help and the press kit. */
  news: () => `<header class="hero"><h1>News</h1><p class="lede">What’s new on Ruken.</p></header><div class="posts">${POSTS.map((p, n) => `<a href="#post.${p.id}"${n ? '' : ' class="pf"'}><time>${p.on}</time><div class="tx"><h2>${p.title}</h2><p>${p.line}</p></div>${i('next')}</a>`).join('')}</div>`,
  post: () => { const p = POSTS.find((x) => x.id === arg) || POSTS[2]; return `<article class="post"><a class="go pf" href="#news">${i('back')}News</a><header style="display:grid;gap:14px"><h1>${p.title}</h1><p class="quiet">${p.on}</p></header>${p.pic ? `<img class="art" src="${p.pic}" alt="${p.alt}">` : ''}${p.text.map((t) => `<p>${t}</p>`).join('')}${p.more ? go(p.more[1], p.more[0]) : ''}${p.id === 'open' ? go('choose', 'How we choose') : ''}</article>`; },
  help: () => { const h = W.help; return `<article class="doc" style="max-width:820px;gap:26px"><h1>${h.title}</h1><label class="srch">${i('search')}<input class="pf" type="search" data-help placeholder="${h.search}" aria-label="${h.search}" value="${st.has('found') ? 'game' : st.has('none') ? 'refund' : ''}"></label><div data-results></div></article>`; },
  topic: () => { const h = W.help, t = h.topics[arg] ? arg : 'making'; return `<article class="doc" style="max-width:820px"><a class="go" href="#help">${i('back')}Help</a><h1>${h.topics[t]}</h1>${rows(h.byTopic[t])}${t === 'making' ? go('agreement', h.pay) : ''}</article>`; },
  answer: () => answer(arg),
  press: () => `<header class="hero"><h1>Press kit</h1><p class="lede">Our name, colours and screens, ready to use.</p></header>
    <div class="ideas">
      <section class="idea"><div><h2>Ruken in one paragraph</h2></div><div><p class="lede">Ruken is a website for quick, fun games. You find a game and play it right in your browser, on a phone, tablet or computer. A person plays every game before it goes out, and there are no ads. Ruken is free in the public beta and costs $9.99 a month from launch. The games Ruken makes itself are always free, with no <span class="nb">sign-in</span>. Half of every membership goes to the people who make the games.</p><button class="btn line pf" data-copy>Copy this</button></div></section>
      <section class="idea"><div><h2>Good to know</h2></div><div><ul class="key kv">${[['Name', 'Ruken'], ['Where', 'ruken.io'], ['Public beta since', 'December 20, 2026'], ['First game', 'Floor Fifty, by mcthaydt'], ['How games get in', 'Our AI turns down the obvious noes. A person plays everything else.'], ['Price', 'Free in the public beta, $9.99 a month from launch']].map(([a, b]) => `<li><span class="quiet">${a}</span><b>${b}</b></li>`).join('')}</ul>${gal(AI_OFF)}</div></section>
    </div>
    <section><div class="rowh"><h2>Logo</h2></div><ul class="logos">${[['', 'ruken-logo-white.svg', 'White logo', 'Ruken in white'], [' w', 'ruken-logo-green.svg', 'Green logo', 'Ruken in green'], [' ic', 'ruken-icon.png', 'Icon', 'The Ruken icon']].map(([c, file, label, alt]) => `<li><div class="lg${c}"><img src="img/public/${file}" alt="${alt}"></div><a class="go" href="img/public/${file}" download>${i('dl')}${label}</a></li>`).join('')}</ul></section>
    <section><div class="rowh"><h2>Colours</h2></div><ul class="cols">${[['#112f2c', 'Deep Slate Green'], ['#004f46', 'Dusky Green'], ['#006eb8', 'Blue'], ['#a7d4e4', 'Pale King’s Blue'], ['#b4cdc2', 'Glaucous Green'], ['#ffffff', 'White']].map(([c, n]) => `<li><i style="background:${c}"></i>${n}<code>${c}</code></li>`).join('')}</ul></section>
    <section><div class="rowh"><h2>Screens</h2><p class="quiet">Taken on ruken.io on December 22, 2026</p></div><div class="shots"><figure><img src="img/public/ruken-feed-computer.jpg" alt="The feed on a computer, showing Floor Fifty"><figcaption>The feed, on a computer</figcaption></figure><figure><img src="img/public/ruken-game-computer.jpg" alt="Floor Fifty’s page on a computer"><figcaption>A game’s page, on a computer</figcaption></figure><figure class="p"><img src="img/public/ruken-feed-phone.jpg" alt="The feed on a phone"><figcaption>The feed, on a phone</figcaption></figure><figure class="p"><img src="img/public/ruken-game-phone.jpg" alt="Floor Fifty’s page on a phone"><figcaption>A game’s page, on a phone</figcaption></figure></div></section>`,

  /* The long reads: the app's own words, in the new frame. */
  terms: () => read(W.terms), privacy: () => read(W.privacy), cookies: () => read(W.cookies), agreement: () => read({ ...W.agreement, changed: '' }), decide: () => read(DECIDE),

  apps: () => `<header class="hero"><h1>Get the apps</h1><p class="lede">The apps add alerts, and links open right in Ruken. Everything else is the same as in your browser.</p>${gal('Not made yet: this page and its link in More open with the apps')}</header>
    <section><div class="dlb pc">${i('laptop')}<div><h2>Ruken for this Mac</h2><p class="quiet">Not a Mac? Pick another</p></div><button class="btn solid pf" data-soon>${i('dl')}Download</button></div><div class="dlb ip">${i('phone')}<div><h2>Ruken for iPhone and iPad</h2><p class="quiet">From the App Store</p></div><button class="btn solid" data-soon>App Store</button></div></section>
    <section><div class="rowh"><h2>Other ways to get Ruken</h2></div><ul class="oth"><li><h3>App Store</h3><p class="quiet">iPhone and iPad</p><button class="go" data-soon>Open${i('next')}</button></li><li><h3>Google Play</h3><p class="quiet">Android phones and tablets</p><button class="go" data-soon>Open${i('next')}</button></li><li><h3>Ruken download</h3><p class="quiet">Mac, Windows, Linux and Android</p><button class="go" data-soon>Pick one${i('next')}</button></li></ul></section>`,
  texts: () => `<div class="txt2"><div class="ph"><div class="who"><img src="img/public/ruken-icon.png" alt=""><b>Ruken</b><small class="quiet">Text message</small></div>
      <div class="sms">Your Ruken code is 482 913. Don't share it with anyone, not even us.</div><div class="sms">Rooftop Golf from your wishlist is out. ruken.io/g/rooftop-golf Reply STOP to stop.</div><div class="sms me">STOP</div><div class="sms">Done. Ruken won't text you again, except sign-in codes. Reply START to turn texts back on.</div></div>
    <div><h1>Our texts</h1><p style="margin:14px 0 28px">${gal('Not on ruken.io yet. Check the number below works before this goes up.')}</p>${[['phone', 'Texts, never email', 'Everything comes to your phone.'], ['link', 'One link at most', 'Always ruken.io. Never a code in a link.'], ['block', 'STOP works', 'Reply STOP to any text. Sign-in codes still come, because you asked for them.'], ['bell', 'You pick what comes', 'Settings, then Texts we send.'], ['chat', 'Can\'t sign in? Text us', 'Text HELP to (717) 527-7775. Our helper answers, and a person takes over if you need one.']].map(([ic, b, s]) => `<div class="rule">${i(ic)}<b>${b}</b><span class="quiet">${s}</span></div>`).join('')}</div></div>`,
  missing: () => `<header class="hero"><h1>${W.missing.title}</h1><p class="lede">${W.missing.line}</p><div class="btns"><a class="btn solid pf" href="#${home()}">See the games</a>${explore('btn line', 'Explore')}</div></header>`,

  /* A Ruken game plays at once, and the moment after it. */
  playing: () => { const g = OWN.find((x) => x.id === arg) || OWN[0]; return `<div class="gamep"><div class="scr2"><picture><source media="(orientation: portrait)" srcset="${g.tall}"><img src="${g.wide}" alt="${g.name} being played (placeholder art)"></picture></div><button class="rtab glass pf" aria-label="Ruken menu" onclick="location.hash = home()">R</button><div class="gal glab">${g.name} is playing. No sign-in, no wait.<a href="#after.${g.id}">Finish the game</a><a href="#home.later">Leave</a></div></div>`; },
  after: () => { const g = OWN.find((x) => x.id === arg) || OWN[0]; return `<div class="gamep aft"><div class="scr2"><img src="${g.wide}" alt="${g.name}, still open (placeholder art)"></div>
    <section class="ask2" aria-labelledby="ah"><h1 id="ah">Liked that one?</h1><p>${g.name} is always free. Play it as often as you like.</p><a class="btn solid pf" href="#playing.${g.id}">${i('restart')}Keep playing</a>
      <div class="sep"><h3>A free account adds</h3><ul class="ticks">${['Every other game on Ruken, free in the public beta and $9.99 a month from launch', 'Your saves, on every device you sign in on', 'A list of games to play later', 'Makers and friends to follow'].map((x) => `<li>${i('check')}<span>${x}</span></li>`).join('')}</ul>${out('join.html#join.signedout', 'Join free', 'btn line')}<a class="go" style="justify-self:center" href="#home.later">See all the games</a></div></section></div>`; },

  /* For the owner: the 8 games side by side, and every page in this gallery. */
  games: () => `<header class="hero"><h1>Ruken’s own 8 games</h1><p class="lede">Working titles and placeholder pictures. The wide one is for computers and the wall, the upright one is for phones.</p>${gal('For the owner. This page isn’t part of the site.')}</header>
    <div class="sheet8">${OWN.map((g) => `<section class="g8"><div class="two"><img src="${g.wide}" alt="${g.name}, wide"><img src="${g.tall}" alt="${g.name}, upright"></div><h2>${g.name}</h2><p>${g.how}</p><p class="quiet">${g.type}. Shown as: “${g.line}” Kinds: ${g.kinds.join(', ')}.</p></section>`).join('')}</div>`,
  index: () => `<header class="hero"><h1>Every page in this mockup</h1>${gal('For the owner. This page isn’t part of the site.')}</header><div class="idx">${INDEX.map(([h, list]) => `<section><h2 style="margin-bottom:10px">${h}</h2>${list.map(([to, label]) => `<a href="#${to}"><span>${label}</span><code>#${to}</code></a>`).join('')}</section>`).join('')}</div>`,
};

// "How we decide" from site.html#decide, with its "no numbers yet" line. The sentences in [[ ]] changed on 2026-12-22, when the
// owner said AI turns down only the obvious noes and a person plays every game that gets in.
const DECIDE = { title: 'How Ruken decides', changed: '', short: ['Our AI makes quick calls. A person looks whenever it isn\'t sure.', '[[A person plays every game before it goes out.]]', 'Only people ban anyone, move money or answer the police.', 'When we decide something about you, we say why and whether a person or the AI decided.', 'Each quarter, after it ends, we show our numbers here.'],
  gal: 'The marked sentences are new, for the owner to say yes to. They replace “Our AI plays every game sent to us and looks at fan clips, pictures and links.” The rest is as it was. ' + AI_OFF,
  parts: [{ id: 'dwho', title: 'Who decides', paras: ['[[Our AI looks first at every game sent to us. It turns down only the obvious noes, such as a game that doesn\'t start, has ads or is a copy. A person plays everything else, and nothing gets in without a person playing it.]]', '[[Our AI also looks at fan clips, pictures and links.]] It says yes, no or "not sure". A person looks at every "not sure", every 18+ version, every new creator\'s first clip and every ask to look again.', 'Our staff look at reports. The AI can hide a clearly bad post until a person looks. It never bans anyone, gives strikes, deletes anything or touches money.'] },
    { id: 'dnums', title: 'Our numbers', text: 'Our first numbers go up here after our first quarter ends.' },
    { id: 'dyou', title: 'If it\'s about you', text: 'We tell you in your inbox what we decided, why, and whether a person or the AI decided it. Think we got it wrong? Ask once to look again, and a different person looks.', links: [{ href: '/inbox', label: 'Open your inbox' }] }] };

const LINKS = { '/help/how-the-feed-works': 'answer.how-the-feed-works', '/legal/maker-agreement': 'agreement', '/privacy': 'privacy', '/terms': 'terms', '/cookies': 'cookies', '/sign-in': 'sheets.html#signin', '/make': 'studio.html#home.signedout', '/settings': 'profile.html#player.mine.settings', '/feed': 'feed-a-reels.html', '/join': 'join.html#join.signedout', '/inbox': 'inbox.html' };
const link = ({ href, label }) => { const to = LINKS[href] || href; return /html|^http/.test(to) ? out(to, label) : go(to, label); };
const swRow = (b, on) => `<button class="swr" role="switch" aria-checked="${on}"><span><b>${b.title}</b><small>${b.line}</small></span><span class="sw"></span></button>`;
const part = (p) => `<h2 id="${p.id}" tabindex="-1">${p.title}</h2>${p.text ? `<p>${mk(p.text)}</p>` : ''}${(p.paras || []).map((t) => `<p>${mk(t)}</p>`).join('')}${p.bullets ? `<ul class="dots">${p.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}${p.after ? `<p>${esc(p.after)}</p>` : ''}${p.items ? `<dl>${p.items.map((x) => `<div><dt>${x.name}</dt><dd>${esc(x.purpose)} ${esc(x.duration)}</dd></div>`).join('')}</dl>` : ''}${p.id === 'choices' && page === 'cookies' ? `<div class="swr"><span><b>${W.cookies.working.title}</b><small>${W.cookies.working.line}</small></span><small>${W.cookies.working.always}</small></div>${swRow(W.cookies.breaks, false)}${swRow(W.cookies.likes, false)}` : ''}${(p.links || []).map(link).join('')}`;
const read = (d) => `<div class="read"><article class="doc"><h1>${d.title}</h1>${d.changed ? `<p class="quiet">${d.changed}</p>` : ''}${d.gal ? gal(d.gal) : ''}${d.draft ? `<p class="draft">${i('info')}<span>${esc(d.draft)}</span></p>` : ''}
  ${d.short ? `<section class="shortv" id="short" tabindex="-1"><h2>${W.site.short}</h2><ul class="ticks">${d.short.map((x) => `<li>${i('check')}<span>${mk(x)}</span></li>`).join('')}</ul></section>` : ''}${d.intro ? `<p>${esc(d.intro)}</p>` : ''}${d.lines ? `<ol class="nums">${d.lines.map((x) => `<li><span>${esc(x)}</span></li>`).join('')}</ol>` : ''}${(d.parts || []).map(part).join('')}</article>
  ${d.parts ? `<details class="toc"${matchMedia('(min-width: 1100px) and (min-height: 600px)').matches ? ' open' : ''}><summary>${W.site.on}${i('down')}</summary><div>${[{ id: 'short', title: W.site.short }, ...d.parts.filter((p) => p.inContents !== false)].map((p) => `<a href="#${page}" data-to="${p.id}">${p.title}</a>`).join('')}</div></details>` : ''}</div>`;

const rows = (ids) => `<nav class="rows">${ids.map((id) => `<a href="#answer.${id}"><span>${W.help.answers[id].title}</span>${i('next')}</a>`).join('')}</nav>`;
const nums = (lines) => `<ol class="nums">${lines.map((x) => `<li><span>${esc(x)}</span></li>`).join('')}</ol>`, dots = (lines) => `<ul class="dots">${lines.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`, paras = (lines) => lines.map((x) => `<p>${esc(x)}</p>`).join('');
// The maker guide's step 4 says "A person checks every game." That stops being true when AI looks first.
const STEP4 = { title: '[[4. Wait to hear]]', lines: ['[[Our AI looks first and turns down only the obvious noes, such as a game that doesn\'t start. A person plays everything else.]] Your game\'s page in Studio says when you\'ll hear. If we send it back, it says what to fix. Fix it and send it again.'] };
function answer(id) {
  const h = W.help, a = h.answers[id], topic = Object.keys(h.byTopic).find((t) => h.byTopic[t].includes(id));
  if (!a) return `<article class="doc"><h1>${h.missing}</h1><p>${h.moved}</p><a class="btn solid" href="#help">${h.home}</a></article>`;
  const guide = id === 'get-your-game-on-ruken', body = guide
    ? `<p>${a.lines[0]}</p><h2>${h.helper}</h2><p>${h.intro}</p><div><button class="btn line" data-copy="${esc(h.prompt)}">${h.copy}</button></div><p class="quiet">${h.manual}</p><details><summary>${h.read}${i('down')}</summary><p class="pr">${esc(h.prompt)}</p></details><h2>${h.need}</h2>${dots(h.needs)}${rows(['github', 'record-screen'])}<h2>${h.steps}</h2>${h.guide.map((g, n) => n === 3 ? `<h3>${mk(STEP4.title)}</h3><p>${mk(STEP4.lines[0])}</p>${gal(`The marked words are new, for the owner to say yes to. Help now says “${g.title}” and “A person checks every game.” ${AI_OFF}`)}` : `<h3>${g.title}</h3>${paras(g.lines)}`).join('')}<h2>${h.later}</h2><p>${mk(h.change.replace('A person checks the change,', '[[We check the change,]]'))}</p><h2>${h.fixes}</h2>${nums(h.fix)}`
    : id === 'github' ? `<p>${a.lines[0]}</p>${nums(h.github)}<h2>${h.folder}</h2>${paras(h.setup)}`
    : id === 'record-screen' ? paras(a.lines) + h.recording.map((r) => `<h2>${r.title}</h2>${r.devices.map((d) => `<h3>${d.title}</h3>${nums(d.lines)}`).join('')}`).join('')
    : id === 'how-the-feed-works' ? `<p>${a.lines[0]}</p>${h.feed.map((f) => `<h2>${f.title}</h2>${dots(f.lines)}`).join('')}${go('privacy', h.privacy)}` : nums(a.lines);
  const rel = h.byTopic[topic].filter((x) => x !== id && !(guide && ['github', 'record-screen'].includes(x)));
  return `<article class="doc" style="max-width:820px"><a class="go" href="#topic.${topic}">${i('back')}${h.topics[topic]}</a><h1>${a.title}</h1>${h.dates[id] ? `<p class="quiet">${h.dates[id]}</p>` : ''}${body}${a.note ? `<p class="quiet">${a.note}</p>` : ''}${a.action ? out(LINKS[a.action.href]?.includes('html') ? LINKS[a.action.href] : a.action.href[0] === '/' ? '#' + LINKS[a.action.href] : a.action.href, a.action.label, 'btn solid pf').replace('class="btn solid pf"', 'class="btn solid pf" style="justify-self:start"') : ''}${rel.length ? `<h2>${h.more}</h2>${rows(rel)}` : ''}</article>`;
}
function helpResults(q) {
  const h = W.help, term = q.trim().toLowerCase().replaceAll('’', "'");
  const box = document.querySelector('[data-results]'); if (!box) return;
  const icons = { 'signing-in': 'phone', playing: 'play', buying: 'bag', making: 'code' }, all = [...new Set(Object.values(h.byTopic).flat())];
  const got = term ? all.filter((id) => (h.answers[id].title + '\n' + h.answers[id].lines[0]).toLowerCase().replaceAll('’', "'").includes(term)) : [];
  box.innerHTML = !term ? `<div class="topics">${Object.entries(h.topics).map(([t, label]) => `<a href="#topic.${t}">${i(icons[t])}${label}</a>`).join('')}</div><h2 style="margin:40px 0 6px">${h.often}</h2>${rows(h.featured)}`
    : got.length ? rows(got) : `<p class="lede" role="status" style="margin-bottom:18px">${h.none}</p><button class="btn line" data-reset>${h.reset}</button>`;
}

/* What sits over a page. */
const over = () => {
  const n = W.notice, s = (x) => st.has(x);
  return (s('more') && !s('menu') ? `<div class="fly" role="dialog" aria-label="More">${moreLinks()}</div>` : '') +
    (s('menu') ? `<nav class="mpan" aria-label="Menu">${menuRows()}<button class="mi" aria-expanded="${s('more')}" onclick="state('more', !st.has('more'))">${i('more', 'fill')}More${i(s('more') ? 'up' : 'down', 'end')}</button>${s('more') ? `<div class="sub">${moreLinks()}</div>` : ''}${joinCard()}</nav>` : '') +
    (s('notice') ? `<section class="ntc" role="dialog" aria-label="${n.title}"${s('keep') ? '' : ' data-ask'}>${s('keep')
      ? `<div class="hd"><h2>${n.keep}</h2><button class="lnb" onclick="state('lang', true)">${i('globe')}English</button></div><ul>${n.keeps.map((k) => `<li><b>${k.title}</b>${k.line}</li>`).join('')}</ul><p class="quiet">${n.keepNote}</p><div class="end"><button class="go" onclick="state('keep', false)">${i('back')}${n.back}</button><a class="go" href="#cookies">${n.whole}</a></div>`
      : `<div class="hd"><h2>${n.title}</h2><button class="lnb" aria-label="Language: English" onclick="state('lang', true)">${i('globe')}<span>English</span></button></div><p>${n.line}</p><div class="two2" style="display:grid;gap:8px">${swRow(n.breaks, false)}${swRow(n.likes, false)}</div><p class="quiet">${n.note}</p><div class="end"><button class="btn solid pf" onclick="state('notice', false)">${n.save}</button><button class="go" onclick="state('keep', true)">${n.keep}</button></div>`}</section>` : '') +
    (s('lang') ? `<div class="dimx" onclick="state('lang', false)"></div><section class="dlg" role="dialog" aria-modal="true" aria-label="${W.language.title}"><div class="hd"><h2>${W.language.title}</h2><button class="sq" aria-label="Close" onclick="state('lang', false)">${i('close')}</button></div><label class="srch" style="width:100%">${i('search')}<input class="pf" type="search" data-lang placeholder="${W.language.find}" aria-label="${W.language.find}"></label><div class="lngs">${LANGS.map(([a, b], x) => `<button aria-pressed="${!x}" data-l="${(a + ' ' + b).toLowerCase()}" onclick="state('lang', false)">${a}<small>${x ? b : ''}</small>${x ? '' : i('check')}</button>`).join('')}<p data-nolang hidden style="padding:14px 8px">${W.language.none}</p></div></section>` : '') +
    (s('signin') ? `<div class="dimx" onclick="state('signin', false)"></div><section class="dlg" role="dialog" aria-modal="true" aria-label="Sign in to play"><div class="hd"><h2>Sign in to play</h2><button class="lnb" onclick="state('lang', true)">${i('globe')}English</button><button class="sq" aria-label="Close" onclick="state('signin', false)">${i('close')}</button></div><p>${FLOOR.name} needs a free account. Ruken is free in the public beta, and $9.99 a month from launch.</p>
      <div class="duo" style="display:grid;gap:14px"><label class="fldl">Phone number<input class="fldi pf" type="tel" placeholder="Your phone number"></label><label class="fldl">Password<input class="fldi" type="password" placeholder="Your password"></label></div>
      ${out('play.html', 'Sign in and play', 'btn solid')}${out('sheets.html#signup', 'New here? Make an account', 'btn line')}${later ? `<a class="go" style="justify-self:center" href="#playing.${OWN[0].id}">Or play a Ruken game now, no sign-in</a>` : out('sheets.html#forgot', 'Forgot your password?').replace('class="go"', 'class="go" style="justify-self:center"')}</section>` : '');
};

const INDEX = [
  ['Finding a game', [['home', 'Home today'], ['home.later', 'Home with all 8 out'], ['home.alt', 'Home, the other headline'], ['home.alpha', 'Home in the private alpha'], ['home.signin', 'Play asks you to sign in'], ['kind.puzzle', 'A kind: Puzzle'], ['kind.cozy', 'A kind: Cozy'], ['playing.one-more-lap', 'A Ruken game, playing'], ['after.one-more-lap', 'Just finished one'], ['games', 'The 8 games, side by side']]],
  ['What we’re about', [['choose', 'How we choose'], ['makers', 'For makers'], ['paid', 'How makers are paid'], ['about', 'About'], ['news', 'News'], ['post.open', 'News, one post'], ['press', 'Press kit']]],
  ['Help', [['help', 'Help'], ['help.found', 'Help, something found'], ['help.none', 'Help, nothing found'], ['topic.making', 'A topic'], ['answer.msent', 'An answer'], ['answer.get-your-game-on-ruken', 'The maker guide'], ['texts', 'Our texts'], ['apps', 'Get the apps']]],
  ['The small print', [['terms', 'Terms'], ['privacy', 'Privacy'], ['cookies', 'Cookies'], ['agreement', 'Maker agreement'], ['decide', 'How we decide']]],
  ['Menus and small screens', [['home.more', 'More, on a computer'], ['home.menu', 'The menu, on a phone'], ['home.menu.more', 'The menu with More open'], ['home.notice', 'Cookie notice'], ['home.notice.keep', 'What always stays'], ['home.lang', 'Languages'], ['missing', 'Page not found'], ['home.pad', 'With a gamepad'], ['home.pad.padhelp', 'Gamepad help']]],
];

/* Hash to page. A state is one more word after a dot; home is today's unless it says .later. */
function state(name, on) {
  const parts = (location.hash.slice(1) || 'home').split('.').filter((x) => x !== name);
  if (!on && name === 'notice') parts.splice(0, parts.length, ...parts.filter((x) => x !== 'keep'));
  if (!on && name === 'menu') parts.splice(0, parts.length, ...parts.filter((x) => x !== 'more'));
  if (on) parts.push(name);
  location.hash = parts.join('.');
}
let drawn = '';
function draw() {
  const parts = (location.hash.slice(1) || 'home').split('.');
  page = PAGES[parts[0]] ? parts[0] : 'missing'; arg = parts[1] || ''; st = new Set(parts.slice(1));
  if (page === 'home') later = st.has('later'); else if (['kind', 'playing', 'after', 'apps'].includes(page)) later = true;
  document.body.classList.toggle('pad', st.has('pad')); document.body.classList.toggle('padhelp', st.has('padhelp'));
  // The page itself is drawn again only when it changed, so a clip keeps playing while a menu opens over it.
  const key = [page, ['kind', 'playing', 'after', 'post', 'topic', 'answer'].includes(page) && arg, later, st.has('alt'), st.has('none'), st.has('found')].join(), app = document.getElementById('app'), same = key === drawn;
  if (!same) { app.innerHTML = plain(page === 'playing' || page === 'after' ? PAGES[page]() : frame(PAGES[page]())); scrollTo(0, 0); drawn = key; if (page === 'help') helpResults(document.querySelector('[data-help]').value); }
  if (st.has('wall')) document.getElementById('free')?.scrollIntoView();
  app.querySelectorAll('[aria-expanded]').forEach((b) => b.closest('.rail') && b.setAttribute('aria-expanded', st.has('more') && !st.has('menu')));
  const m = app.querySelector('.bar > button[aria-expanded]'); if (m) { m.setAttribute('aria-expanded', st.has('menu')); m.setAttribute('aria-label', st.has('menu') ? 'Close the menu' : 'Menu'); m.innerHTML = st.has('menu') ? i('close') : '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>'; }
  document.getElementById('over').innerHTML = plain(over());
  const box = document.querySelector('#over .dlg, #over .ntc'); app.inert = !!document.querySelector('#over .dlg') || st.has('padhelp');
  if (st.has('padhelp')) document.querySelector('#padhelp .x').focus(); else if (box?.matches('.dlg')) box.querySelector('.pf').focus({ preventScroll: true }); else if (!same && document.activeElement === document.body) document.getElementById('main')?.focus({ preventScroll: true });
  // The gamepad ring sits on one thing: what's over the page first.
  const above = !!document.querySelector('#over .pf'); app.querySelectorAll('.pf, .pf-off').forEach((x) => { x.classList.toggle('pf', !above); x.classList.toggle('pf-off', above); });
  document.getElementById('mock').innerHTML = `<b>Mockup</b><a href="#home"${later ? '' : ' aria-current="true"'}>Today</a><a href="#home.later"${later ? ' aria-current="true"' : ''}>All 8 games out</a><a href="#games">The 8 games</a><a href="#index">Every page</a>`;
  const v = document.querySelector('video'); if (v && !same && !matchMedia('(prefers-reduced-motion: reduce)').matches) v.play().catch(() => {}); if (v && v.paused) clipBtn(v);
}
const clipBtn = (v) => { const b = document.querySelector('[data-clip="play"]'); b.innerHTML = i(v.paused ? 'play' : 'pause', v.paused ? 'fill' : ''); b.setAttribute('aria-label', v.paused ? 'Play the clip' : 'Pause the clip'); };
const toast = (text) => { document.querySelector('.tst')?.remove(); const t = Object.assign(document.createElement('div'), { className: 'tst', textContent: text }); t.setAttribute('role', 'status'); document.body.append(t); setTimeout(() => t.remove(), 3200); };

document.addEventListener('click', (ev) => {
  const el = (s) => ev.target.closest(s); let x;
  if ((x = el('[data-to]'))) { ev.preventDefault(); const t = document.getElementById(x.dataset.to), toc = x.closest('.toc'); if (toc && !matchMedia('(min-width: 1100px) and (min-height: 600px)').matches) toc.open = false; t.scrollIntoView({ block: 'start' }); if (matchMedia('(max-width: 1099px), (max-height: 599px)').matches) scrollBy(0, -84); t.focus({ preventScroll: true }); }
  else if ((x = el('[data-clip]'))) { const v = document.querySelector('video'); if (x.dataset.clip === 'play') { v.paused ? v.play() : v.pause(); clipBtn(v); } else { v.muted = !v.muted; x.innerHTML = i(v.muted ? 'muted' : 'sound'); x.setAttribute('aria-label', v.muted ? 'Turn the sound on' : 'Turn the sound off'); } }
  else if ((x = el('[role="switch"]'))) { x.setAttribute('aria-checked', x.getAttribute('aria-checked') !== 'true'); if (page === 'cookies' && !x.closest('.ntc')) toast(W.cookies.saved); }
  else if ((x = el('[data-copy]'))) { navigator.clipboard?.writeText(x.dataset.copy || x.previousElementSibling.textContent).catch(() => {}); toast(x.dataset.copy ? W.help.copied : 'Copied'); }
  else if (el('[data-soon]')) toast('The apps aren’t made yet.');
  else if (el('[data-reset]')) { const f = document.querySelector('[data-help]'); f.value = ''; helpResults(''); f.focus(); }
  else if ((x = el('[data-out]')) && window.ONE_FILE) { ev.preventDefault(); if (x.dataset.live) return void open(x.dataset.live, '_blank', 'noopener'); toast(`“${x.textContent.trim()}” opens a page that isn’t in this file.`); }
  else if (st.has('more') && !st.has('menu') && !el('.fly') && !el('.rail')) state('more', false);
});
document.addEventListener('input', ({ target: t }) => {
  if (t.matches('[data-help]')) helpResults(t.value); else if (t.matches('[data-lang]')) { const q = t.value.trim().toLowerCase(); let some = 0; document.querySelectorAll('[data-l]').forEach((b) => { const ok = b.dataset.l.includes(q); b.style.display = ok ? '' : 'none'; some += ok; }); document.querySelector('[data-nolang]').hidden = !!some; }
});
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') { const top = ['padhelp', 'lang', 'signin', 'menu', 'more'].find((x) => st.has(x)); if (top) state(top, false); }
  const box = document.querySelector('#over .dlg'); if (ev.key === 'Tab' && box) { const f = [...box.querySelectorAll('a, button, input')].filter((x) => x.offsetParent), a = document.activeElement; if (ev.shiftKey && a === f[0]) { ev.preventDefault(); f.at(-1).focus(); } else if (!ev.shiftKey && a === f.at(-1)) { ev.preventDefault(); f[0].focus(); } }
});
if (new URLSearchParams(location.search).has('bare')) document.body.classList.add('bare');
addEventListener('hashchange', draw); draw();
