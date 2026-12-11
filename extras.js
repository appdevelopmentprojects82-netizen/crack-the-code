/* ==========================================================================
   EXTRAS - login streak, star chests, achievements, keypad styles,
            daily puzzle and race-a-friend screens
   ========================================================================== */
'use strict';

// ---------------- SETTINGS (easy to change) ----------------
// LOGIN STREAK: a reward for every day in a row the game is opened (then it starts again at day 1)
const STREAK_REWARDS = [
  { coins: 25 }, { coins: 40 }, { coins: 50 }, { coins: 75 }, { coins: 100 }, { coins: 150 }, { coins: 250, elims: 1 }
];
// STAR CHESTS: every CHEST_STARS stars collected opens a chest
const CHEST_STARS = 30;
const CHEST_COINS = [100, 250];          // random coins between these
const CHEST_HINT_CHANCE = 0.5;           // chance of a free hint
const CHEST_ELIM_CHANCE = 0.25;          // chance of a free eliminate
// ACHIEVEMENTS: value() = progress, goal = target, coins = reward, skin = keypad style it unlocks
const ACHIEVEMENTS = [
  { id: 'first',   icon: '🔓', title: 'First Escape',     text: 'Win your first level',                      goal: 1,   coins: 50,   value: function (s) { return s.wins; } },
  { id: 'onetry',  icon: '🔮', title: 'Mind Reader',      text: 'Crack a code in 1 try',                     goal: 1,   coins: 500,  value: function (s) { return s.stats.oneTry; } },
  { id: 'quick',   icon: '⚡', title: 'Quick Thinker',    text: 'Crack 10 codes in 2 tries or fewer',        goal: 10,  coins: 200,  value: function (s) { return s.stats.quick; } },
  { id: 'clean',   icon: '🧠', title: 'Pure Skill',       text: 'Win 10 levels in a row without hints',      goal: 10,  coins: 300,  value: function (s) { return s.stats.cleanBest; } },
  { id: 'padlock', icon: '🔒', title: 'Lock Picker',      text: 'Beat 10 padlock levels',                    goal: 10,  coins: 200,  value: function (s) { return s.stats.padlocks; } },
  { id: 'web',     icon: '🕸️', title: 'Web Breaker',      text: 'Beat 10 spider web levels',                 goal: 10,  coins: 200,  value: function (s) { return s.stats.webs; } },
  { id: 'ice',     icon: '❄️', title: 'Ice Breaker',      text: 'Beat 10 ice levels',                        goal: 10,  coins: 200,  value: function (s) { return s.stats.ices; }, skin: 'frost' },
  { id: 'chain',   icon: '⛓️', title: 'Chain Breaker',    text: 'Beat 10 chain levels',                      goal: 10,  coins: 200,  value: function (s) { return s.stats.chains; } },
  { id: 'fog',     icon: '🌫️', title: 'Fog Walker',       text: 'Beat 10 fog levels',                        goal: 10,  coins: 200,  value: function (s) { return s.stats.fogs; } },
  { id: 'boss',    icon: '🔥', title: 'Hard Level Hero',  text: 'Clear 5 hard levels',                           goal: 5,   coins: 500,  value: function (s) { return s.stats.bosses; }, skin: 'gold' },
  { id: 'close',   icon: '😅', title: 'Nerves of Steel',  text: 'Win 10 levels on your last try',            goal: 10,  coins: 200,  value: function (s) { return s.stats.closeCalls; } },
  { id: 'daily',   icon: '📅', title: 'Daily Devotee',    text: 'Solve 7 daily puzzles',                     goal: 7,   coins: 300,  value: function (s) { return s.stats.dailies; } },
  { id: 'race',    icon: '⚔️', title: 'Racer',            text: 'Win 3 matches against friends',               goal: 3,   coins: 300,  value: function (s) { return s.stats.raceWins; }, skin: 'neon' },
  { id: 'chests',  icon: '🧰', title: 'Treasure Hunter',  text: 'Open 5 star chests',                        goal: 5,   coins: 300,  value: function (s) { return s.stats.chests; } },
  { id: 'streak',  icon: '🔥', title: 'Loyal Explorer',   text: 'Play 7 days in a row',                      goal: 7,   coins: 300,  value: function (s) { return s.stats.streakBest; } },
  { id: 'lvl50',   icon: '🗺️', title: 'Explorer',         text: 'Reach level 50',                            goal: 50,  coins: 250,  value: function (s) { return s.level; }, skin: 'forest' },
  { id: 'lvl100',  icon: '🏰', title: 'Adventurer',       text: 'Reach level 100',                           goal: 100, coins: 500,  value: function (s) { return s.level; }, skin: 'royal' },
  { id: 'lvl200',  icon: '🐉', title: 'Legend',           text: 'Reach level 200',                           goal: 200, coins: 1000, value: function (s) { return s.level; } }
];
// KEYPAD & CODE BOX STYLES (unlocked by the achievement that names them)
// RACE A RANDOM PLAYER: real players invited, and how long to wait before a computer player joins instead
const RACE_RANDOM_INVITES = 5;
const RACE_MATCH_SECONDS = 10;
const BOT_WIN_CHANCE = 0.5;                 // a computer player beats you half the time...
const SURE_WIN_MS = 25000;                  // ...unless you crack the code within 25 seconds: then you always win
const BOT_FINISH_MS = [3000, 7000];         // after you finish, the computer finishes this many ms later
const SKINS = [
  { id: 'classic', name: 'Classic' }, { id: 'forest', name: 'Forest' }, { id: 'frost', name: 'Frost' },
  { id: 'gold', name: 'Gold' }, { id: 'neon', name: 'Neon' }, { id: 'royal', name: 'Royal' }
];
// -----------------------------------------------------------

