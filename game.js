/* ==========================================================================
   CODE HUNT: ESCAPE - MOBILE PUZZLE GAME
   --------------------------------------------------------------------------
   Every level hides a secret code. Type a guess and the boxes show:
     green  = right digit in the right place
     yellow = the digit is in the code, but somewhere else
     grey   = the digit is not in the code
   Which levels have obstacles or a boss is decided in quest.js.
   ========================================================================== */
'use strict';

// ---------------- SETTINGS (easy to change) ----------------
const MAX_TRIES        = 4;     // guesses per level
const BOSS_TRIES       = 3;     // guesses on a boss level
const BOSS_COIN_TIMES  = 3;     // a boss pays this many times the normal coins
const EXTRA_TRIES      = 2;     // locked extra rows, opened with an ad or coins
const EXTRA_TRY_PRICE  = 100;   // coins for one extra try
const PAR_SECONDS_PER_DIGIT = 25;   // normal time for a level: 25 s per digit (more time = one star less)
const WIN_COINS        = 25;    // coins for winning a level (an ad doubles them)
const START_COINS      = 500;   // coins a new player starts with (once per player; with the server: a ledger entry)
const HINT_PACK_PRICE  = 1500;  // coins for a pack of hints
const HINT_PACK_SIZE   = 3;     // hints in one pack
const ELIM_PACK_PRICE  = 1500;  // coins for a pack of eliminates (each removes 3 wrong digits from the keypad)
const ELIM_PACK_SIZE   = 3;
const TRY_BOX_MAX      = 44;    // tallest a guess box may be (px); the boxes fill the keypad's width
const TOOL_AD_SECONDS  = 60;    // ad time (1 minute) for 1 free hint or 1 free eliminate
const ELIMINATE_DIGITS = 3;
const PICTURES         = 5;     // pictures/1.jpg ... 5.jpg, one per level, repeating
const LIVES_MAX        = 5;     // losing a level costs one life
const LIFE_REFILL_PRICE = 1000; // coins to fill all lives again
const LIFE_REGEN_MINUTES = 90;  // one free life comes back every 90 minutes (0 = never); 0 -> 5 in 7 h 30 min
const AD_COINS         = 100;   // coins for watching an ad from the home page or shop
// USER CODE: 8 letters/digits (no I or O, they look like 1 and 0), e.g. 1A2356C2
const USER_CODE_CHARS = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ';
function userCode(rand) { let c = ''; for (let i = 0; i < 8; i++) c += USER_CODE_CHARS[Math.floor(rand() * USER_CODE_CHARS.length)]; return c; }
// DAILY PUZZLE and RACE A FRIEND: same code for everyone, no hints, no lives used
const DAILY_DIGITS = 4, DAILY_TRIES = 6, DAILY_COINS = 150;
const RACE_DIGITS  = 4, RACE_TRIES  = 6;
const RACE_FEE = 100, RACE_MAX = 10;   // entry coins per player; the winner takes them all (ties share)
// DAILY REWARDS: 50 coins just for logging in, then levels won today -> coins (375 more a day). Resets at midnight UTC.
// inf = minutes of unlimited lives, saved for the player to switch on when they like
const DAILY_TARGETS = [
  { levels: 0,  coins: 50, login: true },
  { levels: 5,  coins: 50,  inf: 5 },
  { levels: 10, coins: 75,  inf: 15 },
  { levels: 15, coins: 100 },
  { levels: 20, coins: 150, inf: 30 }
];
const INF_PASSES = [5, 15, 30];      // the unlimited-lives lengths (minutes)
// WATCH & EARN: every ad watched today gives coins, up to 5 ads (350 a day in total). Resets at midnight UTC.
const AD_LADDER = [
  { ads: 1, coins: 50 },
  { ads: 2, coins: 50 },
  { ads: 3, coins: 75 },
  { ads: 4, coins: 50 },
  { ads: 5, coins: 125 }
];
// Levels never run out.

// Code length: always 4 digits (user decision, 7 Dec 2026: longer codes made levels easier).
function digitsForLevel(level) { return 4; }

// OBSTACLES (one at a time, see quest.js for when they come):
//   🔒 padlock   : colours hidden until the digit in the box with the 🔑 is found
//   🕸️ spider web: colours hidden until WEB_BREAKS_AFTER other digits are found
//   ❄️ ice       : the box shows its colour only on every 2nd guess (2nd, 4th, 6th)
//   ⛓️ chain     : two linked boxes stay hidden until BOTH are right in one guess
//   🌫️ fog       : yellow and grey look the same in that box (green still shows)
const WEB_BREAKS_AFTER = 3;

// LEVEL-BREAK ADS: shown after the coins for a level have been collected.
// Levels 1-21: after every 3rd level; 22-100: every 2nd level; 101+: every level.
// a level-break ad after every 3rd level
function adAfterLevel(level) { return level % 3 === 0; }

const SAVE_KEY = 'ctcm-save-v1';
// -----------------------------------------------------------

// puts text into an element, drawing every 🪙 as the gold coin and every 🪄 as the magic wand (eliminate)
function coinText(el, text) {
  el.textContent = '';
  String(text).split(/(🪙|🪄)/).forEach(function (part) {
    if (part === '🪙' || part === '🪄') { const c = document.createElement('i'); c.className = part === '🪙' ? 'coin' : 'wand'; el.appendChild(c); }
    else if (part) el.appendChild(document.createTextNode(part));
  });
}

// 🎁 the reward celebration: big painted icons pop up in the middle of the screen with "+200" under each,
// a burst of light behind them and little coins flying out, then they float up towards your coins.
// rewardFx({ coins: 200, wands: 1, hints: 3, lives: '+1', inf: '30 MIN', note: 'small line under them' })
function rewardFx(o) {
  const items = [];
  if (o.coins) items.push(['coin', '+' + o.coins]);
  if (o.wands) items.push(['wand', '+' + o.wands]);
  if (o.hints) items.push(['hint', '+' + o.hints]);
  if (o.lives) items.push(['heart', o.lives]);
  if (o.inf) items.push(['heart', '∞ ' + o.inf]);
  if (!items.length) return;
  const old = document.getElementById('rfx'); if (old) old.remove();
  const box = document.createElement('div'); box.id = 'rfx'; box.setAttribute('aria-live', 'polite');
  box.innerHTML = '<div class="rfx-rays"></div><div class="rfx-row"></div>';
  const row = box.lastChild; row.classList.add('n' + Math.min(items.length, 3));
  items.forEach(function (it, i) {
    const d = document.createElement('div'); d.className = 'rfx-item'; d.style.animationDelay = (i * 0.12) + 's';
    const ic = document.createElement('i'); ic.className = 'rfx-ic rfx-' + it[0];
    const t = document.createElement('b'); t.textContent = it[1];
    d.appendChild(ic); d.appendChild(t); row.appendChild(d);
  });
  if (o.note) { const n = document.createElement('small'); n.className = 'rfx-note'; n.textContent = o.note; box.appendChild(n); }
  if (o.coins) for (let k = 0; k < 10; k++) {               // little coins bursting out
    const c = document.createElement('i'); c.className = 'rfx-spark';
    const a = (k / 10) * Math.PI * 2 + Math.random() * .4, r = 90 + Math.random() * 60;
    c.style.setProperty('--dx', Math.round(Math.cos(a) * r) + 'px'); c.style.setProperty('--dy', Math.round(Math.sin(a) * r) + 'px');
    c.style.animationDelay = (0.15 + Math.random() * 0.15) + 's';
    box.appendChild(c);
  }
  document.body.appendChild(box);
  setTimeout(function () { box.classList.add('out'); }, o.note ? 2600 : 1900);
  setTimeout(function () { box.remove(); }, o.note ? 3300 : 2600);
}

const Game = (function () {
  const $ = function (id) { return document.getElementById(id); };
  function pick(l) { return l[Math.floor(Math.random() * l.length)]; }
  function shuffle(a, rnd) {
    rnd = rnd || Math.random;
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function range(n) { const a = []; for (let i = 0; i < n; i++) a.push(i); return a; }
  // the same "random" numbers from the same word (daily puzzle, races)
  function seeded(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    return function () {
      h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16;
      return (h >>> 0) / 4294967296;
    };
  }

  // ======================= SAVED PROGRESS =================================
  // SRV: the game server is on (server.js). Then coins, items, lives, levels and
  // rewards come from the server; this save is only a copy of what it last sent.
  const SRV = typeof Server !== 'undefined' && Server.on;
  const KEY = SRV ? SAVE_KEY + '-srv' : SAVE_KEY;          // the phone-only save is left untouched
  let save = load();
  function load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* ignore */ }
    if (!s || !(s.level >= 1)) s = { level: 1, stars: 0, cur: null, seenHelp: false, welcome: !SRV };   // a new player: show the welcome reward
    if (typeof s.coins !== 'number') { s.coins = START_COINS; s.hints = 0; }   // the old free hints are gone
    if (typeof s.hints !== 'number') s.hints = 0;
    if (typeof s.elims !== 'number') s.elims = 0;          // free eliminates (from star chests)
    if (typeof s.lives !== 'number') { s.lives = LIVES_MAX; s.lifeAt = null; }
    if (!s.infPasses || typeof s.infPasses !== 'object') s.infPasses = {};
    if (typeof s.infUntil !== 'number') s.infUntil = 0;
    if (typeof s.wins !== 'number') s.wins = Math.max(0, s.level - 1);
    if (typeof s.avatar !== 'number') s.avatar = 0;
    if (!s.name) s.name = randomName();
    if (!s.settings) s.settings = { vibrate: true, notify: false };
    s.noAds = !!s.noAds;
    if (!s.pid) s.pid = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);   // leaderboard id
    if (!/^[0-9A-Z]{8}$/.test(s.code || '')) s.code = userCode(Math.random);              // the code friends use to find you
    if (!s.seen) s.seen = {};
    if (!s.stats) s.stats = {};
    if (!s.races) s.races = {};
    if (typeof s.chestStars !== 'number') s.chestStars = 0;
    if (!s.skin) s.skin = 'classic';
    [s.cur, s.dp].concat(Object.keys(s.races).map(function (k) { return s.races[k]; })).forEach(fixPuzzle);
    return s;
  }
  function fixPuzzle(c) {                       // saves from older versions
    if (!c) return;
    c.revealed = c.revealed || [];
    c.locks = c.locks || {};
    c.extra = c.extra || 0;
    c.entry = c.entry || [];
    c.elim = c.elim || [];
    if (!c.base) { c.base = MAX_TRIES; c.extras = true; }
  }
  // rnd = a random number maker (the computer players use a fixed one so their names never change)
  function randomName(rnd) {
    const r = rnd || Math.random;
    const a = ['Swift', 'Silent', 'Clever', 'Brave', 'Lucky', 'Sneaky', 'Golden', 'Shadow', 'Rapid', 'Mystic', 'Cosmic', 'Wild',
               'Sharp', 'Bold', 'Frosty', 'Turbo', 'Witty', 'Iron', 'Neon', 'Royal'];
    const b = ['Fox', 'Owl', 'Tiger', 'Panda', 'Wolf', 'Falcon', 'Otter', 'Raven', 'Lynx', 'Cobra', 'Koala', 'Shark', 'Phoenix',
               'Ninja', 'Wizard', 'Rider', 'Hunter', 'Spark', 'Comet', 'Cracker'];
    return a[Math.floor(r() * a.length)] + b[Math.floor(r() * b.length)] + Math.floor(100 + r() * 900);
  }
  function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } }
  function stat(k, n) { save.stats[k] = (save.stats[k] || 0) + (n === undefined ? 1 : n); }

  // ======================= SERVER COPY ====================================
  // puts what the server sent into the save. keepCur: leave the level on screen
  // as it is (the next level is put in after the win pop-up closes).
  function applyView(v, keepCur) {
    if (!v) return;
    const now = Date.now();
    save.coins = v.coins; save.hints = v.hints; save.elims = v.elims;
    save.lives = v.lives;
    save.lifeAt = v.nextLifeIn ? now + v.nextLifeIn - LIFE_MS : null;
    save.infUntil = v.infLeft ? now + v.infLeft : 0;
    save.infPasses = v.infPasses || {};
    save.level = v.level; save.stars = v.stars; save.wins = v.wins; save.chestStars = v.chestStars;
    Object.assign(save.stats, v.stats || {});
    save.achv = v.achv || {};
    save.noAds = !!v.noAds;
    const d = v.daily || {}, claimed = [];
    Object.keys(d.claimed || {}).forEach(function (k) { if (d.claimed[k]) claimed[+k] = true; });
    save.daily = { day: d.day, wins: d.wins || 0, claimed: claimed, v2: true };
    save.streak = v.streak || {};
    if (v.profile && v.profile.name) { save.name = v.profile.name; save.avatar = v.profile.avatar || 0; }
    if (v.profile && v.profile.code) save.code = v.profile.code;      // your friend code (made by the server)
    if (Server.uid()) save.pid = Server.uid();                        // your id on boards and in matches
    if (v.week) { save.wk = v.week.k; save.ww = v.week.n; }
    if (v.style) save.style = v.style;                                // Style Shop: owned and equipped items
    if (v.econ) save.econ = v.econ;                                   // amounts and prices from the server (display)
    if (v.econ && v.econ.store && typeof PROMO !== 'undefined') Object.assign(PROMO, v.econ.store.promo || {});   // a genuine promotion, from the server
    if (v.ads) save.srvAds = v.ads;                                   // rewarded ads used today (server count)
    save.welcome = !!v.welcome;                                       // the welcome bundle was bought
    save.dp = v.dp ? fromServer(v.dp, save.dp, mode === 'daily') : save.dp && save.dp.srv && save.dp.day === utcDay() ? save.dp : null;
    if (!keepCur) setCur(v.cur);
    store();
  }
  // the level as the server shows it: digits only where the player has seen them,
  // and every guess with its colour already worked out (veiled/frozen/fogged included)
  function fromServer(p, old, onScreen) {
    const same = old && old.srv && old.level === p.level && (old.day || null) === (p.day || null) && (old.id || null) === (p.id || null) && !p.done && old.guesses.length === p.rows.length;
    const elim = p.elim || [];
    const c = {
      srv: true, level: p.level, day: p.day || undefined, id: p.id || undefined, code: p.code || p.digits,
      guesses: p.rows.map(function (r) { return r.map(function (x) { return x.d; }); }),
      kinds: p.rows.map(function (r) { return r.map(function (x) { return x.k; }); }),
      revealed: p.revealed || [], locks: p.locks || {}, extra: p.extra || 0, base: p.base, extras: !!p.extras,
      elim: elim, entry: same ? (old.entry || []).filter(function (d) { return elim.indexOf(d) < 0; }) : [],
      done: p.done || '', boss: !!p.boss, collected: !!p.collected, stars: p.stars || 0, ms: p.ms || 0,
      open: p.open || {}, known: p.known || {}, webHave: p.webHave || 0, paid: true,
      startedAt: Date.now() - (p.clock || 0), pausedAt: p.paused ? Date.now() : undefined
    };
    if (onScreen && playing) entry = c.entry.slice();
    return c;
  }
  function setCur(p) { save.cur = p && p.mode === 'level' ? fromServer(p, save.cur, mode === 'level') : null; }
  function setRace(id, p) { if (p) save.races[id] = fromServer(p, save.races[id], mode === 'race' && raceId === id); }
  // a call that went wrong: no internet -> the connect screen (server.js); otherwise a short message
  const SAY = {
    'not-enough-coins': 'Not enough coins', 'no-lives': 'You are out of lives!', 'no-hints': 'No hints left',
    'no-eliminates': 'No eliminates left', 'none-left': 'All the wrong digits are already gone!',
    'one-digit-left': 'Only one digit left — you can do it!', 'lives-full': 'Your lives are already full',
    'already-claimed': 'Already claimed', 'not-reached': 'Not reached yet', 'slow-down': 'Slow down a little!',
    'bad-name': 'Names can use letters A–Z, numbers, spaces and _ . -', 'name-not-allowed': 'Please choose another name',
    'avatar-locked': 'That character is still locked',
    'account-restricted': 'This isn’t available on your account right now. Contact support if you think this is a mistake.',
    'not-a-friend': 'Add them as a friend first', 'no-player': 'That player can’t be found',
    'gift-level': 'Reach level 5 to send lives to friends', 'gift-sent-today': 'You already sent them a life today',
    'gift-limit': 'You’ve sent all your lives for today', 'gift-limit-received': 'You’ve collected today’s gifted lives — the rest wait for tomorrow',
    'gift-expired': 'That gift has expired', 'no-gift': 'That gift was already collected',
    'asked-today': 'You already asked your friends today',
    'ad-limit': 'That’s all the ad rewards for today — back tomorrow!', 'unlimited-now': 'You have unlimited lives right now',
    'have-hints': 'You still have hints to use', 'have-eliminates': 'You still have eliminates to use', 'ad-expired': 'That ad reward has expired',
    'no-ad': 'That ad reward isn’t available', 'store-not-ready': 'The store isn’t ready yet — please try again later',
    'store-unavailable': 'The store can’t be reached — please try again', 'purchase-used': 'That purchase belongs to another account',
    'purchase-refunded': 'That purchase was refunded', 'purchase-pending': 'Your payment is still pending — it will be added once it completes',
    'purchase-mismatch': 'That purchase doesn’t match — please contact support', 'bad-receipt': 'The store couldn’t confirm that purchase', 'no-friends': 'Add friends first, then ask them for lives', 'restricted': 'This account is under review — contact support'
  };
  function failed(e, after) {
    if (e && e.offline) { Server.offline(function () { return Server.call('game-sync').then(function (r) { applyView(r.view); if (playing) render(); if (typeof App !== 'undefined') App.update(); }); }); }
    else if (e && e.code === 'too-fast') shake($('grid'));
    else if (e && e.code === 'no-lives') App.livesModal();
    else {
      toast(SAY[e && e.code] || 'Something went wrong — please try again');
      Server.call('game-sync', {}, { quiet: true }).then(function (r) { applyView(r.view); if (playing) render(); if (typeof App !== 'undefined') App.update(); }, function () { /* ignore */ });
    }
    if (after) after();
  }
  // ad rewards (double coins, free hints, extra try by ad, watch & earn) wait for
  // verified ads (AdMob server-side verification, phase 4)
  function adsSoon() { toast('🎬 Ad rewards are coming soon'); }
  // connect, sign in and get this player's state (the loading screen waits for it)
  let ready = !SRV;
  function connect() {
    return Server.call('game-sync').then(function (r) {
      applyView(r.view);
      if (r.result && r.result.starter) { save.welcome = r.result.starter; store(); }   // the starter coins were just given (once ever)
      ready = true;
      if (!(r.view.profile && r.view.profile.name)) {      // a new player: send the name made on this phone
        Server.call('profile-set', { name: save.name, avatar: 0 }, { quiet: true }).then(function (p) { applyView(p.view, true); }, function () { /* keeps the default */ });
      }
    }, function (e) {
      Server.offline(connect);
      throw e;
    });
  }

  // ======================= LIVES ==========================================
  const LIFE_MS = LIFE_REGEN_MINUTES * 60000;
  function regenLives() {
    if (save.lives >= LIVES_MAX) { save.lives = LIVES_MAX; save.lifeAt = null; return; }
    if (!LIFE_MS) return;
    if (!save.lifeAt) { save.lifeAt = Date.now(); store(); }
    const gained = Math.floor((Date.now() - save.lifeAt) / LIFE_MS);
    if (gained > 0) {
      save.lives = Math.min(LIVES_MAX, save.lives + gained);
      save.lifeAt = save.lives >= LIVES_MAX ? null : save.lifeAt + gained * LIFE_MS;
      store();
      if (typeof App !== 'undefined') App.livesChanged(save.lives >= LIVES_MAX);
    }
  }
  function nextLifeIn() { return save.lives >= LIVES_MAX || !LIFE_MS || !save.lifeAt ? 0 : Math.max(0, save.lifeAt + LIFE_MS - Date.now()); }
  // ---- unlimited lives: while on, losing a level costs no life ----
  function unlimited() { return (save.infUntil || 0) > Date.now(); }
  function unlimitedLeft() { return Math.max(0, (save.infUntil || 0) - Date.now()); }
  function canPlay() { return save.lives > 0 || unlimited(); }
  // done(ok) is called when it has worked (the server version answers later)
  function useInfPass(min, done) {
    if (!(save.infPasses[min] > 0)) return false;
    if (SRV) {
      Server.call('lives-pass', { minutes: min }).then(function (r) { applyView(r.view, true); if (done) done(true); }, function (e) { failed(e); });
      return true;
    }
    save.infPasses[min]--;
    save.infUntil = Math.max(Date.now(), save.infUntil || 0) + min * 60000;   // adds on if one is already running
    store();
    return true;
  }
  function loseLife() {
    if (unlimited()) return;
    if (save.lives >= LIVES_MAX) save.lifeAt = Date.now();
    save.lives = Math.max(0, save.lives - 1);
    store();
  }
  function refillLives(done) {
    if (save.coins < LIFE_REFILL_PRICE) return false;
    if (SRV) {
      Server.call('lives-refill').then(function (r) { applyView(r.view, true); if (done) done(true); }, function (e) { failed(e); });
      return true;
    }
    save.coins -= LIFE_REFILL_PRICE;
    save.lives = LIVES_MAX; save.lifeAt = null;
    store();
    return true;
  }

  // ======================= DAILY TARGETS / WATCH & EARN ===================
  // with the server, every day-based reward uses the UTC day (the server's clock)
  function today() { if (SRV) return utcDay(); const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function yesterday() {
    if (SRV) return new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const d = new Date(); d.setDate(d.getDate() - 1); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }
  function utcDay() { return new Date().toISOString().slice(0, 10); }     // the same day for everyone
  function daily() {
    if (SRV) return save.daily && save.daily.day === utcDay() ? save.daily : { day: utcDay(), wins: 0, claimed: [], v2: true };
    if (!save.daily || save.daily.day !== today() || !save.daily.v2) { save.daily = { day: today(), wins: save.daily && save.daily.day === today() ? save.daily.wins : 0, claimed: [], v2: true }; store(); }
    return save.daily;
  }
  // server: claims every reached daily target, one call each; done(coins, infMinutes)
  function claimDailyAll(done) {
    const d = daily(), todo = [];
    DAILY_TARGETS.forEach(function (t, i) { if (!d.claimed[i] && d.wins >= t.levels) todo.push(i); });
    let got = 0, inf = 0;
    (function nextOne() {
      if (!todo.length) { done(got, inf); return; }
      const i = todo.shift();
      Server.call('rewards-daily', { index: i }).then(function (r) {
        applyView(r.view, true); got += r.result.coins; inf += r.result.inf || 0; nextOne();
      }, function (e) { if (e.code === 'already-claimed' || e.code === 'not-reached') nextOne(); else { failed(e); done(got, inf); } });
    })();
  }
  function dailyReady() {
    const d = daily();
    return DAILY_TARGETS.some(function (t, i) { return !d.claimed[i] && d.wins >= t.levels; });
  }
  function claimDaily(i) {
    const d = daily(), t = DAILY_TARGETS[i];
    if (!t || d.claimed[i] || d.wins < t.levels) return 0;
    d.claimed[i] = true;
    save.coins += t.coins;
    if (t.inf) save.infPasses[t.inf] = (save.infPasses[t.inf] || 0) + 1;
    store();
    return t.coins;
  }
  function adDay() {
    if (SRV) return { day: today(), count: (save.srvAds && save.srvAds.watch) || 0 };   // the server counts Watch & Earn
    if (!save.adDay || save.adDay.day !== today()) { save.adDay = { day: today(), count: 0 }; store(); }
    return save.adDay;
  }
  function adWatched() {
    const a = adDay();
    if (a.count >= AD_LADDER[AD_LADDER.length - 1].ads) return 0;
    a.count++;
    const hit = AD_LADDER.filter(function (t) { return t.ads === a.count; })[0];
    if (hit) save.coins += hit.coins;
    store();
    return hit ? hit.coins : 0;
  }

  // ======================= PUZZLES ========================================
  // mode: 'level' (the quest), 'daily' (daily puzzle) or 'race' (race a friend)
  let mode = 'level', raceId = null;
  function C() { return mode === 'daily' ? save.dp : mode === 'race' ? save.races[raceId] : save.cur; }

  function makeLocks(n, kind) {
    const free = shuffle(range(n));
    if (kind === 'padlock') return { padlock: free.pop(), key: free.pop() };
    if (kind === 'web') return { web: free.pop() };
    if (kind === 'ice') return { ice: free.pop() };
    if (kind === 'chain') return { chain: [free.pop(), free.pop()].sort() };
    if (kind === 'fog') return { fog: free.pop() };
    return {};
  }
  function blank(code, base, extras) {
    return { code: code, guesses: [], revealed: [], locks: {}, extra: 0, base: base, extras: extras, elim: [], entry: [],
             done: '', paid: false, collected: false };
  }
  function newPuzzle() {
    if (SRV) return;                   // the server makes every level (level-start / level-collect)
    const n = digitsForLevel(save.level);
    const p = Quest.plan(save.level);
    save.cur = blank(shuffle(range(10)).slice(0, n), p.boss ? BOSS_TRIES : MAX_TRIES, true);
    save.cur.locks = makeLocks(n, p.obstacle);
    save.cur.boss = p.boss;
    save.cur.startedAt = Date.now();
    if (!playing) save.cur.pausedAt = save.cur.startedAt;
    entry = [];
    wasOpen = null;
    store();
  }
  function dailyPuzzle() {
    const day = utcDay();
    if (!save.dp || save.dp.day !== day || (!save.dp.srv && !save.dp.done && save.dp.code.length !== DAILY_DIGITS)) {
      save.dp = blank(shuffle(range(10), seeded('daily-' + day)).slice(0, DAILY_DIGITS), DAILY_TRIES, false);
      save.dp.day = day;
      store();
    }
    return save.dp;
  }
  function racePuzzle(id) {
    if (!save.races[id]) {
      save.races[id] = blank(shuffle(range(10), seeded('race-' + id)).slice(0, RACE_DIGITS), RACE_TRIES, false);
      save.races[id].at = Date.now();
      const ids = Object.keys(save.races).sort(function (a, b) { return save.races[b].at - save.races[a].at; });
      ids.slice(12).forEach(function (old) { delete save.races[old]; });      // keep the last 12
      store();
    }
    return save.races[id];
  }

  // Wordle-style marks: hit / near / miss for each guessed digit
  function marks(guess, code) {
    const out = guess.map(function () { return 'miss'; });
    const left = {};
    for (let i = 0; i < code.length; i++) {
      if (guess[i] === code[i]) out[i] = 'hit';
      else left[code[i]] = (left[code[i]] || 0) + 1;
    }
    for (let i = 0; i < code.length; i++) {
      if (out[i] !== 'hit' && left[guess[i]] > 0) { out[i] = 'near'; left[guess[i]]--; }
    }
    return out;
  }

  // What the player can see: which positions are open (colours shown) and
  // which digits are known (green where it could be seen, or shown by a hint).
  function webNeed(c) { return Math.min(WEB_BREAKS_AFTER, c.code.length - 1); }
  function iceHidden(c, r, i) { return c.locks.ice === i && r % 2 === 0; }      // 1st, 3rd, 5th guess
  function view(c) {
    if (c.srv) {                       // the server has worked this out (it alone knows the code)
      const t = {}; c.revealed.forEach(function (i) { t[i] = true; });
      return { open: c.open, known: c.known, told: t, webHave: c.webHave };
    }
    const n = c.code.length, L = c.locks;
    const told = {};
    c.revealed.forEach(function (i) { told[i] = true; });
    const raw = {};
    c.guesses.forEach(function (g, r) {
      marks(g, c.code).forEach(function (k, i) { if (k === 'hit' && !iceHidden(c, r, i)) raw[i] = true; });
    });
    Object.keys(told).forEach(function (i) { raw[i] = true; });
    const open = {};
    range(n).forEach(function (i) { open[i] = true; });
    let webHave = 0;
    if (!c.done) {
      if (L.padlock !== undefined) open[L.padlock] = !!raw[L.key] || !!told[L.padlock];
      if (L.chain) {
        const a = L.chain[0], b = L.chain[1];
        const broke = (told[a] && told[b]) || c.guesses.some(function (g) {
          return (g[a] === c.code[a] || told[a]) && (g[b] === c.code[b] || told[b]);
        });
        open[a] = open[b] = broke;
      }
      if (L.web !== undefined) {
        webHave = Object.keys(raw).filter(function (k) { return +k !== L.web && open[k]; }).length;
        open[L.web] = webHave >= webNeed(c) || !!told[L.web];
      }
    }
    const known = {};
    Object.keys(raw).forEach(function (k) { if (open[k] || told[k]) known[k] = true; });
    return { open: open, known: known, told: told, webHave: webHave };
  }
  function allowed(c) { return c.base + (c.extras ? Math.min(EXTRA_TRIES, c.extra || 0) : 0); }
  function rowsOf(c) { return c.base + (c.extras ? EXTRA_TRIES : 0); }

  // ======================= DRAWING ========================================
  // ⛓️ a metal chain hanging between the two linked boxes: from the nearest bottom corner of one
  // to the nearest bottom corner of the other, sagging below the row so it never crosses another box
  function drawChain(box, a, b) {
    const old = box.querySelector('.chain-svg'); if (old) old.remove();
    const A = box.children[Math.min(a, b)], B = box.children[Math.max(a, b)];
    if (!A || !B || !A.offsetWidth) return;
    const x1 = A.offsetLeft + A.offsetWidth - 3, y1 = A.offsetTop + A.offsetHeight - 3;
    const x2 = B.offsetLeft + 3, y2 = B.offsetTop + B.offsetHeight - 3;
    const sag = Math.min(22, 13 + (x2 - x1) * 0.08);
    const cx = (x1 + x2) / 2, cy = Math.max(y1, y2) + sag * 2;     // quadratic curve: its lowest point is `sag` below the boxes
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'chain-svg');
    svg.setAttribute('aria-hidden', 'true');
    function at(t) { const u = 1 - t; return [u * u * x1 + 2 * u * t * cx + t * t * x2, u * u * y1 + 2 * u * t * cy + t * t * y2]; }
    // walk the curve in equal steps, one link per step
    const pts = []; let len = 0, prev = at(0);
    for (let i = 0; i <= 200; i++) { const q = at(i / 200); len += Math.hypot(q[0] - prev[0], q[1] - prev[1]); pts.push([q[0], q[1], len]); prev = q; }
    const step = 8, count = Math.max(2, Math.round(len / step)), each = len / count;
    let j = 0;
    for (let k = 0; k < count; k++) {
      const want = (k + 0.5) * each;
      while (j < pts.length - 1 && pts[j][2] < want) j++;
      const p = pts[j], q = pts[Math.max(0, j - 1)];
      const ang = Math.atan2(p[1] - q[1], p[0] - q[0]) * 180 / Math.PI;
      const g = document.createElementNS(NS, 'g');
      g.setAttribute('transform', 'translate(' + p[0].toFixed(1) + ',' + p[1].toFixed(1) + ') rotate(' + ang.toFixed(1) + ')');
      if (k % 2 === 0) {   // a link seen face-on: an open oval ring
        const e = document.createElementNS(NS, 'ellipse');
        e.setAttribute('rx', 5.6); e.setAttribute('ry', 3.5); e.setAttribute('class', 'chain-ring');
        g.appendChild(e);
      } else {             // the next link seen edge-on: a short bar
        const r = document.createElementNS(NS, 'rect');
        r.setAttribute('x', -5.4); r.setAttribute('y', -1.6); r.setAttribute('width', 10.8); r.setAttribute('height', 3.2); r.setAttribute('rx', 1.6);
        r.setAttribute('class', 'chain-bar');
        g.appendChild(r);
      }
      svg.appendChild(g);
    }
    // a bolt on each box corner where the chain is fixed
    [[x1, y1], [x2, y2]].forEach(function (p) {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', p[0]); c.setAttribute('cy', p[1]); c.setAttribute('r', 3.2); c.setAttribute('class', 'chain-bolt');
      svg.appendChild(c);
    });
    box.appendChild(svg);
  }
  let entry = [];
  let busy = false;
  let flipRow = -1;           // only the row just entered gets the flip animation
  let wasOpen = null;         // which boxes were open last time (to animate unlocking)
  let worldShown = -1;

  function theme() {
    const w = Quest.world(save.level);
    if (w.index === worldShown) return;
    worldShown = w.index;
    document.body.style.setProperty('--tint', w.tint);
    document.body.dataset.fx = w.fx;
    if (Sounds.setWorld) Sounds.setWorld(w.music);
  }

  function render() {
    const c = C();
    const n = c.code.length;
    const v = view(c);
    theme();
    // chained-box levels are labelled EXTREME (label and colour only: their tries and coins are normal)
    const chained = mode === 'level' && !c.boss && Quest.plan(save.level).obstacle === 'chain';
    $('level').textContent = mode === 'daily' ? '📅 DAILY' : mode === 'race' ? '⚔️ MATCH' : (c.boss ? hardName() + ' LEVEL ' : chained ? 'EXTREME LEVEL ' : 'LEVEL ') + save.level;
    $('level').classList.toggle('boss', (!!c.boss || chained) && mode === 'level');
    ['hard', 'super', 'extreme'].forEach(function (k) { $('level').classList.toggle('tier-' + k, mode === 'level' && ((!!c.boss && hardTier().key === k) || (chained && k === 'extreme'))); });
    coinText($('coins'), '🪙 ' + save.coins);
    Ads.banner($('ad-banner'));          // hides it once Remove Ads is bought
    $('lives').textContent = unlimited() ? '∞' : save.lives;
    $('lives-chip').classList.toggle('full', save.lives >= LIVES_MAX && !unlimited());
    $('lives-chip').classList.toggle('inf', unlimited());
    document.body.style.setProperty('--bg', 'url("pictures/' + (((save.level - 1) % PICTURES) + 1) + '.jpg")');
    $('clue-card').classList.toggle('no-tools', mode !== 'level');

    // hint and eliminate buttons (beside the tries): show how many you own, never a price
    $('tools').classList.toggle('hidden', mode !== 'level');
    $('board').classList.toggle('with-tools', mode === 'level');
    [['hint-btn', save.hints], ['elim-btn', save.elims]].forEach(function (t) {
      const b = $(t[0]), n = b.querySelector('.tool-n');
      n.textContent = t[1];
      n.classList.toggle('hidden', !(t[1] > 0));
      b.disabled = !!c.done;
    });

    // the secret code
    const box = $('code');
    box.innerHTML = '';
    box.style.gridTemplateColumns = 'repeat(' + n + ', minmax(0, 50px))';
    const L = c.locks;
    const nowOpen = [];
    for (let i = 0; i < n; i++) {
      const t = document.createElement('div');
      t.className = 'code-box';
      const sym = document.createElement('span');
      sym.className = 'sym';
      nowOpen.push(v.open[i]);
      let cap = '';
      if (c.done) {
        sym.textContent = c.code[i];
        t.classList.add(c.done === 'won' ? 'found' : 'shown');
      } else if (!v.open[i] && L.padlock === i) {
        t.classList.add('locked', 'padlock'); sym.textContent = '🔒'; cap = 'FIND 🔑';
      } else if (!v.open[i] && L.web === i) {
        t.classList.add('locked', 'web'); sym.textContent = '🕸️'; cap = v.webHave + '/' + webNeed(c);
      } else if (!v.open[i] && L.chain && L.chain.indexOf(i) >= 0) {
        t.classList.add('locked', 'chain'); sym.textContent = v.known[i] ? c.code[i] : '⛓️'; cap = 'LINKED';
      } else if (v.known[i]) {
        sym.textContent = c.code[i];
        t.classList.add(v.told[i] ? 'told' : 'found');
      } else {
        sym.textContent = '?';
      }
      if (!c.done && L.ice === i) { t.classList.add('ice'); badge(t, '❄️', 'ice'); }
      if (!c.done && L.fog === i) { t.classList.add('fog'); badge(t, '🌫️', 'fog'); }
      if (cap) { const s = document.createElement('small'); s.textContent = cap; t.appendChild(s); }
      if (wasOpen && wasOpen[i] === false && v.open[i]) t.classList.add('unlocking');
      t.insertBefore(sym, t.firstChild);
      if (L.key === i && !c.done && !v.known[i] && L.padlock !== undefined && !v.open[L.padlock]) badge(t, '🔑', 'key');
      box.appendChild(t);
    }
    if (!c.done && L.chain && !v.open[L.chain[0]] && !v.open[L.chain[1]]) {
      drawChain(box, L.chain[0], L.chain[1]);
      requestAnimationFrame(function () { drawChain(box, L.chain[0], L.chain[1]); });
    }
    const unlocked = wasOpen && nowOpen.some(function (o, i) { return o && wasOpen[i] === false; });
    wasOpen = nowOpen;
    if (unlocked && !c.done) { Sounds.play('hint'); buzz([30, 40, 30]); toast('🔓 A box has been unlocked!'); }

    // guess grid
    const grid = $('grid');
    grid.innerHTML = '';
    const can = allowed(c);
    for (let r = 0; r < rowsOf(c); r++) {
      const row = document.createElement('div');
      row.className = 'row' + (r === flipRow ? ' reveal' : '');
      if (r >= can) {                                   // extra try, still locked
        row.classList.add('locked');
        for (let i = 0; i < n; i++) { const cell = document.createElement('div'); cell.className = 'cell'; row.appendChild(cell); }
        const tag = document.createElement('span'); tag.className = 'row-lock';
        if (r === can && !c.done) {
          row.classList.add('next');
          row.onclick = function () { offerExtra(false); };
          tag.textContent = '🔒 UNLOCK';
        } else tag.textContent = '🔒';
        row.appendChild(tag);
        grid.appendChild(row);
        continue;
      }
      const g = c.guesses[r];
      const m = g ? (c.srv ? c.kinds[r] : marks(g, c.code)) : null;
      for (let i = 0; i < n; i++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        if (g) {
          cell.textContent = g[i];
          let k = m[i];
          if (!c.done && !c.srv) {
            if (!v.open[i]) k = 'veiled';
            else if (iceHidden(c, r, i)) k = 'frozen';
            else if (L.fog === i && k !== 'hit') k = 'fogged';
          }
          cell.classList.add(k);
          cell.style.animationDelay = (i * 0.12) + 's';
        } else if (r === c.guesses.length && !c.done && r < can) {
          row.classList.add('active');
          if (entry[i] !== undefined) { cell.textContent = entry[i]; cell.classList.add('typed'); }
          if (L.ice === i && r % 2 === 0) cell.classList.add('ice-next');
        }
        row.appendChild(cell);
      }
      grid.appendChild(row);
    }
    $('enter').disabled = entry.length !== n;
    document.querySelectorAll('#keypad button[data-d]').forEach(function (b) {
      const gone = c.elim.indexOf(+b.dataset.d) >= 0;
      b.classList.toggle('gone', gone);
      b.disabled = gone;
    });
    fitGrid();
  }
  function badge(t, txt, cls) { const k = document.createElement('i'); k.className = 'badge ' + cls; k.textContent = txt; t.appendChild(k); }

  // make the guess boxes as big as the free space allows (small phones, long codes)
  function fitGrid() {
    const c = C();
    const n = c ? c.code.length : 4;
    const board = $('board');
    const open = c ? allowed(c) : MAX_TRIES;
    const rows = c ? rowsOf(c) : MAX_TRIES + EXTRA_TRIES;
    const free = board.clientHeight - (rows - 1) * 6;
    const byHeight = Math.floor(free / (open + (rows - open) * 0.55));   // locked rows are shorter
    // the boxes stretch to the width of the keypad; only their height is worked out here
    const h = Math.max(24, Math.min(TRY_BOX_MAX, byHeight));
    $('grid').style.setProperty('--cell', h + 'px');
    $('grid').style.setProperty('--cell-w', Math.floor(($('grid').clientWidth - (n - 1) * 7) / n) + 'px');
  }
  window.addEventListener('resize', function () { if (playing) fitGrid(); });

  // ======================= PLAYING ========================================
  function type(d) {
    const c = C();
    if (busy || c.done || entry.length >= c.code.length || c.elim.indexOf(d) >= 0) return;
    buzz(12);
    entry.push(d);
    c.entry = entry.slice(); store();
    render();
  }
  function back() {
    const c = C();
    if (busy || c.done) return;
    entry.pop();
    c.entry = entry.slice(); store();
    render();
  }
  function submit() {
    const c = C();
    if (busy || c.done) return;
    if (c.guesses.length >= allowed(c)) { offerExtra(true); return; }
    if (entry.length !== c.code.length) { shake($('grid')); buzz(60); return; }
    if (c.srv) { srvSubmit(); return; }
    c.guesses.push(entry.slice());
    flipRow = c.guesses.length - 1;
    const m = marks(entry, c.code);
    entry = []; c.entry = [];
    if (m.every(function (k) { return k === 'hit'; })) c.done = 'won';
    else if (c.guesses.length >= allowed(c) && (!c.extras || c.extra >= EXTRA_TRIES)) {
      c.done = 'lost';
      if (mode === 'level') { loseLife(); save.stats.clean = 0; }
    }
    if (c.done) c.ms = Date.now() - (c.startedAt || Date.now());
    store();
    busy = true;
    const keepLocks = wasOpen;          // let the flip finish before boxes unlock
    render();
    wasOpen = keepLocks;
    setTimeout(function () {
      busy = false;
      flipRow = -1;
      if (c.done === 'won') win();
      else if (c.done === 'lost') lose();
      else if (c.guesses.length >= allowed(c)) { Sounds.play('wrong'); buzz([20, 60, 20]); render(); offerExtra(true); }
      else {
        const shown = view(c), r = c.guesses.length - 1;
        const sawHit = m.some(function (k, i) { return k === 'hit' && shown.open[i] && !iceHidden(c, r, i); });
        Sounds.play(sawHit ? 'correct' : 'wrong'); buzz(sawHit ? 25 : [20, 60, 20]); render();
      }
    }, c.code.length * 120 + 450);
  }
  // the same, checked by the server: it sends back the colours, a win or a loss
  function srvSubmit() {
    const guess = entry.slice();
    busy = true;
    const name = mode === 'daily' ? 'daily-guess' : mode === 'race' ? 'match-guess' : 'level-guess';
    const data = mode === 'race' ? { id: raceId, digits: guess } : { digits: guess };
    Server.call(name, data).then(function (r) {
      const keepLocks = wasOpen;
      entry = [];
      if (C()) C().entry = [];
      applyView(r.view, mode !== 'level');
      if (mode === 'race' && r.match) setRace(raceId, r.match.mine);
      const c = C();
      entry = [];
      flipRow = c.guesses.length - 1;
      if (c.done === 'won' && mode === 'level') {   // the server counted the win (and this week's levels) once; the app only celebrates it
        const d = daily();
        if (DAILY_TARGETS.some(function (t) { return t.levels === d.wins; })) setTimeout(function () { toast('🎯 Daily target reached!'); }, 900);
      }
      render();
      wasOpen = keepLocks;
      const kinds = c.kinds[c.guesses.length - 1] || [];
      setTimeout(function () {
        busy = false;
        flipRow = -1;
        if (c.done === 'won') win();
        else if (c.done === 'lost') lose();
        else if (r.result.outOfTries) { Sounds.play('wrong'); buzz([20, 60, 20]); render(); offerExtra(true); }
        else {
          const sawHit = kinds.some(function (k) { return k === 'hit'; });   // only shown when that box is open and not frozen
          Sounds.play(sawHit ? 'correct' : 'wrong'); buzz(sawHit ? 25 : [20, 60, 20]); render();
        }
      }, c.code.length * 120 + 450);
    }, function (e) { busy = false; failed(e); render(); });
  }

  // ---- hints: each one shows one correct digit in its place ----
  function hint() {
    const c = C();
    if (c.done || busy || mode !== 'level') return;
    if (save.hints <= 0) { openHintShop(); return; }
    const v = view(c);
    const unknown = range(c.code.length).filter(function (i) { return !v.known[i]; });
    if (unknown.length <= 1) { toast('Only one digit left — you can do it!'); return; }
    if (c.srv) {
      busy = true;
      Server.call('level-hint').then(function (r) {
        busy = false;
        applyView(r.view);
        Sounds.play('hint');
        toast('💡 Box ' + (r.result.box + 1) + ' is ' + r.result.digit);
        render();
      }, function (e) { busy = false; failed(e); });
      return;
    }
    const openOnes = unknown.filter(function (i) { return v.open[i]; });
    const i = pick(openOnes.length ? openOnes : unknown);      // locked boxes last
    save.hints--;
    c.revealed.push(i);
    store();
    Sounds.play('hint');
    toast('💡 Box ' + (i + 1) + ' is ' + c.code[i]);
    render();
  }
  function openHintShop() {
    coinText($('shop-have'), 'You have ' + save.coins + ' 🪙');
    $('shop-title').textContent = 'HINT';
    coinText($('shop-buy'), 'BUY ' + HINT_PACK_SIZE + ' · ' + HINT_PACK_PRICE + ' 🪙');
    $('shop-buy').disabled = save.coins < HINT_PACK_PRICE;
    $('shop-short').textContent = '';
    $('shop-more').classList.toggle('hidden', save.coins >= HINT_PACK_PRICE);
    $('shop').classList.remove('hidden');
  }
  function buyHints() {
    if (save.coins < HINT_PACK_PRICE) return;
    if (SRV) {
      $('shop-buy').disabled = true;
      Server.call('shop-hints').then(function (r) {
        applyView(r.view, mode !== 'level');
        $('shop').classList.add('hidden'); Sounds.play('hint'); rewardFx({ hints: HINT_PACK_SIZE }); render();
      }, function (e) { $('shop-buy').disabled = false; failed(e); });
      return;
    }
    save.coins -= HINT_PACK_PRICE;
    save.hints += HINT_PACK_SIZE;
    store();
    $('shop').classList.add('hidden');
    Sounds.play('hint');
    rewardFx({ hints: HINT_PACK_SIZE });
    render();
  }
  // watch an ad (1 minute) for one free hint or eliminate
  function toolByAd(modal, give) {
    $(modal).classList.add('hidden');
    if (SRV) {                                     // a verified ad: one free hint / eliminate (only when you have none)
      const kind = modal === 'elim-modal' ? 'elim' : 'hint';
      Ads.earn(kind, function (r) { if (!r) return; Sounds.play('hint'); toast(kind === 'hint' ? '+1 hint!' : '+1 eliminate!'); render(); }, musicHooks);
      return;
    }
    Ads.reward(function (watched) {
      if (!watched) { toast('No ad available right now'); return; }
      give(); store();
      Sounds.play('hint');
      render();
    }, { seconds: TOOL_AD_SECONDS, before: musicHooks.before, after: musicHooks.after });
  }

  // ---- eliminate: takes 3 digits that are NOT in the code off the keypad ----
  function elimLeft(c) { return range(10).filter(function (d) { return c.code.indexOf(d) < 0 && c.elim.indexOf(d) < 0; }); }
  // how many wrong digits are still on the keypad (the code never repeats a digit)
  function elimCount(c) { return c.srv ? 10 - c.code.length - c.elim.length : elimLeft(c).length; }
  function openElim() {
    const c = C();
    if (c.done || busy || mode !== 'level') return;
    if (!elimCount(c)) { toast('All the wrong digits are already gone!'); return; }
    if (save.elims > 0) { useElim(); return; }
    coinText($('el-have'), 'You have ' + save.coins + ' 🪙');
    $('el-title').textContent = 'ELIMINATE';
    coinText($('el-use'), 'BUY ' + ELIM_PACK_SIZE + ' · ' + ELIM_PACK_PRICE + ' 🪙');
    $('el-use').disabled = save.coins < ELIM_PACK_PRICE;
    $('el-more').classList.toggle('hidden', save.coins >= ELIM_PACK_PRICE);
    $('elim-modal').classList.remove('hidden');
  }
  function buyElims() {
    if (save.coins < ELIM_PACK_PRICE) return;
    if (SRV) {
      $('el-use').disabled = true;
      Server.call('shop-elims').then(function (r) {
        applyView(r.view, mode !== 'level');
        $('elim-modal').classList.add('hidden'); Sounds.play('hint'); rewardFx({ wands: ELIM_PACK_SIZE }); render();
      }, function (e) { $('el-use').disabled = false; failed(e); });
      return;
    }
    save.coins -= ELIM_PACK_PRICE;
    save.elims += ELIM_PACK_SIZE;
    store();
    $('elim-modal').classList.add('hidden');
    Sounds.play('hint');
    rewardFx({ wands: ELIM_PACK_SIZE });
    render();
  }
  function useElim() {
    const c = C();
    if (save.elims <= 0) return;
    if (c.srv) {
      busy = true;
      Server.call('level-eliminate').then(function (r) {
        busy = false;
        applyView(r.view);            // also takes the gone digits out of what was typed
        $('elim-modal').classList.add('hidden');
        Sounds.play('hint'); buzz([30, 40, 30]);
        toast('🪄 ' + r.result.gone.join(', ') + ' are not in the code');
        render();
      }, function (e) { busy = false; failed(e); });
      return;
    }
    save.elims--;
    const gone = shuffle(elimLeft(c)).slice(0, ELIMINATE_DIGITS);
    c.elim = c.elim.concat(gone);
    entry = entry.filter(function (d) { return gone.indexOf(d) < 0; }); c.entry = entry.slice();
    stat('elims');
    store();
    $('elim-modal').classList.add('hidden');
    Sounds.play('hint'); buzz([30, 40, 30]);
    toast('🪄 ' + gone.sort().join(', ') + ' are not in the code');
    render();
  }

  // ---- extra tries: 2 locked rows, each opened with an ad or coins ----
  let extraOut = false;
  function offerExtra(out) {
    const c = C();
    if (c.done || !c.extras || c.extra >= EXTRA_TRIES) return;
    extraOut = !!out;
    $('ex-title').textContent = out ? 'OUT OF TRIES' : 'UNLOCK A TRY';
    coinText($('ex-coins'), 'USE ' + EXTRA_TRY_PRICE + ' 🪙');
    $('ex-coins').disabled = save.coins < EXTRA_TRY_PRICE;
    $('ex-more').classList.toggle('hidden', save.coins >= EXTRA_TRY_PRICE);
    $('ex-close').textContent = out ? 'GIVE UP' : 'NOT NOW';
    $('extra-modal').classList.remove('hidden');
  }
  function addTry() {
    const c = C();
    if (c.done || c.extra >= EXTRA_TRIES) return;
    c.extra++;
    store();
    $('extra-modal').classList.add('hidden');
    Sounds.play('hint');
    buzz([30, 40, 30]);
    toast('🔓 Try unlocked!');
    render();
  }
  function extraByAd() {
    if (SRV) {
      Ads.earn('extra', function (r) {
        if (!r) return;
        $('extra-modal').classList.add('hidden');
        Sounds.play('hint'); buzz([30, 40, 30]); toast('🔓 Try unlocked!'); render();
      }, musicHooks);
      return;
    }
    Ads.reward(function (watched) {
      if (watched) addTry(); else toast('No ad available right now');
    }, musicHooks);
  }
  function extraByCoins() {
    if (save.coins < EXTRA_TRY_PRICE) return;
    if (C().srv) {
      $('ex-coins').disabled = true;
      Server.call('level-unlock', { method: 'coins' }).then(function (r) {
        applyView(r.view);
        $('extra-modal').classList.add('hidden');
        Sounds.play('hint'); buzz([30, 40, 30]); toast('🔓 Try unlocked!'); render();
      }, function (e) { $('ex-coins').disabled = false; failed(e); });
      return;
    }
    save.coins -= EXTRA_TRY_PRICE;
    addTry();
  }
  function extraClose() {
    $('extra-modal').classList.add('hidden');
    const c = C();
    if (extraOut && !c.done && c.guesses.length >= allowed(c) && c.srv) {
      Server.call('level-giveup').then(function (r) { applyView(r.view); lose(); }, function (e) { failed(e); });
      return;
    }
    if (extraOut && !c.done && c.guesses.length >= allowed(c)) {
      c.done = 'lost'; loseLife(); save.stats.clean = 0; store(); lose();
    }
  }

  // STARS: by tries, then one less if the level took longer than the normal time
  //   won before the last normal try -> 3, on the last normal try -> 2, on an extra try -> 1
  //   normal time = PAR_SECONDS_PER_DIGIT for each digit of the code (4 digits = 1:40)
  function parMs(c) { return c.code.length * PAR_SECONDS_PER_DIGIT * 1000; }
  function stars() {
    const c = C(), n = c.guesses.length;
    if (c.srv) return c.stars || 1;          // worked out by the server
    let s = n < c.base ? 3 : n === c.base ? 2 : 1;
    if ((c.ms || 0) > parMs(c)) s--;
    return Math.max(1, s);
  }
  // the level clock only runs while the level is on screen
  function pauseClock() {
    const c = save && save.cur;
    if (mode === 'level' && c && !c.done && !c.pausedAt) {
      c.pausedAt = Date.now(); store();
      if (c.srv) Server.call('level-pause', {}, { quiet: true }).catch(function () { /* the next guess restarts it anyway */ });
    }
  }
  function resumeClock() {
    const c = save && save.cur;
    if (c && c.pausedAt) {
      if (c.startedAt) c.startedAt += Date.now() - c.pausedAt; delete c.pausedAt; store();
      if (c.srv) Server.call('level-resume', {}, { quiet: true }).catch(function () { /* ignore */ });
    }
  }

  // ======================= WIN / LOSE =====================================
  function win() {
    if (mode !== 'level') { finishSpecial(true); return; }
    const c = save.cur;
    const s = stars();
    const closeCall = c.guesses.length === allowed(c) && allowed(c) > 1;
    if (!c.paid) {                     // count everything only once, even after a reload
      c.paid = true;
      save.stars += s;
      save.wins++;
      save.chestStars += s;
      const d = daily();
      d.wins++;
      if (c.guesses.length === 1) stat('oneTry');
      if (c.guesses.length <= 2) stat('quick');
      if (!c.revealed.length && !c.elim.length) { stat('clean'); save.stats.cleanBest = Math.max(save.stats.cleanBest || 0, save.stats.clean); }
      else save.stats.clean = 0;
      ['padlock', 'web', 'ice', 'chain', 'fog'].forEach(function (k) { if (c.locks[k] !== undefined) stat(k + 's'); });
      if (c.boss) stat('bosses');
      if (closeCall) stat('closeCalls');
      store();
      if (DAILY_TARGETS.some(function (t) { return t.levels === d.wins; })) setTimeout(function () { toast('🎯 Daily target reached!'); }, 900);
      if (typeof App !== 'undefined' && App.onWin) App.onWin();
    }
    const pay = WIN_COINS * (c.boss ? BOSS_COIN_TIMES : 1);
    Sounds.playWin(4000);
    buzz([40, 60, 40, 60, 120]);
    confetti();
    render();
    showModal({
      icon: c.boss ? '🔥' : '🔓', title: c.boss ? hardName() + ' LEVEL CLEARED!' : 'ESCAPED!', cls: 'won' + (closeCall ? ' close' : ''),
      stars: s,
      line: 'The code was ' + c.code.join('') + '  ·  ⏱ ' + clockText(c.ms) + '  ·  ' + c.guesses.length + (c.guesses.length === 1 ? ' try' : ' tries'),
      extra: closeCall ? '😅 CLOSE CALL!' : '',
      coins: '+' + pay + ' 🪙',
      button: '▶ WATCH AD · GET ' + (pay * 2) + ' 🪙', action: watchForDouble,
      button2: 'CLAIM REWARD · ' + pay + ' 🪙', action2: function () { collect(1); }
    });
  }
  function watchForDouble() {
    if (SRV) {
      if (collecting) return;
      collecting = true;
      $('m-button').disabled = true; $('m-button2').disabled = true;
      Ads.earn('double', function (r, view) {
        collecting = false;
        if (!r) { $('m-button').disabled = false; $('m-button2').disabled = false; return; }
        collected(r, view);
      }, musicHooks);
      return;
    }
    Ads.reward(function (watched) {
      if (watched) collect(2);
      else toast('No ad available right now');
    }, musicHooks);
  }
  let nextView = null;                 // server: the next level, put in once the win pop-up closes
  function collect(times) {
    const c = save.cur;
    if (c.collected) return;
    if (c.srv) {
      if (collecting) return;
      collecting = true;
      $('m-button').disabled = true; $('m-button2').disabled = true;
      Server.call('level-collect').then(function (r) {
        collecting = false;
        collected(r.result, r.view);
      }, function (e) {
        collecting = false;
        $('m-button').disabled = false; $('m-button2').disabled = false;
        failed(e);
      });
      return;
    }
    c.collected = true;
    const amount = WIN_COINS * (c.boss ? BOSS_COIN_TIMES : 1) * times;
    save.coins += amount;
    store();
    $('m-button').disabled = true;
    $('m-button2').disabled = true;
    coinBurst(amount);
    render();
    setTimeout(function () {
      hideModal();
      if (adAfterLevel(save.level) && !save.noAds) Ads.interstitial(next, musicHooks);   // the ad comes AFTER the coins
      else next();
    }, 1100);
  }
  // server: the coins are paid (normal or doubled by a verified ad) -> the next level
  function collected(res, view) {
    const c = save.cur;
    c.collected = true;
    nextView = view;
    save.coins = view.coins; store();
    coinBurst(res.paid);
    render();
    setTimeout(function () {
      hideModal();
      if (res.adAfter) Ads.interstitial(next, musicHooks);   // the ad comes AFTER the coins
      else next();
    }, 1100);
  }
  function lose() {
    if (mode !== 'level') { finishSpecial(false); return; }
    const c = save.cur;
    Sounds.play('wrong');
    buzz([200, 80, 200]);
    render();
    const any = canPlay();
    showModal({
      icon: '💔', title: 'LOCKED IN', cls: 'lost',
      line: 'The code was ' + c.code.join(''),
      extra: unlimited() ? '❤️ ∞ Unlimited lives — no life lost!' : any ? save.lives + ' ❤️ left' : 'You are out of lives!',
      button: any ? 'TRY AGAIN ↻' : 'GET LIVES ❤️', action: any ? retry : function () { App.livesModal(); },
      button2: 'HOME', action2: function () { App.home(); }
    });
    if (!any) setTimeout(function () { App.livesModal(); }, 700);
  }
  // daily puzzle / race finished: send the result, show where to see the ranking
  function finishSpecial(won) {
    const c = C();
    const isDaily = mode === 'daily', id = raceId;
    if (!c.paid && !c.srv) {
      c.paid = true;
      if (won && isDaily) { save.coins += DAILY_COINS; stat('dailies'); }
      store();
      const me = { name: save.name, avatar: save.avatar, tries: won ? c.guesses.length : 99, ms: c.ms || 0, done: true, paid: true };
      if (isDaily) { if (won) Board.dailyPush(c.day, save.pid, me); }
      else Board.raceSubmit(id, save.pid, me, function (ok) { if (ok && Extras.settleRace) Extras.settleRace(id); });
    }
    if (won) { Sounds.playWin(3000); buzz([40, 60, 40, 60, 120]); confetti(); } else { Sounds.play('wrong'); buzz([200, 80, 200]); }
    render();
    const n = c.guesses.length;
    showModal({
      icon: won ? (isDaily ? '📅' : '⚔️') : '💔', title: won ? 'SOLVED!' : 'LOCKED IN', cls: won ? 'won' : 'lost',
      line: won ? 'Cracked in ' + n + ' ' + (n === 1 ? 'try' : 'tries') + ' · ' + clockText(c.ms) : 'The code was ' + c.code.join(''),
      coins: won && isDaily ? '+' + DAILY_COINS + ' 🪙' : '',
      button: isDaily ? '🏆 SEE RANKING' : '⚔️ SEE RESULT',
      action: function () { hideModal(); App.home(function () { if (isDaily) Extras.dailyBoard(); else Extras.raceResult(id); }); },
      button2: 'HOME', action2: function () { App.home(); }
    });
    if (SRV && won && !isDaily) Extras.watchWin(id);     // the reward pop-up opens as soon as the match result is known
  }
  function clockText(ms) { const t = Math.round((ms || 0) / 1000); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); }
  function next() {
    if (SRV) {                          // the server has already moved on to the next level
      if (nextView) { applyView(nextView); nextView = null; }
      entry = []; wasOpen = null;
      hideModal();
      if (!save.cur) { App.home(); return; }
      render(); bossIntro(); maybeTour();
      return;
    }
    save.level++; newPuzzle(); hideModal(); render(); bossIntro(); maybeTour(); Board.push(save);   // new level on the leaderboard straight away
  }
  let collecting = false;
  function retry() {
    if (!canPlay()) { App.livesModal(); return; }
    if (SRV) {
      Server.call('level-start').then(function (r) {
        applyView(r.view); entry = []; wasOpen = null; hideModal(); render(); maybeTour();
      }, function (e) { failed(e); });
      return;
    }
    newPuzzle(); hideModal(); render(); maybeTour();
  }
  function hardTier() { return Quest.tier(save.level) || { key: 'hard', name: 'HARD' }; }
  function hardName() { return hardTier().name; }
  function bossIntro() { if (save.cur.boss && save.seen.boss) toast('🔥 ' + hardName() + ' LEVEL — ' + BOSS_TRIES + ' tries, ×' + BOSS_COIN_TIMES + ' coins!'); }
  function buzz(p) { if (typeof App !== 'undefined') App.buzz(p); }

  // ======================= GUIDED INSTRUCTIONS ============================
  function howToPlay(onEnd) {
    const n = C().code.length, lv = mode === 'level';
    Tour.start([
      { title: 'WELCOME TO CODE HUNT: ESCAPE', text: 'Every level hides a secret code. Crack it to escape!' },
      { el: '#code', title: 'THE SECRET CODE', text: 'These ' + n + ' boxes hide the code. Every digit is different.' },
      { el: '#keypad', title: 'TYPE A GUESS', text: 'Tap ' + n + ' digits, then ✓ to try them.' },
      { el: function () { return document.querySelector('#grid .row'); }, title: 'READ THE COLOURS',
        html: '<span class="dot hit">7</span> right digit, right place<br><span class="dot near">3</span> in the code, wrong place<br><span class="dot miss">5</span> not in the code' },
      lv && { el: function () { return document.querySelector('#grid .row.locked'); }, title: 'LOCKED TRIES',
        text: 'You have ' + MAX_TRIES + ' tries. Tap UNLOCK for up to ' + EXTRA_TRIES + ' more — watch an ad or pay ' + EXTRA_TRY_PRICE + ' 🪙.' },
      lv && { el: '#hint-btn', title: 'HINTS', text: 'Stuck? A hint shows one digit in its place.' },
      lv && { el: '#elim-btn', title: 'ELIMINATE 🪄', text: 'Takes ' + ELIMINATE_DIGITS + ' digits that are not in the code off the keypad.' },
      lv && { el: '#lives-chip', title: 'LIVES', text: 'Losing a level costs a life ❤️. One comes back every ' + LIFE_REGEN_MINUTES + ' minutes.' }
    ].filter(Boolean), function () { save.seenHelp = true; if (lv) save.seen.elim = true; store(); if (onEnd) onEnd(); });
  }
  function once(key, steps, onEnd) {
    Tour.start(steps, function () { save.seen[key] = true; store(); if (onEnd) onEnd(); });
  }
  const TOURS = [
    { key: 'elim', when: function () { return mode === 'level'; }, steps: function () { return [
      { el: '#elim-btn', title: 'NEW: ELIMINATE 🪄', text: 'Takes ' + ELIMINATE_DIGITS + ' digits that are not in the code off the keypad.' }]; } },
    { key: 'boss', when: function () { return C().boss; }, steps: function () { return [
      { el: '#level', title: hardName() + ' LEVEL 🔥', text: 'Comes every 7 levels. Only ' + BOSS_TRIES + ' tries — but it pays ×' + BOSS_COIN_TIMES + ' coins!' }]; } },
    { key: 'padlock', sel: '#code .code-box.padlock', steps: function () { return [
      { el: '#code .code-box.padlock', title: 'PADLOCK 🔒', text: 'This box is locked: your guesses won’t show its colour.' },
      { el: function () { const k = document.querySelector('#code .badge.key'); return k && k.parentNode; }, title: 'FIND THE KEY 🔑',
        text: 'Get the right digit in the box with the key (it turns green) and the padlock opens. A hint opens it too.' }]; } },
    { key: 'web', sel: '#code .code-box.web', steps: function () { return [
      { el: '#code .code-box.web', title: 'SPIDER WEB 🕸️', text: 'The web hides this box’s colour. Find ' + WEB_BREAKS_AFTER +
        ' other digits (green) and it breaks — the counter shows how many you have. A hint breaks it too.' }]; } },
    { key: 'ice', sel: '#code .code-box.ice', steps: function () { return [
      { el: '#code .code-box.ice', title: 'ICE BOX ❄️', text: 'This box is frozen on your 1st, 3rd and 5th guess — its colour only shows on the 2nd, 4th and 6th.' },
      { el: function () { return document.querySelector('#grid .row.active'); }, title: 'PLAN YOUR GUESSES', text: 'Frozen guesses still count. Use them to test the other boxes!' }]; } },
    { key: 'chain', sel: '#code .code-box.chain', steps: function () { return [
      { el: '#code', title: 'CHAINED BOXES ⛓️', text: 'Two boxes are linked. Their colours stay hidden until you get BOTH right in the same guess.' }]; } },
    { key: 'fog', sel: '#code .code-box.fog', steps: function () { return [
      { el: '#code .code-box.fog', title: 'FOG 🌫️', text: 'In this box yellow and grey look the same. Green still shines through when you are right.' }]; } },
    { key: 'daily', when: function () { return mode === 'daily'; }, steps: function () { return [
      { el: '#level', title: 'DAILY PUZZLE 📅', text: 'Everyone gets the same code today. ' + DAILY_TRIES + ' tries, no hints — fewest tries wins the day!' }]; } },
    { key: 'race', when: function () { return mode === 'race'; }, steps: function () { return [
      { el: '#level', title: 'MATCH ⚔️', text: 'You and your friend crack the same code. Fewest tries wins — if it’s a tie, the faster one wins.' }]; } }
  ];
  // shows the right instructions the first time something new appears
  function maybeTour() {
    setTimeout(function () {
      const c = C();
      if (!playing || busy || Tour.active() || c.done) return;
      if (!$('modal').classList.contains('hidden') || !$('extra-modal').classList.contains('hidden')) return;
      const run = function () { maybeTour(); };
      if (!save.seenHelp) { howToPlay(run); return; }
      for (let i = 0; i < TOURS.length; i++) {
        const t = TOURS[i];
        if (save.seen[t.key]) continue;
        if (t.when ? t.when() : document.querySelector(t.sel)) { once(t.key, t.steps(), run); return; }
      }
    }, 450);
  }

  // music goes quiet while an ad plays
  let savedVolume = null;
  const musicHooks = {
    before: function () {
      try { savedVolume = parseFloat(localStorage.getItem('ctc-music-volume') || '0.18'); } catch (e) { savedVolume = 0.18; }
      Sounds.setVolume(0);
    },
    after: function () { if (savedVolume !== null) Sounds.setVolume(savedVolume); savedVolume = null; }
  };

  // ======================= LITTLE HELPERS =================================
  function shake(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  let toastTimer = null;
  function toast(text) {
    const t = $('toast');
    coinText(t, text);
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  function showModal(o) {
    const m = $('modal');
    m.className = 'modal ' + o.cls;
    $('m-icon').textContent = o.icon;
    $('m-title').textContent = o.title;
    $('m-stars').textContent = o.stars ? '★'.repeat(o.stars) + '☆'.repeat(3 - o.stars) : '';
    $('m-line').textContent = o.line;
    $('m-extra').textContent = o.extra || '';
    $('m-coins').classList.toggle('hidden', !o.coins);
    coinText($('m-coins'), o.coins || '');
    const b = $('m-button');
    coinText(b, o.button); b.onclick = o.action; b.disabled = false;
    const b2 = $('m-button2');
    b2.classList.toggle('hidden', !o.button2);
    coinText(b2, o.button2 || ''); b2.onclick = o.action2 || null; b2.disabled = false;
  }
  function hideModal() { $('modal').className = 'modal hidden'; $('confetti').innerHTML = ''; }
  function confetti() {
    const box = $('confetti');
    box.innerHTML = '';
    if (typeof Style !== 'undefined' && Style.victory(box)) return;   // a Style Shop victory animation
    const colours = ['#25e06b', '#ffc933', '#ff5c8a', '#4cc9ff', '#ffffff'];
    for (let i = 0; i < 60; i++) {
      const p = document.createElement('i');
      p.style.left = (Math.random() * 100) + '%';
      p.style.background = pick(colours);
      p.style.animationDelay = (Math.random() * 0.8) + 's';
      p.style.animationDuration = (1.8 + Math.random() * 1.6) + 's';
      box.appendChild(p);
    }
  }
  function coinBurst(amount) {
    coinText($('m-coins'), '+' + amount + ' 🪙');
    $('m-coins').classList.remove('pop'); void $('m-coins').offsetWidth; $('m-coins').classList.add('pop');
    const chip = $('coins');
    chip.classList.remove('pop'); void chip.offsetWidth; chip.classList.add('pop');
    Sounds.play('correct');
  }

  // ======================= START ==========================================
  function init() {
    // saves from the version with clue boxes: start that level again with a fresh code
    // and a level still holding an old 5- or 6-digit code (from before every code became 4 digits) gets a fresh 4-digit code
    if (!SRV && (!save.cur || save.cur.parts || (!save.cur.done && save.cur.code.length !== digitsForLevel(save.level)))) newPuzzle();
    if (SRV && save.cur && !save.cur.srv) save.cur = null;
    const pad = $('keypad');
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'enter'].forEach(function (k) {
      const b = document.createElement('button');
      if (k === 'back') { b.id = 'back'; b.textContent = '⌫'; b.setAttribute('aria-label', 'Delete'); b.onclick = back; }
      else if (k === 'enter') { b.id = 'enter'; b.textContent = '✓'; b.setAttribute('aria-label', 'Try this code'); b.onclick = submit; }
      else { b.dataset.d = k; b.textContent = k; b.onclick = function () { type(+k); }; }
      pad.appendChild(b);
    });
    $('hint-btn').onclick = hint;
    $('elim-btn').onclick = openElim;
    $('el-use').onclick = buyElims;
    $('el-ad').onclick = function () { toolByAd('elim-modal', function () { save.elims++; rewardFx({ wands: 1 }); }); };
    $('shop-ad').onclick = function () { toolByAd('shop', function () { save.hints++; rewardFx({ hints: 1 }); }); };
    $('el-close').onclick = function () { $('elim-modal').classList.add('hidden'); };
    $('shop-buy').onclick = buyHints;
    $('shop-close').onclick = function () { $('shop').classList.add('hidden'); };
    $('help-btn').onclick = function () { if (!Tour.active()) howToPlay(); };
    $('help-close').onclick = function () { $('help').classList.add('hidden'); };
    $('home-btn').onclick = function () { App.home(); };
    $('lives-chip').onclick = function () { App.livesModal(); };
    $('ex-ad').onclick = extraByAd;
    $('ex-coins').onclick = extraByCoins;
    $('ex-close').onclick = extraClose;
    ['shop-more', 'el-more', 'ex-more'].forEach(function (id) {
      $(id).onclick = function () { ['shop', 'elim-modal', 'extra-modal'].forEach(function (m) { $(m).classList.add('hidden'); }); App.goShop(); };
    });
    Ads.banner($('ad-banner'));
    document.addEventListener('keydown', function (e) {
      if (!playing) return;
      if (/^[0-9]$/.test(e.key)) type(+e.key);
      else if (e.key === 'Backspace') back();
      else if (e.key === 'Enter') { if (document.querySelectorAll('.modal:not(.hidden)').length === 0) submit(); }
    });
    // stop double-tap zoom on iPhone while tapping keys fast
    document.addEventListener('dblclick', function (e) { e.preventDefault(); }, { passive: false });

    if (SRV) {                         // the server sends the real state; until then nothing can be played
      ready = false;
      connect().catch(function () { /* the connect screen is showing */ });
    } else {
      const c = save.cur;
      if (c.done === 'won' && c.collected) { save.level++; newPuzzle(); }   // closed during the level-break ad
    }
    regenLives();
    setInterval(regenLives, 15000);
  }

  // open the quest (default), today's daily puzzle or a race. false = can't play now.
  let playing = false;
  function open(which, id) {
    regenLives();
    if (SRV && which === 'daily') return openDaily();
    if (SRV && which === 'race') return openRace(id);
    if (SRV) return openSrv();
    mode = which || 'level';
    raceId = id || null;
    if (mode === 'daily') dailyPuzzle();
    if (mode === 'race') racePuzzle(id);
    const c = C();
    if (mode === 'level') {
      if (!canPlay() && (c.done === 'lost' || c.guesses.length === 0)) { App.livesModal(); return false; }
      if (c.done === 'lost') newPuzzle();
    } else if (c.done) {                 // already played: show the result instead
      mode = 'level';
      if (which === 'daily') Extras.dailyBoard(); else Extras.raceResult(id);
      return false;
    }
    const p = C();
    if (mode === 'level') resumeClock();
    if (!p.startedAt) { p.startedAt = Date.now(); store(); }
    return show(p);
  }
  // the quest with the server: carry on with the level, or ask the server for one
  function openSrv() {
    mode = 'level'; raceId = null;
    const c = save.cur;
    if (!ready) { Server.offline(connect); return false; }
    if (!canPlay() && (!c || c.done === 'lost' || c.guesses.length === 0)) { App.livesModal(); return false; }
    if (c && c.done !== 'lost' && !(c.done === 'won' && c.collected)) { resumeClock(); return show(c); }
    $('code').innerHTML = ''; $('grid').innerHTML = '';
    Server.call('level-start').then(function (r) {
      applyView(r.view);
      if (save.cur) show(save.cur); else App.home();
    }, function (e) { failed(e); App.home(); });
    return true;
  }
  // today's daily puzzle from the server (the code stays on the server until you finish)
  function openDaily() {
    if (!ready) { Server.offline(connect); return false; }
    const dp = save.dp;
    if (dp && dp.srv && dp.day === utcDay() && dp.done) { Extras.dailyBoard(); return false; }
    mode = 'daily'; raceId = null;
    if (dp && dp.srv && dp.day === utcDay()) return show(dp);
    $('code').innerHTML = ''; $('grid').innerHTML = '';
    Server.call('daily-start').then(function (r) {
      applyView(r.view, true);
      if (mode === 'daily' && save.dp) show(save.dp); else if (mode === 'daily') App.home();
    }, function (e) { failed(e); App.home(); });
    return true;
  }
  // your turn in a match (you have already paid to join it); the clock starts now
  function openRace(id) {
    if (!ready) { Server.offline(connect); return false; }
    mode = 'race'; raceId = id;
    $('code').innerHTML = ''; $('grid').innerHTML = '';
    Server.call('match-play', { id: id }).then(function (r) {
      applyView(r.view, true);
      if (r.match) setRace(id, r.match.mine);
      const c = save.races[id];
      if (mode !== 'race' || raceId !== id) return;
      if (!c) { App.home(function () { Extras.raceResult(id); }); return; }
      if (c.done) { mode = 'level'; App.home(function () { Extras.raceResult(id); }); return; }   // already played
      show(c);
    }, function (e) { failed(e); App.home(); });
    return true;
  }
  function comingSoon() { toast('⏳ Coming in the next update'); }
  function show(p) {
    playing = true;
    wasOpen = null;
    entry = (p.entry || []).slice();
    render();
    if (p.done === 'won') win();
    else if (p.done === 'lost' && mode !== 'level') lose();
    else if (!p.done && p.guesses.length >= allowed(p)) offerExtra(true);
    else if (mode === 'level' && p.guesses.length === 0) bossIntro();
    maybeTour();
    return true;
  }
  function close() {
    pauseClock();
    playing = false; Tour.stop(); hideModal();
    ['shop', 'extra-modal', 'elim-modal'].forEach(function (id) { $(id).classList.add('hidden'); });
    mode = 'level'; raceId = null;
  }

  window.addEventListener('resize', function () {
    const c = playing && C(); if (!c || c.done || !c.locks || !c.locks.chain || !$('code').querySelector('.chain-svg')) return;
    drawChain($('code'), c.locks.chain[0], c.locks.chain[1]);
  });
  document.addEventListener('visibilitychange', function () { if (!playing) return; if (document.hidden) pauseClock(); else if (mode === 'level') resumeClock(); });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  return Server.dev({
    data: function () { return save; }, persist: store, open: open, close: close,
    render: function () { if (playing) render(); },
    regenLives: regenLives, nextLifeIn: nextLifeIn, refillLives: refillLives, randomName: randomName,
    addCoins: function (n) { if (SRV) return; save.coins += n; store(); },     // server: coins only come from the server
    buyHints: function () { if (SRV || save.coins < HINT_PACK_PRICE) return false; save.coins -= HINT_PACK_PRICE; save.hints += HINT_PACK_SIZE; store(); return true; },
    srv: SRV, ready: function () { return ready; }, applyView: applyView, claimDailyAll: claimDailyAll, yesterday: yesterday,
    adsSoon: adsSoon, comingSoon: comingSoon, failed: failed,
    afterRefill: function () { if (playing && mode === 'level' && save.cur.done === 'lost') retry(); },
    daily: daily, dailyReady: dailyReady, claimDaily: claimDaily, DAILY_TARGETS: DAILY_TARGETS,
    unlimited: unlimited, unlimitedLeft: unlimitedLeft, canPlay: canPlay, useInfPass: useInfPass, INF_PASSES: INF_PASSES,
    adDay: adDay, adWatched: adWatched, AD_LADDER: AD_LADDER,
    today: today, utcDay: utcDay, stat: stat,
    dailyState: function () { return save.dp && save.dp.day === utcDay() ? save.dp : null; },
    raceState: function (id) { return save.races[id] || null; },
    inProgress: function () { const c = save.cur; return !!c && !c.done && (c.guesses.length > 0 || (c.entry || []).length > 0); },
    toast: toast, rewardFx: rewardFx, musicHooks: musicHooks, LIVES_MAX: LIVES_MAX, LIFE_REFILL_PRICE: LIFE_REFILL_PRICE, AD_COINS: AD_COINS,
    HINT_PACK_PRICE: HINT_PACK_PRICE, HINT_PACK_SIZE: HINT_PACK_SIZE,
    START_COINS: START_COINS, DAILY_DIGITS: DAILY_DIGITS, DAILY_TRIES: DAILY_TRIES, DAILY_COINS: DAILY_COINS, RACE_TRIES: RACE_TRIES, RACE_FEE: RACE_FEE, RACE_MAX: RACE_MAX,
    // testing helpers
    noAds: function () { return !!save.noAds; }
  }, {                                 // test shortcuts: developer tools only (server.js)
    _state: function () { return save; },
    _render: function () { wasOpen = null; render(); },
    _new: function () { newPuzzle(); if (playing) render(); },
    _view: function () { return view(C()); },
    _reset: function () { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } location.reload(); }
  });
})();

// Works offline and can be added to the home screen (only over https / localhost).
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(function () { /* not important */ });
}

// ---- no zooming: phones zoom in when a text box is tapped and can stay zoomed afterwards ----
(function () {
  const meta = document.querySelector('meta[name="viewport"]');
  if (!meta) return;
  const base = meta.getAttribute('content');
  function typing() { const a = document.activeElement; return a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); }
  function resetZoom() {
    // changing the viewport tag makes the phone redo its zoom, back to 100%
    meta.setAttribute('content', base.replace('initial-scale=1,', 'initial-scale=0.99,'));
    setTimeout(function () {
      meta.setAttribute('content', base);
      window.scrollTo(0, 0); document.documentElement.scrollTop = 0; document.body.scrollTop = 0;
    }, 60);
  }
  document.addEventListener('focusout', function (e) {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) setTimeout(function () { if (!typing()) resetZoom(); }, 120);
  });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });   // no pinch zoom on iPhone
  if (window.visualViewport) window.visualViewport.addEventListener('resize', function () {
    if (window.visualViewport.scale > 1.01 && !typing()) resetZoom();
  });
  window.addEventListener('pageshow', function () { if (window.visualViewport && window.visualViewport.scale > 1.01) resetZoom(); });
})();