const Extras = (function () {
  const $ = function (id) { return document.getElementById(id); };
  const S = function () { return Game.data(); };
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) coinText(e, text); return e; }
  function fmtClock(ms) {
    const t = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
  }
  function reward(coins, extra) {
    Sounds.play('correct'); App.buzz([30, 40, 30]);
    const wand = /🪄/.test(extra || '');                 // ' +1 🪄' = one eliminate as well
    rewardFx({ coins: coins, wands: wand ? 1 : 0, note: extra && !wand ? extra.replace(/^ · /, '') : '' });
    App.update();
  }

  // ---------------- one window for all of these ----------------
  // sheet({ icon, title, body: element, main: { text, action, disabled, cls }, closeText })
  let sheetTick = null, sheetOnClose = null;
  // the painted 3D pictures used instead of emoji at the top of pop-ups
  const ICON_ART = { '⚔️': 'race', '📅': 'daily', '👥': 'friends', '🏅': 'goals', '🧰': 'chest', '🎁': 'targets', '🏆': 'leaderboard', '🎲': 'race' };
  function artIcon(name) { const i = el('i', 'art-ic'); i.style.backgroundImage = 'url("art/ui/' + name + '.png")'; return i; }
  function sheet(o) {
    clearInterval(sheetTick); sheetTick = null;
    sheetOnClose = o.onClose || null;
    const ic = $('x-icon'); ic.innerHTML = '';
    if (ICON_ART[o.icon]) ic.appendChild(artIcon(ICON_ART[o.icon]));
    else ic.textContent = o.icon || '';
    $('x-title').textContent = o.title || '';
    const body = $('x-body');
    body.innerHTML = '';
    if (o.body) body.appendChild(o.body);
    const m = $('x-main');
    if (o.main) {
      m.classList.remove('hidden');
      coinText(m, o.main.text);
      m.disabled = !!o.main.disabled;
      m.className = 'big-btn ' + (o.main.cls || '');
      m.onclick = o.main.action;
    } else m.classList.add('hidden');
    $('x-close').textContent = o.closeText || 'CLOSE';
    $('x-modal').classList.remove('hidden');
    if (o.tick) { o.tick(); sheetTick = setInterval(function () { if ($('x-modal').classList.contains('hidden')) { clearInterval(sheetTick); return; } o.tick(); }, 1000); }
  }
  function closeSheet() { $('x-modal').classList.add('hidden'); clearInterval(sheetTick); }

  // ======================= LOGIN STREAK ===================================
  function dayBefore() { return Game.yesterday(); }        // UTC days when the server is on
  function streakDue() {
    const s = S(), st = s.streak || {};
    if (st.claimed === Game.today()) return 0;
    return st.last === dayBefore() ? (st.day % STREAK_REWARDS.length) + 1 : 1;
  }
  function showStreak() {
    const day = streakDue();
    if (!day) return false;
    const row = el('div', 'streak-row');
    STREAK_REWARDS.forEach(function (r, i) {
      const n = i + 1;
      const t = el('div', 'streak-day' + (n < day ? ' past' : n === day ? ' now' : '') + (n === STREAK_REWARDS.length ? ' big' : ''));
      t.appendChild(el('small', '', 'DAY ' + n));
      t.appendChild(el('b', '', n < day ? '✓' : (n === STREAK_REWARDS.length ? '🎁' : '')));
      t.appendChild(el('span', '', r.coins + ' 🪙' + (r.elims ? ' +🪄' : '')));
      row.appendChild(t);
    });
    sheet({ icon: '🔥', title: 'DAY ' + day + ' STREAK!', body: row,
      main: { text: 'CLAIM REWARD', action: function () { claimStreak(day); } }, closeText: 'LATER' });
    return true;
  }
  function claimStreak(day) {
    const s = S(), st = s.streak || {};
    if (st.claimed === Game.today()) return;
    if (Game.srv) {
      $('x-main').disabled = true;
      Server.call('rewards-streak').then(function (r) {
        Game.applyView(r.view, true); closeSheet(); reward(r.result.coins, r.result.elims ? ' +1 🪄' : '');
      }, function (e) { $('x-main').disabled = false; Game.failed(e); });
      return;
    }
    const r = STREAK_REWARDS[day - 1];
    const run = st.last === dayBefore() ? (st.run || 0) + 1 : 1;
    s.streak = { last: Game.today(), day: day, claimed: Game.today(), run: run };
    s.stats.streakBest = Math.max(s.stats.streakBest || 0, run);
    s.coins += r.coins;
    if (r.elims) s.elims += r.elims;
    Game.persist();
    closeSheet();
    reward(r.coins, r.elims ? ' +1 🪄' : '');
  }

  // ======================= STAR CHESTS ====================================
  function chestReady() { return S().chestStars >= CHEST_STARS; }
  function openChestScreen() {
    const s = S();
    const ready = chestReady();
    const body = el('div', 'chest-box');
    const chest = el('div', 'chest' + (ready ? ' ready' : ''));
    chest.appendChild(artIcon('chest'));
    body.appendChild(chest);
    const bar = el('div', 'chest-bar');
    const fill = el('i'); fill.style.width = Math.min(100, s.chestStars / CHEST_STARS * 100) + '%'; bar.appendChild(fill);
    bar.appendChild(el('span', '', '⭐ ' + Math.min(s.chestStars, CHEST_STARS) + '/' + CHEST_STARS));
    body.appendChild(bar);
    sheet({ icon: '', title: 'STAR CHEST', body: body,
      main: { text: ready ? 'OPEN CHEST' : 'WIN LEVELS FOR STARS', disabled: !ready, action: function () { openChest(chest, body); } } });
  }
  function openChest(chest, body) {
    const s = S();
    if (s.chestStars < CHEST_STARS) return;
    if (Game.srv) {                     // the server rolls the prize
      $('x-main').disabled = true;
      Server.call('rewards-chest').then(function (r) {
        Game.applyView(r.view, true); chestOpened(chest, body, r.result.coins, r.result.hint, r.result.elim);
      }, function (e) { $('x-main').disabled = false; Game.failed(e); });
      return;
    }
    s.chestStars -= CHEST_STARS;
    const coins = Math.round((CHEST_COINS[0] + Math.random() * (CHEST_COINS[1] - CHEST_COINS[0])) / 10) * 10;
    const hint = Math.random() < CHEST_HINT_CHANCE, elim = Math.random() < CHEST_ELIM_CHANCE;
    s.coins += coins; if (hint) s.hints++; if (elim) s.elims++;
    Game.stat('chests');
    Game.persist();
    chestOpened(chest, body, coins, hint, elim);
  }
  function chestOpened(chest, body, coins, hint, elim) {
    chest.classList.add('opening');
    Sounds.play('hint'); App.buzz([40, 60, 40, 60, 120]);
    $('x-main').disabled = true;
    setTimeout(function () {
      chest.textContent = '✨';
      const got = el('div', 'chest-got');
      got.appendChild(el('div', '', '+' + coins + ' 🪙'));
      if (hint) got.appendChild(el('div', '', '+1 💡 HINT'));
      if (elim) got.appendChild(el('div', '', '+1 🪄 ELIMINATE'));
      body.appendChild(got);
      const m = $('x-main');
      m.disabled = false; coinText(m, 'CLAIM REWARD');
      m.onclick = function () { closeSheet(); reward(coins); if (chestReady()) setTimeout(openChestScreen, 400); };
    }, 900);
  }

  // ======================= ACHIEVEMENTS ===================================
  function achState(a) {
    const s = S();
    if (!s.achv) s.achv = {};
    const v = Math.min(a.goal, a.value(s) || 0);
    return { value: v, claimed: !!s.achv[a.id], ready: !s.achv[a.id] && v >= a.goal };
  }
  function achReady() { return ACHIEVEMENTS.some(function (a) { return achState(a).ready; }); }
  function skinName(id) { const k = SKINS.filter(function (x) { return x.id === id; })[0]; return k ? k.name : id; }
  function openAchievements() {
    const list = el('div', 'ach-list');
    const order = ACHIEVEMENTS.slice().sort(function (a, b) {
      const sa = achState(a), sb = achState(b);
      const rank = function (x) { return x.ready ? 0 : x.claimed ? 2 : 1; };
      return rank(sa) - rank(sb);
    });
    order.forEach(function (a) {
      const st = achState(a);
      const r = el('div', 'ach' + (st.ready ? ' ready' : st.claimed ? ' done' : ''));
      r.appendChild(el('div', 'ach-icon', a.icon));
      const mid = el('div', 'ach-mid');
      mid.appendChild(el('b', '', a.title));
      mid.appendChild(el('small', '', a.text + (a.skin ? ' · unlocks ' + skinName(a.skin) + ' style' : '')));
      const bar = el('div', 'ach-bar'); const f = el('i'); f.style.width = (st.value / a.goal * 100) + '%'; bar.appendChild(f);
      bar.appendChild(el('span', '', st.value + '/' + a.goal));
      mid.appendChild(bar);
      r.appendChild(mid);
      const b = el('button', 'ach-btn', st.claimed ? '✓' : st.ready ? 'CLAIM REWARD' : '+' + a.coins + ' 🪙');
      b.disabled = !st.ready;
      b.onclick = function () { claimAch(a); };
      r.appendChild(b);
      list.appendChild(r);
    });
    sheet({ icon: '🏅', title: 'GOALS', body: list });
  }
  function claimAch(a) {
    const s = S();
    if (!achState(a).ready) return;
    if (Game.srv) {
      Server.call('rewards-achievement', { id: a.id }).then(function (r) {
        Game.applyView(r.view, true); reward(r.result.coins, a.skin ? ' · ' + skinName(a.skin) + ' style unlocked!' : ''); openAchievements();
      }, function (e) { Game.failed(e); });
      return;
    }
    s.achv[a.id] = true;
    s.coins += a.coins;
    Game.persist();
    reward(a.coins, a.skin ? ' · ' + skinName(a.skin) + ' style unlocked!' : '');
    openAchievements();
  }

  // ======================= KEYPAD STYLES ==================================
  function skinOpen(id) {
    if (id === 'classic') return true;
    const a = ACHIEVEMENTS.filter(function (x) { return x.skin === id; })[0];
    return !!(a && S().achv && S().achv[a.id]);
  }
  function applySkin() {
    document.body.dataset.skin = skinOpen(S().skin) ? S().skin : 'classic';
    if (typeof Style !== 'undefined') Style.apply();                 // a Style Shop keypad wins over the free one
  }
  function fillSkins(box) {
    box.innerHTML = '';
    SKINS.forEach(function (k) {
      const open = skinOpen(k.id);
      const b = el('button', 'skin-tile' + (S().skin === k.id ? ' chosen' : '') + (open ? '' : ' locked'));
      b.dataset.skin = k.id;
      const pv = el('div', 'skin-prev');
      ['1', '2', '?'].forEach(function (d, i) { pv.appendChild(el('i', i === 2 ? 'cb' : 'kb', d)); });
      b.appendChild(pv);
      const a = ACHIEVEMENTS.filter(function (x) { return x.skin === k.id; })[0];
      b.appendChild(el('small', '', open ? k.name : '🔒 ' + (a ? a.title : '')));
      b.onclick = function () {
        if (!open) { Game.toast('🏅 Unlock with “' + a.title + '”: ' + a.text); return; }
        S().skin = k.id; Game.persist();
        if (typeof Style !== 'undefined' && Style.equipped('pad')) {      // taking off the Style Shop keypad
          Server.call('style-equip', { slot: 'pad', id: null }).then(function (r) { Game.applyView(r.view, true); applySkin(); fillSkins(box); }, function (e) { Game.failed(e); });
          return;
        }
        applySkin(); fillSkins(box); App.buzz(15);
      };
      box.appendChild(b);
    });
    // Style Shop keypads you own
    if (typeof Style !== 'undefined' && Style.on()) Object.keys(Style.items).filter(function (id) { return id.indexOf('pad_') === 0 && Style.owns(id); }).forEach(function (id) {
      const b = el('button', 'skin-tile' + (Style.equipped('pad') === id ? ' chosen' : ''));
      b.dataset.skin = id;
      const pv = el('div', 'skin-prev');
      ['1', '2', '?'].forEach(function (d, i) { pv.appendChild(el('i', i === 2 ? 'cb' : 'kb', d)); });
      b.appendChild(pv); b.appendChild(el('small', '', Style.items[id].name));
      b.onclick = function () {
        Server.call('style-equip', { slot: 'pad', id: id }).then(function (r) { Game.applyView(r.view, true); applySkin(); fillSkins(box); App.buzz(15); }, function (e) { Game.failed(e); });
      };
      box.appendChild(b);
    });
  }

  // ======================= DAILY PUZZLE ===================================
  function untilUtcMidnight() { const n = new Date(); return Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1) - n.getTime(); }
  function dailyBoard() {
    const dp = Game.dailyState();
    const body = el('div', 'dp-box');
    if (dp && dp.done) {
      const n = dp.guesses.length;
      body.appendChild(el('div', 'dp-result ' + dp.done, dp.done === 'won'
        ? '✅ Solved in ' + n + ' ' + (n === 1 ? 'try' : 'tries') + ' · ' + fmtClock(dp.ms || 0)
        : '❌ Not cracked today — the code was ' + dp.code.join('')));
    } else {
      body.appendChild(el('div', 'dp-chips', '🔢 ' + Game.DAILY_DIGITS + ' DIGITS   🎯 ' + Game.DAILY_TRIES + ' TRIES   +' + Game.DAILY_COINS + ' 🪙'));
    }
    const next = el('div', 'lad-reset');
    body.appendChild(next);
    const list = el('div', 'rank-list small');
    list.appendChild(el('div', 'rank-wait', 'LOADING…'));
    body.appendChild(el('div', 'field-label', '🏆 TODAY’S BEST'));
    body.appendChild(list);
    dailyList(list);
    const play = !(dp && dp.done);
    sheet({ icon: '📅', title: 'DAILY PUZZLE', body: body,
      main: play ? { text: '▶ PLAY', cls: 'green', action: function () { closeSheet(); App.playMode('daily'); } } : null,
      tick: function () { next.textContent = '⏳ NEW PUZZLE IN ' + fmtClock(untilUtcMidnight()); } });
  }
  function dailyList(box) {
    Board.dailyLoad(Game.utcDay(), function (list) {
      box.innerHTML = '';
      if (!list) { box.appendChild(el('div', 'rank-wait', 'OFFLINE — TRY AGAIN LATER')); return; }
      if (!list.length) { box.appendChild(el('div', 'rank-wait', 'NOBODY HAS SOLVED IT YET!')); return; }
      list.slice(0, 50).forEach(function (p, k) { box.appendChild(rankRow(k, p, p.tries + (p.tries === 1 ? ' TRY' : ' TRIES'), fmtClock(p.ms))); });
    });
  }
  function rankRow(k, p, a, b) {
    const r = el('div', 'rank-row' + (p.id === S().pid ? ' me' : ''));
    r.appendChild(el('span', 'rk', k < 0 ? '' : k < 3 ? ['🥇', '🥈', '🥉'][k] : String(k + 1)));
    const pic = el('div', 'pfp'); App.avatar(pic, p.avatar, p.id === S().pid && typeof Style !== 'undefined' ? Style.equipped('frame') : p.frame); r.appendChild(pic);
    r.appendChild(el('b', 'rn', p.name));
    r.appendChild(el('span', 'rl', a));
    r.appendChild(el('span', 'rs', b));
    if (p.id && p.id !== S().pid) { r.classList.add('tap'); r.onclick = function () { playerCard(p); }; }
    return r;
  }

  // ======================= FRIENDS ========================================
  function friends() { const s = S(); if (!s.friends) s.friends = {}; return s.friends; }
  function isFriend(pid) { return !!friends()[pid]; }
  function addFriend(p, quiet, after) {
    if (!p || !p.id || p.id === S().pid) return;
    if (Game.srv) {                                   // the server keeps your friends and sends them the message
      Server.call('social-add', { id: p.id }).then(function () {
        friends()[p.id] = { name: p.name, avatar: p.avatar || 0, level: p.level || 1 }; Game.persist();
        if (!quiet) { Sounds.play('correct'); Game.toast('👥 ' + p.name + ' added as a friend!'); }
        if (after) after();
      }, function (e) { Game.failed(e); });
      return;
    }
    friends()[p.id] = { name: p.name, avatar: p.avatar || 0 };
    Game.persist();
    // let them know (they can add you back)
    Board.send(p.id, 'f_' + S().pid, { type: 'friend', from: me(), at: Date.now() });
    if (!quiet) { Sounds.play('correct'); Game.toast('👥 ' + p.name + ' added as a friend!'); }
  }
  function removeFriend(pid) {
    delete friends()[pid]; Game.persist();
    if (Game.srv) Server.call('social-remove', { id: pid }).catch(function (e) { Game.failed(e); });
  }
  // with the server: your friends list (and their levels) comes from the server
  function syncFriends(done) {
    Server.call('social-get', {}, { quiet: true }).then(function (r) {
      const s = S(); s.friends = {};
      r.friends.forEach(function (f) { s.friends[f.id] = { name: f.name, avatar: f.avatar || 0, level: f.level || 1 }; });
      inboxCache = r.inbox || {};
      giftInfo = r.gifts || null;
      Game.persist(); done(true);
    }, function () { done(false); });
  }
  function me() { const s = S(); return { pid: s.pid, name: s.name, avatar: s.avatar }; }

  // tapping a player on the leaderboard
  function playerCard(p) {
    if (!p || p.id === S().pid) return;
    const body = el('div', 'pcard');
    const pic = el('div', 'pfp huge'); App.avatar(pic, p.avatar, p.frame); body.appendChild(pic);
    if (p.bg && typeof Style !== 'undefined' && Style.items[p.bg]) {             // their Style Shop background
      body.classList.add('st-card'); body.style.backgroundImage = 'linear-gradient(rgba(30,18,8,.55), rgba(30,18,8,.85)), url("' + Style.items[p.bg].img + '")';
    }
    body.appendChild(el('div', 'race-vs', p.name));
    if (p.code) body.appendChild(el('div', 'pc-code', 'USER CODE · ' + p.code));
    if (p.level) body.appendChild(el('div', 'dp-chips', '🏆 LEVEL ' + p.level + '   ⭐ ' + (p.stars || 0)));
    const fr = isFriend(p.id);
    sheet({ icon: '', title: fr ? 'FRIEND ✓' : 'PLAYER', body: body,
      main: fr ? { text: 'REMOVE FRIEND', action: function () { removeFriend(p.id); closeSheet(); Game.toast('Removed from friends'); } }
               : { text: '👥 ADD FRIEND', cls: 'green', action: function () { addFriend(p); closeSheet(); } } });
  }

  // the friends window: add by username, messages, your friends
  let inboxCache = {};
  let giftInfo = null;            // server mode: today's gift counters and limits

  // ---------------- friend life gifts (server mode only) ----------------
  function msgText(x) {
    const n = (x.from || {}).name || 'A friend';
    return x.type === 'race' ? '⚔️ ' + n + ' invited you to a match'
         : x.type === 'life' ? '❤️ ' + n + ' sent you a life'
         : x.type === 'ask' ? '❤️ ' + n + ' would like a life'
         : '👥 ' + n + ' added you as a friend';
  }
  function sendLife(id, name, done) {
    Server.call('gifts-send', { id: id }).then(function () {
      if (giftInfo) { giftInfo.sentTo.push(id); giftInfo.sent++; }
      Sounds.play('correct'); App.buzz([30, 40, 30]);
      Game.toast('❤️ Life sent to ' + name + '!');
      if (done) done(true);
    }, function (e) { Game.failed(e); if (done) done(false); });
  }
  function collectLife(x, done) {
    Server.call('gifts-claim', { key: x.key }).then(function (r) {
      Game.applyView(r.view, true); App.update();
      if (giftInfo) giftInfo.got++;
      Sounds.play('hint'); App.buzz([30, 50, 30]);
      Game.toast(r.result.already ? 'Already collected' : '❤️ +1 life from ' + ((x.from || {}).name || 'a friend') + '!');
      if (done) done(true);
    }, function (e) { Game.failed(e); if (done) done(false); });
  }
  function askLives(done) {
    Server.call('gifts-ask').then(function (r) {
      if (giftInfo) giftInfo.asked++;
      Sounds.play('correct');
      Game.toast('📨 Asked ' + r.result.asked + ' friend' + (r.result.asked > 1 ? 's' : '') + ' for a life');
      if (done) done(true);
    }, function (e) { Game.failed(e); if (done) done(false); });
  }
  function openFriends(synced) {
    if (Game.srv && !synced) {
      sheet({ icon: '👥', title: 'FRIENDS', body: el('div', 'rank-wait', 'LOADING…') });
      syncFriends(function () { openFriends(true); });
      return;
    }
    const body = el('div', 'fr-box');
    // add by user code (shown in each player's profile)
    body.appendChild(el('div', 'field-label', 'ADD A FRIEND BY USER CODE'));
    const row = el('div', 'fr-add');
    const input = document.createElement('input');
    input.id = 'fr-name'; input.placeholder = 'e.g. 1A2356C2'; input.maxLength = 8; input.autocomplete = 'off'; input.spellcheck = false;
    input.autocapitalize = 'characters';
    input.addEventListener('input', function () { input.value = input.value.toUpperCase().replace(/[^0-9A-Z]/g, ''); });
    const go = el('button', 'fr-go', 'ADD');
    const msg = el('div', 'fr-msg');
    go.onclick = function () {
      const code = input.value.trim().toUpperCase();
      if (code.length !== 8) { msg.textContent = 'A user code has 8 letters and numbers'; return; }
      if (code === S().code) { msg.textContent = 'That’s your own code! 😄'; return; }
      msg.textContent = 'Searching…';
      Board.findByCode(code, function (p) {
        if (p === undefined) { msg.textContent = 'Offline — try again later'; return; }
        if (!p) { msg.textContent = 'No player has the code ' + code; return; }
        if (isFriend(p.id)) { msg.textContent = p.name + ' is already your friend'; return; }
        if (Game.srv) addFriend(p, false, function () { openFriends(); }); else { addFriend(p); openFriends(); }
      });
    };
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') go.click(); });
    row.appendChild(input); row.appendChild(go);
    body.appendChild(row); body.appendChild(msg);
    // messages
    const inbox = el('div', 'fr-inbox');
    body.appendChild(inbox);
    fillInbox(inbox);
    // your friends
    const ids = Object.keys(friends());
    const gi = Game.srv ? giftInfo : null;
    let note = null;
    const giftNote = function () {
      if (note) note.textContent = S().level < gi.minLevel ? '❤️ Reach level ' + gi.minLevel + ' to send lives to friends'
        : '❤️ Send a free life to each friend once a day · ' + Math.max(0, gi.givePerDay - gi.sent) + ' left today';
    };
    if (gi && ids.length) {
      const box = el('div', 'gift-box');
      const asked = gi.asked >= gi.askPerDay;
      if (S().lives < Game.LIVES_MAX && !Game.unlimited()) {
        const a = el('button', 'wide-btn gift-ask', asked ? '📨 FRIENDS ASKED TODAY' : '❤️ ASK FRIENDS FOR LIVES');
        a.disabled = asked;
        a.onclick = function () { a.disabled = true; askLives(function (ok) { if (ok) a.textContent = '📨 FRIENDS ASKED TODAY'; else a.disabled = false; }); };
        box.appendChild(a);
      }
      note = el('div', 'gift-note');
      box.appendChild(note); giftNote();
      body.appendChild(box);
    }
    body.appendChild(el('div', 'field-label', 'YOUR FRIENDS (' + ids.length + ')'));
    const list = el('div', 'rank-list small');
    if (!ids.length) list.appendChild(el('div', 'rank-wait', 'NO FRIENDS YET — ADD THEM HERE OR FROM THE LEADERBOARD'));
    ids.forEach(function (id) {
      const f = friends()[id];
      const r = rankRow(-1, { id: id, name: f.name, avatar: f.avatar }, '', '');
      if (gi && S().level >= gi.minLevel) {
        const sent = gi.sentTo.indexOf(id) >= 0;
        const h = el('button', 'fr-gift' + (sent ? ' sent' : ''), sent ? '✓' : '❤');
        h.title = sent ? 'Life sent today' : 'Send a free life';
        h.disabled = sent || gi.sent >= gi.givePerDay;
        h.onclick = function (e) { e.stopPropagation(); h.disabled = true; sendLife(id, f.name, function (ok) { if (ok) { h.textContent = '✓'; h.classList.add('sent'); giftNote(); } else h.disabled = false; }); };
        r.appendChild(h);
      }
      const x = el('button', 'fr-x', '✕');
      x.onclick = function (e) { e.stopPropagation(); removeFriend(id); openFriends(Game.srv); };
      r.appendChild(x);
      list.appendChild(r);
    });
    body.appendChild(list);
    // show their levels
    if (Game.srv) ids.forEach(function (id, k) { const r = list.children[k]; if (r && friends()[id].level) r.querySelector('.rl').textContent = 'LV ' + friends()[id].level; });
    else Board.players(function (all) {
      if (!all) return;
      ids.forEach(function (id, k) {
        const r = list.children[k]; if (!r || !all[id]) return;
        friends()[id].name = all[id].name || friends()[id].name; friends()[id].avatar = +all[id].avatar || 0;
        r.querySelector('.rn').textContent = friends()[id].name;
        r.querySelector('.rl').textContent = 'LV ' + (all[id].level || 1);
      });
      Game.persist();
    });
    sheet({ icon: '👥', title: 'FRIENDS', body: body });
    markSeen();
  }
  function fillInbox(box) {
    box.innerHTML = '';
    Board.inbox(S().pid, function (m) {
      if (!m) return;
      inboxCache = m;
      const keys = Object.keys(m).sort(function (a, b) { return (m[b].at || 0) - (m[a].at || 0); });
      const items = keys.filter(function (k) { return m[k] && (m[k].type !== 'race' || m[k].day === Game.utcDay()); });
      if (!items.length) return;
      box.appendChild(el('div', 'field-label', 'MESSAGES'));
      items.forEach(function (k) {
        const x = m[k], from = x.from || {};
        const r = el('div', 'fr-msgrow');
        const pic = el('div', 'pfp'); App.avatar(pic, from.avatar || 0); r.appendChild(pic);
        const t = el('div', 'fr-text', msgText(x));
        r.appendChild(t);
        if (x.type === 'life' || x.type === 'ask') {                 // friend life gifts (server mode)
          const g = el('button', 'fr-act', x.type === 'life' ? 'COLLECT' : isFriend(from.pid) ? 'SEND ❤' : 'ADD & SEND');
          g.onclick = function () {
            g.disabled = true;
            const fin = function (ok) { if (ok) r.remove(); else g.disabled = false; };
            if (x.type === 'life') collectLife(x, fin);
            else if (isFriend(from.pid)) sendLife(from.pid, from.name, fin);
            else addFriend({ id: from.pid, name: from.name, avatar: from.avatar }, true, function () { sendLife(from.pid, from.name, fin); });
          };
          r.appendChild(g); box.appendChild(r);
          return;
        }
        const b = el('button', 'fr-act', x.type === 'race' ? 'JOIN' : isFriend(from.pid) ? 'OK' : 'ADD BACK');
        b.onclick = function () {
          Board.unsend(S().pid, k);
          if (x.type === 'race') { closeSheet(); joinRace(x.race); }
          else { if (!isFriend(from.pid)) addFriend({ id: from.pid, name: from.name, avatar: from.avatar }); r.remove(); }
        };
        r.appendChild(b);
        box.appendChild(r);
      });
    });
  }
  // a red "!" on the friends / race buttons when there are new messages
  function checkInbox(announce) {
    Board.inbox(S().pid, function (m) {
      if (!m) return;
      inboxCache = m;
      const seen = S().seenMsgs || {};
      const fresh = Object.keys(m).filter(function (k) { return m[k] && !seen[k] && (m[k].type !== 'race' || m[k].day === Game.utcDay()); });
      $('friends-btn').classList.toggle('ready', fresh.length > 0);
      $('race-btn').classList.toggle('ready', fresh.some(function (k) { return m[k].type === 'race'; }));
      if (announce && fresh.length) {
        const r = fresh.filter(function (k) { return m[k].type === 'race'; })[0];
        Game.toast(msgText(m[r || fresh[0]]) + (r ? '!' : ''));
      }
    });
  }
  function markSeen() {
    const s = S(); if (!s.seenMsgs) s.seenMsgs = {};
    Object.keys(inboxCache || {}).forEach(function (k) { s.seenMsgs[k] = 1; });
    Game.persist();
    $('friends-btn').classList.remove('ready'); $('race-btn').classList.remove('ready');
  }

  // ======================= RACE (up to 10 friends, 100 coins each) =========
  function newId() { const c = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; for (let i = 0; i < 8; i++) s += c[Math.floor(Math.random() * c.length)]; return s; }
  function myRaces() { const s = S(); if (!s.myRaces) s.myRaces = []; return s.myRaces; }
  function remember(id) { const l = myRaces(); const i = l.indexOf(id); if (i >= 0) l.splice(i, 1); l.unshift(id); l.length = Math.min(l.length, 10); Game.persist(); }
  function raceLink(id) { return location.origin + location.pathname + '?race=' + id; }
  function shareRace(id) {
    const url = raceLink(id);
    const text = '⚔️ ' + S().name + ' challenged you to a Code Hunt match! ' + Game.RACE_FEE + ' coins to enter — the winner takes them all.';
    if (navigator.share) { navigator.share({ title: 'Code Hunt match', text: text, url: url }).catch(function () { /* closed */ }); return; }
    copy(url);
    window.open('https://wa.me/?text=' + encodeURIComponent(text + ' ' + url), '_blank');
  }
  function copy(t) {
    try { navigator.clipboard.writeText(t).then(function () { Game.toast('🔗 Link copied!'); }); }
    catch (e) { Game.toast(t); }
  }
  function untilUtcEnd() { return untilUtcMidnight(); }
  const RACE_CHIPS = function () { return '🎟️ ' + Game.RACE_FEE + ' 🪙 ENTRY   👥 UP TO ' + Game.RACE_MAX + '   🏆 WINNER TAKES ALL'; };
  function notEnough() {
    const body = el('div', 'race-box');
    body.appendChild(el('div', 'race-step', 'You need ' + Game.RACE_FEE + ' 🪙 to enter a race.'));
    sheet({ icon: '⚔️', title: 'NOT ENOUGH COINS', body: body,
      main: { text: '🪙 BUY MORE COINS', action: function () { closeSheet(); App.goShop(); } } });
  }

  // the race window: start a race or look at your races
  function openRaces() {
    markSeen();
    const body = el('div', 'race-box');
    const rw = el('div', 'race-reward'); rw.appendChild(el('b', '', 'REWARD')); rw.appendChild(el('span', '', 'Winner takes all coins collected')); body.appendChild(rw);
    const inbox = el('div', 'fr-inbox'); body.appendChild(inbox); fillInbox(inbox);
    const ids = Game.srv ? [] : myRaces();
    if (Game.srv) {                                  // your matches from the server (last few days)
      const list = el('div', 'rank-list small');
      Server.call('match-list', {}, { quiet: true }).then(function (r) {
        if (!r.list.length || !document.body.contains(list)) return;
        list.before(el('div', 'field-label', 'YOUR MATCHES'));
        r.list.forEach(function (race) {
          const row = el('button', 'race-row', '⚔️ ' + raceTitle(race) + ' · ' + raceStatus(race).short);
          row.onclick = function () { raceResult(race.id); };
          list.appendChild(row);
        });
      }, function () { /* offline: no list */ });
      body.appendChild(list);
    }
    if (ids.length) {
      body.appendChild(el('div', 'field-label', 'YOUR MATCHES'));
      const list = el('div', 'rank-list small');
      body.appendChild(list);
      ids.forEach(function (id) {
        const r = el('button', 'race-row', '⚔️ …');
        r.onclick = function () { raceResult(id); };
        list.appendChild(r);
        Board.raceGet(id, function (race) {
          if (!race) { r.textContent = '⚔️ Match ' + id.toUpperCase() + ' · offline'; return; }
          r.textContent = '⚔️ ' + raceTitle(race) + ' · ' + raceStatus(race).short;
        });
      });
    }
    // two ways to race
    const pick = el('div', 'race-pick');
    const fr = el('button', 'race-opt friend');
    fr.appendChild(artIcon('friends')); fr.appendChild(el('b', '', 'MATCH A FRIEND')); fr.appendChild(el('small', 'ro-fee', '🪙 ' + Game.RACE_FEE));
    fr.onclick = pickFriends;
    const rn = el('button', 'race-opt random');
    rn.appendChild(artIcon('race')); rn.appendChild(el('b', '', 'FIND A MATCH')); rn.appendChild(el('small', 'ro-fee', '🪙 ' + Game.RACE_FEE));
    rn.onclick = randomMatch;
    pick.appendChild(fr); pick.appendChild(rn);
    body.insertBefore(pick, body.children[1]);
    sheet({ icon: '⚔️', title: 'MATCH', body: body });
  }

  // ---- race a random player: invite a few real players; if nobody joins in RACE_MATCH_SECONDS, a computer player does ----
  function randomMatch() {
    if (Game.srv) { srvRandomMatch(); return; }
    const s = S();
    if (s.coins < Game.RACE_FEE) { notEnough(); return; }
    const id = newId();
    const race = { by: me(), at: Date.now(), day: Game.utcDay(), fee: Game.RACE_FEE, max: 2, invited: [], random: true, players: {} };
    race.players[s.pid] = { name: s.name, avatar: s.avatar, paid: true, done: false };
    let over = false, invited = [], poll = null;
    const body = el('div', 'race-box');
    const spin = el('div', 'match-spin');
    const mePic = el('div', 'pfp'); App.avatar(mePic, s.avatar);
    const vs = el('b', 'match-vs', 'VS');
    const them = el('div', 'pfp match-who'); them.appendChild(el('span', 'fig', '❔'));
    spin.appendChild(mePic); spin.appendChild(vs); spin.appendChild(them);
    body.appendChild(spin);
    const msg = el('div', 'race-step', 'Finding a player…');
    body.appendChild(msg);
    body.appendChild(el('div', 'dp-chips', '🎟️ ' + Game.RACE_FEE + ' 🪙 ENTRY   🏆 WINNER GETS ' + (Game.RACE_FEE * 2) + ' 🪙'));
    // shuffle faces while searching
    const faces = Board.bots();
    const shuffle = setInterval(function () { if (over) return; App.avatar(them, faces[Math.floor(Math.random() * faces.length)].avatar); them.classList.add('match-who'); }, 220);
    const started = Date.now();
    function cancel() {
      if (over) return;
      over = true; clearInterval(shuffle); clearInterval(poll);
      invited.forEach(function (pid) { Board.unsend(pid, 'r_' + id); });
      Board.raceCancel(id);
      s.coins += Game.RACE_FEE; Game.persist(); App.update();
      Game.toast('Search cancelled — ' + Game.RACE_FEE + ' 🪙 back');
    }
    sheet({ icon: '🎲', title: 'FIND A MATCH', body: body, onClose: cancel,
      tick: function () { const left = Math.max(0, Math.ceil(RACE_MATCH_SECONDS - (Date.now() - started) / 1000)); if (!over) msg.textContent = 'Finding a player… ' + left; } });
    $('x-main').classList.add('hidden');
    Board.raceCreate(id, race, function (ok) {
      if (over) return;
      if (!ok) { over = true; clearInterval(shuffle); closeSheet(); Game.toast('Could not start the match — check your internet'); return; }
      s.coins -= Game.RACE_FEE; Game.persist(); App.update();
      remember(id);
      // send the invite to a few real players who played lately
      Board.active(3, function (list) {
        if (over) return;
        list = list.filter(function (p) { return p.id !== s.pid; }).sort(function () { return Math.random() - 0.5; }).slice(0, RACE_RANDOM_INVITES);
        invited = list.map(function (p) { return p.id; });
        invited.forEach(function (pid) { Board.send(pid, 'r_' + id, { type: 'race', race: id, day: race.day, from: me(), at: Date.now() }); });
      });
      poll = setInterval(function () {
        if (over) return;
        Board.raceGet(id, function (r) {
          if (over || !r) return;
          const other = r.players.filter(function (p) { return p.id !== s.pid; })[0];
          if (other) { matched(other); return; }
          if (Date.now() - started >= RACE_MATCH_SECONDS * 1000) addComputer();
        });
      }, 1000);
    });
    // nobody came: a computer player of normal skill takes the place
    function addComputer() {
      if (over) return;
      const b = faces[Math.floor(Math.random() * faces.length)];
      const res = computerResult();
      Board.raceSubmit(id, b.id, { name: b.name, avatar: b.avatar, paid: true, done: true, tries: res.tries, ms: res.ms, fin: Date.now() + res.ms }, function (ok) {
        if (!ok) return;                                     // try again on the next poll
        matched({ name: b.name, avatar: b.avatar, bot: true });
      });
    }
    function matched(other) {
      if (over) return;
      over = true; clearInterval(shuffle); clearInterval(poll); clearInterval(sheetTick);
      invited.forEach(function (pid) { Board.unsend(pid, 'r_' + id); });
      App.avatar(them, other.avatar); them.classList.add('found');
      Sounds.play('hint'); App.buzz([30, 40, 30]);
      msg.textContent = '⚔️ ' + other.name + ' accepted!';   // computer players are disclosed on the website, not in the app
      sheetOnClose = null;
      const m = $('x-main');
      m.classList.remove('hidden'); m.disabled = false; m.className = 'big-btn green';
      coinText(m, '▶ PLAY');
      m.onclick = function () { closeSheet(); App.playMode('race', id); };
    }
  }
  // the same window with the server: it takes the fee, invites a few real players and,
  // if nobody joins in 10 seconds, seats a computer player (decided by the server)
  function srvRandomMatch() {
    const s = S();
    if (s.coins < Game.RACE_FEE) { notEnough(); return; }
    let over = false, id = null, poll = null, asking = false, onlyReal = false;
    const body = el('div', 'race-box');
    const spin = el('div', 'match-spin');
    const mePic = el('div', 'pfp'); App.avatar(mePic, s.avatar);
    const them = el('div', 'pfp match-who'); them.appendChild(el('span', 'fig', '❔'));
    spin.appendChild(mePic); spin.appendChild(el('b', 'match-vs', 'VS')); spin.appendChild(them);
    body.appendChild(spin);
    const msg = el('div', 'race-step', 'Finding a player…');
    body.appendChild(msg);
    body.appendChild(el('div', 'dp-chips', '🎟️ ' + Game.RACE_FEE + ' 🪙 ENTRY   🏆 WINNER GETS ' + (Game.RACE_FEE * 2) + ' 🪙'));
    const faces = Board.bots();
    const shuffle = setInterval(function () { if (over) return; App.avatar(them, faces[Math.floor(Math.random() * faces.length)].avatar); them.classList.add('match-who'); }, 220);
    const started = Date.now();
    function stop() { over = true; clearInterval(shuffle); clearInterval(poll); }
    function cancel() {
      if (over) return;
      stop();
      if (!id) return;                                      // still starting: cancelled when the answer comes
      Server.call('match-cancel', { id: id }).then(function (r) {
        Game.applyView(r.view, true); App.update();
        Game.toast('Search cancelled — ' + Game.RACE_FEE + ' 🪙 back');
      }, function (e) {
        if (e && e.code === 'cannot-cancel') Game.toast('⚔️ A player joined — see YOUR MATCHES');
        else Game.failed(e);
      });
    }
    sheet({ icon: '🎲', title: 'FIND A MATCH', body: body, onClose: cancel,
      tick: function () { const left = Math.max(0, Math.ceil(RACE_MATCH_SECONDS - (Date.now() - started) / 1000)); if (!over && !onlyReal) msg.textContent = 'Finding a player… ' + left; } });
    $('x-main').classList.add('hidden');
    Server.call('match-find').then(function (r) {
      id = r.result.id;
      Game.applyView(r.view, true); App.update(); remember(id);
      if (over) { over = false; cancel(); return; }          // the window was closed while starting
      poll = setInterval(function () {
        if (over || asking) return;
        asking = true;
        Server.call('match-get', { id: id }, { quiet: true }).then(function (g) {
          asking = false;
          if (over || !g.match) return;
          const other = g.match.players.filter(function (p) { return p.id !== S().pid; })[0];
          if (other) { matched(other); return; }
          if (g.match.waiting && !onlyReal) {                 // today's computer matches are used up: only real players now
            onlyReal = true;
            msg.textContent = 'Still looking for a player… Close to get your ' + Game.RACE_FEE + ' 🪙 back.';
          }
        }, function () { asking = false; });
      }, 1000);
    }, function (e) { stop(); closeSheet(); Game.failed(e); });
    function matched(other) {
      if (over) return;
      stop(); clearInterval(sheetTick);
      App.avatar(them, other.avatar); them.classList.add('found');
      Sounds.play('hint'); App.buzz([30, 40, 30]);
      msg.textContent = '⚔️ ' + other.name + ' accepted!';   // computer players are disclosed on the website, not in the app
      sheetOnClose = null;
      const m = $('x-main');
      m.classList.remove('hidden'); m.disabled = false; m.className = 'big-btn green';
      coinText(m, '▶ PLAY');
      m.onclick = function () { closeSheet(); App.playMode('race', id); };
    }
  }
  // you finished a race against a computer player: decide its result now (50-50, or a sure win within 25 s) and let it finish a few seconds later
  const settledRaces = {};
  function settleComputer(id, race, done) {
    if (settledRaces[id]) { done(false); return; }
    const mine = race.players.filter(function (p) { return p.id === S().pid; })[0];
    const bots = race.players.filter(function (p) { return Board.isBot(p.id) && !p.set; });
    if (!race.random || !mine || !mine.done || !bots.length) { done(false); return; }
    const b = bots[0];
    const iWin = mine.tries < 99 && (mine.ms <= SURE_WIN_MS || Math.random() >= BOT_WIN_CHANCE);
    const r = Math.random();
    let tries, ms;
    if (mine.tries >= 99) {                                    // you did not crack it: the computer did
      tries = 3 + Math.floor(Math.random() * 3); ms = Math.round((40 + Math.random() * 80) * 1000);
    } else if (iWin) {                                         // the computer needs more tries, or the same tries but slower
      if (r < 0.6 || mine.tries >= 6) { tries = mine.tries; ms = Math.round(mine.ms * (1.15 + Math.random() * 0.6) + 2000); }
      else { tries = mine.tries + 1; ms = Math.round(mine.ms * (0.7 + Math.random() * 0.8)); }
    } else {                                                   // the computer needs fewer tries, or the same tries but faster
      if (r < 0.6 || mine.tries <= 1) { tries = mine.tries; ms = Math.max(1, Math.min(mine.ms - 1, Math.round(mine.ms * (0.55 + Math.random() * 0.35)))); }
      else { tries = mine.tries - 1; ms = Math.round(mine.ms * (0.8 + Math.random() * 0.6)); }
    }
    settledRaces[id] = true;
    const wait = BOT_FINISH_MS[0] + Math.random() * (BOT_FINISH_MS[1] - BOT_FINISH_MS[0]);
    Board.raceSubmit(id, b.id, { name: b.name, avatar: b.avatar, paid: true, done: true, tries: tries, ms: ms, fin: Date.now() + wait, set: true },
      function (ok) { if (!ok) delete settledRaces[id]; done(!!ok); });
  }
  // how a normal player does on a race code (tries; 99 = not cracked) and how long it takes
  function computerResult() {
    const r = Math.random();
    const tries = r < 0.06 ? 2 : r < 0.3 ? 3 : r < 0.66 ? 4 : r < 0.87 ? 5 : r < 0.95 ? 6 : 99;
    const ms = Math.round((25 + (tries === 99 ? 6 : tries) * (12 + Math.random() * 14) + Math.random() * 30) * 1000);
    return { tries: tries, ms: ms };
  }
  // choose who to invite (or all friends at once)
  function pickFriends(synced) {
    if (S().coins < Game.RACE_FEE) { notEnough(); return; }
    if (Game.srv && synced !== true) { syncFriends(function () { pickFriends(true); }); return; }   // your friends from the server
    const ids = Object.keys(friends());
    const body = el('div', 'race-box');
    body.appendChild(el('div', 'dp-chips', RACE_CHIPS()));
    const chosen = {};
    const count = el('div', 'race-step');
    const max = Game.RACE_MAX - 1;
    function upd() { count.textContent = Object.keys(chosen).length + ' / ' + max + ' friends invited'; }
    if (ids.length) {
      const all = el('button', 'wide-btn', '📣 INVITE ALL FRIENDS');
      all.onclick = function () {
        const on = Object.keys(chosen).length < Math.min(max, ids.length);
        ids.forEach(function (id, k) { const cb = list.children[k]; if (on && Object.keys(chosen).length < max) { chosen[id] = 1; cb.classList.add('on'); } else if (!on) { delete chosen[id]; cb.classList.remove('on'); } });
        upd();
      };
      body.appendChild(all);
      body.appendChild(count);
      const list = el('div', 'rank-list small');
      ids.forEach(function (id) {
        const f = friends()[id];
        const r = rankRow(-1, { id: id, name: f.name, avatar: f.avatar }, '', '');
        r.classList.add('pick');
        r.onclick = function () {
          if (chosen[id]) { delete chosen[id]; r.classList.remove('on'); }
          else if (Object.keys(chosen).length < max) { chosen[id] = 1; r.classList.add('on'); }
          else Game.toast('Up to ' + Game.RACE_MAX + ' players in a match');
          upd();
        };
        list.appendChild(r);
      });
      body.appendChild(list);
      upd();
    } else {
      body.appendChild(el('div', 'race-step', '👥 Add friends to invite them — or share a link after you start.'));
    }
    sheet({ icon: '⚔️', title: 'NEW MATCH', body: body,
      main: { text: 'START MATCH · ' + Game.RACE_FEE + ' 🪙', cls: 'green', action: function () { createRace(Object.keys(chosen)); } } });
  }
  function createRace(invited) {
    const s = S();
    if (s.coins < Game.RACE_FEE) { notEnough(); return; }
    if (Game.srv) {                                    // the server takes the fee and sends the invites
      $('x-main').disabled = true;
      Server.call('match-create', { invite: invited }).then(function (r) {
        Game.applyView(r.view, true); App.update(); remember(r.result.id);
        raceStarted(r.result.id, invited);
      }, function (e) { $('x-main').disabled = false; Game.failed(e); });
      return;
    }
    const id = newId();
    $('x-main').disabled = true;
    const race = { by: me(), at: Date.now(), day: Game.utcDay(), fee: Game.RACE_FEE, max: Game.RACE_MAX, invited: invited,
                   players: {} };
    race.players[s.pid] = { name: s.name, avatar: s.avatar, paid: true, done: false };
    Board.raceCreate(id, race, function (ok) {
      if (!ok) { $('x-main').disabled = false; Game.toast('Could not start the match — check your internet'); return; }
      s.coins -= Game.RACE_FEE; Game.persist(); App.update();
      remember(id);
      invited.forEach(function (pid) { Board.send(pid, 'r_' + id, { type: 'race', race: id, day: race.day, from: me(), at: Date.now() }); });
      raceStarted(id, invited);
    });
  }
  function raceStarted(id, invited) {
    const body = el('div', 'race-box');
    body.appendChild(el('div', 'race-step', invited.length ? '📨 ' + invited.length + ' friend' + (invited.length > 1 ? 's' : '') + ' invited!' : '1️⃣ Send the link to your friends'));
    const link = el('button', 'race-link', raceLink(id).replace(/^https?:\/\//, ''));
    link.onclick = function () { copy(raceLink(id)); };
    body.appendChild(link);
    const sh = el('button', 'wide-btn', '📤 SHARE LINK'); sh.onclick = function () { shareRace(id); };
    body.appendChild(sh);
    body.appendChild(el('div', 'race-step', '⏳ The match ends at midnight — fewest tries wins the pot!'));
    sheet({ icon: '⚔️', title: 'MATCH STARTED', body: body,
      main: { text: '▶ PLAY MY TURN', cls: 'green', action: function () { closeSheet(); App.playMode('race', id); } } });
  }
  // invited / opened a link: pay the entry and play
  function joinRace(id) {
    sheet({ icon: '⚔️', title: 'MATCH', body: el('div', 'rank-wait', 'LOADING…') });
    Board.raceGet(id, function (race) {
      if (!race) { sheet({ icon: '⚔️', title: 'MATCH', body: el('div', 'rank-wait', race === null ? 'THIS MATCH WAS NOT FOUND' : 'OFFLINE — TRY AGAIN LATER') }); return; }
      remember(id);
      const mine = race.players.filter(function (p) { return p.id === S().pid; })[0];
      if (mine || raceStatus(race).final) { raceResult(id); return; }
      if (race.players.length >= (race.max || Game.RACE_MAX)) { sheet({ icon: '⚔️', title: 'MATCH FULL', body: el('div', 'rank-wait', 'THIS MATCH ALREADY HAS ' + race.players.length + ' PLAYERS') }); return; }
      const fee = race.fee || 0;
      const body = el('div', 'race-box');
      body.appendChild(el('div', 'race-vs', '⚔️ ' + ((race.by && race.by.name) || 'A friend') + ' challenged you!'));
      body.appendChild(el('div', 'dp-chips', '🎟️ ' + fee + ' 🪙 ENTRY   🏆 POT NOW ' + pot(race) + ' 🪙   👥 ' + race.players.length + '/' + (race.max || Game.RACE_MAX)));
      const time = el('div', 'lad-reset'); body.appendChild(time);
      sheet({ icon: '⚔️', title: 'MATCH CHALLENGE', body: body,
        tick: function () { time.textContent = '⏳ ENDS IN ' + fmtClock(untilUtcEnd()); },
        main: S().coins < fee ? { text: '🪙 BUY MORE COINS', action: function () { closeSheet(); App.goShop(); } }
          : { text: 'JOIN & PLAY · ' + fee + ' 🪙', cls: 'green', action: function () {
            const s = S();
            if (s.coins < fee) { notEnough(); return; }
            $('x-main').disabled = true;
            if (Game.srv) {                            // the server takes the fee and gives you a seat
              Server.call('match-join', { id: id }).then(function (r) {
                Game.applyView(r.view, true); App.update();
                closeSheet(); App.playMode('race', id);
              }, function (e) { $('x-main').disabled = false; Game.failed(e); });
              return;
            }
            Board.raceSubmit(id, s.pid, { name: s.name, avatar: s.avatar, paid: true, done: false });
            s.coins -= fee; Game.persist(); App.update();
            closeSheet(); App.playMode('race', id);
          } } });
    });
  }
  function pot(race) { return (race.fee || 0) * race.players.filter(function (p) { return p.paid; }).length; }
  // fewest tries first, then fastest. Only players who finished count.
  function ranking(players) {
    return players.filter(function (p) { return p.done && p.tries < 99; }).sort(function (a, b) { return a.tries - b.tries || a.ms - b.ms; });
  }
  function raceTitle(race) {
    const mine = S().pid;
    const others = race.players.filter(function (p) { return p.id !== mine; }).map(function (p) { return p.name; });
    return others.length ? 'vs ' + others.slice(0, 2).join(', ') + (others.length > 2 ? ' +' + (others.length - 2) : '') : 'Waiting for friends';
  }
  // the race is over at midnight (UTC), or once everyone invited (or 10 players) has finished
  function raceStatus(race) {
    const mine = S().pid;
    const me1 = race.players.filter(function (p) { return p.id === mine; })[0];
    const allDone = race.players.length > 0 && race.players.every(function (p) { return p.done; });
    const invitedIn = (race.invited || []).every(function (pid) { return race.players.some(function (p) { return p.id === pid; }); });
    const dayOver = race.day && race.day < Game.utcDay();
    const final = race.status === 'settled' || dayOver || (allDone && (race.players.length >= (race.max || Game.RACE_MAX) || ((race.invited || []).length > 0 && invitedIn)));
    const rank = ranking(race.players);
    const best = rank[0];
    const winners = best ? rank.filter(function (p) { return p.tries === best.tries && p.ms === best.ms; }) : [];
    const won = winners.some(function (p) { return p.id === mine; });
    let short = !me1 ? 'JOIN' : !me1.done ? 'YOUR TURN' : final ? (won ? 'YOU WON 🏆' : 'FINISHED') : 'WAITING';
    return { short: short, mine: me1, final: final, winners: winners, won: won, share: winners.length ? Math.floor(pot(race) / winners.length) : 0 };
  }
  let shownRace = null;                              // the match the result window is showing
  function raceResult(id) {
    shownRace = id;
    sheet({ icon: '⚔️', title: 'MATCH', body: el('div', 'rank-wait', 'LOADING…') });
    Board.raceGet(id, function (race) {
      if (race === undefined) { sheet({ icon: '⚔️', title: 'MATCH', body: el('div', 'rank-wait', 'OFFLINE — TRY AGAIN LATER') }); return; }
      if (race === null) { sheet({ icon: '⚔️', title: 'MATCH', body: el('div', 'rank-wait', 'THIS MATCH WAS NOT FOUND') }); return; }
      remember(id);
      // against a computer player: once you have finished, it finishes a few seconds later
      if (!Game.srv && race.random && !race.settling && race.players.some(function (p) { return Board.isBot(p.id) && !p.set; }) &&
          race.players.some(function (p) { return p.id === S().pid && p.done; })) {
        settleComputer(id, race, function (ok) { if (ok && !$('x-modal').classList.contains('hidden')) raceResult(id); });
        race.settling = true;
      }
      const st = raceStatus(race);
      const body = el('div', 'race-box');
      body.appendChild(el('div', 'race-vs', raceTitle(race)));
      body.appendChild(el('div', 'dp-chips', '🏆 POT ' + pot(race) + ' 🪙   👥 ' + race.players.length + '/' + (race.max || Game.RACE_MAX)));
      const list = el('div', 'rank-list small');
      ranking(race.players).forEach(function (p, k) { list.appendChild(rankRow(k, p, p.tries + (p.tries === 1 ? ' TRY' : ' TRIES'), fmtClock(p.ms))); });
      race.players.filter(function (p) { return p.done && p.tries >= 99; }).forEach(function (p) { list.appendChild(rankRow(-1, p, '✗', '')); });
      race.players.filter(function (p) { return !p.done; }).forEach(function (p) { list.appendChild(rankRow(-1, p, st.final ? '—' : 'PLAYING', '')); });
      body.appendChild(list);
      const time = el('div', 'lad-reset');
      let main = null;
      if (!st.final) {
        body.appendChild(time);
        if (!st.mine) main = { text: 'JOIN · ' + (race.fee || 0) + ' 🪙', cls: 'green', action: function () { joinRace(id); } };
        else if (!st.mine.done) main = { text: '▶ PLAY MY TURN', cls: 'green', action: function () { closeSheet(); App.playMode('race', id); } };
        else if (race.players.length < (race.max || Game.RACE_MAX)) main = { text: '📤 INVITE MORE', action: function () { shareRace(id); } };
      } else {
        const s = S();
        if (!s.raceWon) s.raceWon = {};
        const names = st.winners.map(function (p) { return p.name; }).join(' & ');
        body.appendChild(el('div', 'race-win ' + (st.won ? 'won' : 'lost'),
          st.won ? (st.winners.length > 1 ? '🤝 TIE — YOU SHARE THE POT!' : '🏆 YOU WON THE POT!') : names ? '🏆 ' + names + ' won' : 'Nobody finished'));
        if (Game.srv && st.won && !race.claimed && st.share > 0) {
          main = { text: 'CLAIM REWARD · ' + st.share + ' 🪙', cls: 'green', action: function () {
            $('x-main').disabled = true;
            Server.call('match-claim', { id: id }).then(function (r) {
              delete winsToShow[id];
              Game.applyView(r.view, true); closeSheet(); reward(r.result.coins);
            }, function (e) { $('x-main').disabled = false; if (e && e.code === 'already-claimed') delete winsToShow[id]; Game.failed(e); });
          } };
        } else if (!Game.srv && st.won && !s.raceWon[id] && st.share > 0) {
          main = { text: 'CLAIM REWARD · ' + st.share + ' 🪙', action: function () {
            if (s.raceWon[id]) return;
            s.raceWon[id] = true; s.coins += st.share; Game.stat('raceWins'); Game.persist();
            closeSheet(); reward(st.share);
          } };
        } else main = { text: '⚔️ NEW MATCH', cls: 'green', action: openRaces };
        // invited friends who never joined before the race ended: invite them again to a new race
        const missing = race.random ? [] : (race.invited || []).filter(function (pid) { return !race.players.some(function (p) { return p.id === pid; }); });
        if (missing.length && race.by && race.by.pid === S().pid) {
          const names = missing.map(function (pid) { return (friends()[pid] || {}).name || 'your friend'; }).join(', ');
          body.appendChild(el('div', 'race-step', '⌛ ' + names + ' did not join in time.'));
          const again = el('button', 'wide-btn resend-btn');
          coinText(again, '🔁 RESEND INVITE · ' + Game.RACE_FEE + ' 🪙');
          again.onclick = function () { createRace(missing); };
          body.appendChild(again);
        }
      }
      const toCollect = Game.srv && st.final && st.won && !race.claimed && st.share > 0;
      sheet({ icon: toCollect ? '🏆' : '⚔️', title: toCollect ? 'YOU WON!' : st.final ? 'MATCH RESULT' : 'MATCH', body: body, main: main,
        tick: st.final ? null : function () { time.textContent = '⏳ ENDS IN ' + fmtClock(untilUtcEnd()); } });
      // someone is about to finish: show the result as soon as they do
      const soon = race.players.filter(function (p) { return !p.done && p.fin > Date.now(); }).map(function (p) { return p.fin; });
      if (!st.final && soon.length) {
        const shown = body;
        setTimeout(function () { if (document.body.contains(shown) && !$('x-modal').classList.contains('hidden')) raceResult(id); }, Math.min.apply(null, soon) - Date.now() + 800);
      }
    });
  }
  // ---- a match you won: the CLAIM REWARD pop-up opens by itself as soon as the result is known ----
  const winsToShow = {};                             // won, not collected yet: shown when the home page is free
  let winId = null, winTimer = null, winTries = 0;
  function wonUnclaimed(race) { const st = raceStatus(race); return st.final && st.won && !race.claimed && st.share > 0; }
  function watchWin(id) {
    if (!Game.srv) return;
    clearTimeout(winTimer); winId = id; winTries = 0;
    winTimer = setTimeout(checkWin, 1200);
  }
  function checkWin() {
    const id = winId;
    if (!id) return;
    Board.raceGet(id, function (race) {
      if (winId !== id) return;
      if (race && wonUnclaimed(race)) { winId = null; popWin(id); return; }
      if (race === null || (race && raceStatus(race).final)) { winId = null; return; }   // lost, or nothing to collect
      // still waiting for the other players (a friend can take until the day ends: then it pops up at your next visit)
      if (++winTries < 60) winTimer = setTimeout(checkWin, 3000); else winId = null;
    });
  }
  function resultOpen(id) { return shownRace === id && !$('x-modal').classList.contains('hidden'); }
  function popWin(id) {
    if (resultOpen(id)) { raceResult(id); return; }                           // the result window is open: refresh it
    const solved = document.body.classList.contains('in-game') && !$('modal').classList.contains('hidden');
    if (solved) { App.home(function () { raceResult(id); }); return; }       // still on SOLVED!: go straight to the reward
    winsToShow[id] = 1;                                                      // busy (playing, another window): when free
    showWaitingWin();
  }
  function homeFree() {
    return !document.body.classList.contains('in-game') && !$('home').classList.contains('hidden') &&
      !document.querySelector('.modal:not(.hidden), .sheet-wrap:not(.hidden)');
  }
  function showWaitingWin() {
    const id = Object.keys(winsToShow)[0];
    if (id && homeFree()) { delete winsToShow[id]; raceResult(id); }
  }
  // wins collected nowhere yet (e.g. a friend finished after you left): shown once the home page is free
  function checkUnclaimedWins() {
    if (!Game.srv) return;
    Server.call('match-list', {}, { quiet: true }).then(function (r) {
      (r.list || []).forEach(function (race) { if (wonUnclaimed(race)) winsToShow[race.id] = 1; });
    }, function () { /* offline: next time */ });
  }

  // a friend opened a race link
  function joinFromLink() {
    let id = null;
    try { id = new URLSearchParams(location.search).get('race'); } catch (e) { /* old browser */ }
    if (!id || !/^[a-z0-9]{4,16}$/.test(id)) return false;
    try { history.replaceState(history.state, '', location.pathname); } catch (e) { /* ignore */ }
    joinRace(id);
    return true;
  }

  // ======================= HOME PAGE ======================================
  function refreshHome() {
    const s = S();
    const dp = Game.dailyState();
    $('dp-btn').classList.toggle('ready', !(dp && dp.done));
    $('chest-btn').classList.toggle('ready', chestReady());
    $('chest-fill').style.height = Math.min(100, s.chestStars / CHEST_STARS * 100) + '%';
    $('ach-btn').classList.toggle('ready', achReady());
    if (Game.srv && typeof App !== 'undefined' && App.welcomeOffer && !document.querySelector('.modal:not(.hidden), .sheet-wrap:not(.hidden)')) App.welcomeOffer();
    if (Game.srv) showWaitingWin();
  }
  // ======================= WEEKLY PRIZES ==================================
  // first visit of a new week: if this player was in last week's top 3, they get a prize
  function weeklyCheck(done) {
    if (Game.srv) { srvWeeklyCheck(done); return; }
    const s = S(), lw = Board.lastWeekKey();
    Board.weekRoll(s);
    if (s.wkPaid === lw || s.pwk !== lw || !(s.pww > 0)) { done(false); return; }
    Board.weekly('last', function (list) {
      if (!list) { done(false); return; }                       // offline: try again next time
      s.wkPaid = lw; Game.persist();
      const k = list.filter(function (p) { return !p.bot; }).findIndex(function (p) { return p.id === s.pid; });   // computer players never take a prize
      if (k < 0 || k > 2) { done(false); return; }
      const prize = WEEKLY_PRIZES[k];
      const body = el('div', 'race-box');
      body.appendChild(el('div', 'race-vs', ['🥇', '🥈', '🥉'][k] + ' You finished #' + (k + 1) + ' last week!'));
      body.appendChild(el('div', 'dp-chips', '+' + s.pww + ' LEVELS IN ONE WEEK'));
      sheet({ icon: '🏆', title: 'WEEKLY CHAMPION', body: body,
        main: { text: 'CLAIM REWARD · ' + prize.toLocaleString() + ' 🪙', action: function () {
          s.coins += prize; Game.persist(); closeSheet(); reward(prize); setTimeout(showStreak, 900);
        } } });
      done(true);
    });
  }

  // with the server: it decides last week's top 3 (once, for everyone) and pays the prize once
  function srvWeeklyCheck(done) {
    const s = S(), lw = Board.lastWeekKey();
    if (s.wkPaid === lw) { done(false); return; }
    Server.call('rewards-weekly', {}, { quiet: true }).then(function (r) {
      s.wkPaid = lw; Game.persist();
      const k = r.result.place;
      if (!(k >= 0 && k <= 2) || !(r.result.prize > 0)) { Game.applyView(r.view, true); done(false); return; }
      const body = el('div', 'race-box');
      body.appendChild(el('div', 'race-vs', ['🥇', '🥈', '🥉'][k] + ' You finished #' + (k + 1) + ' last week!'));
      if (r.result.levels > 0) body.appendChild(el('div', 'dp-chips', '+' + r.result.levels + ' LEVELS IN ONE WEEK'));
      sheet({ icon: '🏆', title: 'WEEKLY CHAMPION', body: body,
        main: { text: 'CLAIM REWARD · ' + r.result.prize.toLocaleString() + ' 🪙', action: function () {
          Game.applyView(r.view, true); App.update(); closeSheet(); reward(r.result.prize); setTimeout(showStreak, 900);
        } } });
      done(true);
    }, function () { done(false); });                     // offline: try again next time
  }
  // after the loading screen: race link first, then a weekly prize, otherwise the daily streak
  // a new player's welcome reward (the coins are already in their balance)
  function welcome(next) {
    const s = S();
    if (!s.welcome) { next(); return; }
    const coins = typeof s.welcome === 'number' ? s.welcome : Game.START_COINS;
    const body = el('div', 'race-box');
    body.appendChild(el('div', 'race-vs', 'Welcome, Explorer! Your adventure begins with ' + coins + ' free coins.'));
    sheet({ icon: '🎁', title: 'WELCOME!', body: body,
      main: { text: 'START · +' + coins + ' 🪙', cls: 'green', action: function () {
        delete S().welcome; Game.persist(); closeSheet(); reward(coins); setTimeout(next, 900);
      } } });
  }
  function onStart() {
    applySkin();
    if (!joinFromLink()) setTimeout(function () { welcome(function () { weeklyCheck(function (shown) { if (!shown) showStreak(); }); }); }, 300);
    checkInbox(true);
    setInterval(function () { if (!document.hidden) checkInbox(false); }, 60000);
    setTimeout(checkUnclaimedWins, 2500);
  }

  function init() {
    // the x: close, and tell the window if it wants to know (e.g. stop looking for a race opponent)
    $('x-close').onclick = function () { const f = sheetOnClose; sheetOnClose = null; closeSheet(); if (f) f(); };
    $('dp-btn').onclick = dailyBoard;
    $('race-btn').onclick = openRaces;
    $('friends-btn').onclick = function () { openFriends(); };
    $('chest-btn').onclick = openChestScreen;
    $('ach-btn').onclick = openAchievements;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  return { sheet: sheet, onStart: onStart, refreshHome: refreshHome, dailyBoard: dailyBoard, dailyList: dailyList, raceResult: raceResult, watchWin: watchWin,
    settleRace: function (id) { Board.raceGet(id, function (race) { if (race) settleComputer(id, race, function () {}); }); },
           playerCard: playerCard, openFriends: openFriends, checkInbox: checkInbox, askLives: askLives,
           fillSkins: fillSkins, applySkin: applySkin, showStreak: showStreak, closeSheet: closeSheet };
})();
