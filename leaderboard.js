/* ==========================================================================
   LEADERBOARD - every player's level and stars in one online list
   --------------------------------------------------------------------------
   Uses a free Firebase Realtime Database (no extra code library needed).
   To switch it on:
     1. Go to https://console.firebase.google.com and add a project (free).
     2. Build > Realtime Database > Create database > "Start in test mode".
     3. Copy the database address (like https://code-quest-1234-default-rtdb.firebaseio.com)
        into LEADERBOARD_URL below and publish.
     4. Under "Rules" paste this (players, daily puzzle ranking and races):
          { "rules": {
              "players": { ".read": true, "$id": { ".write": true } },
              "daily":   { ".read": true, "$day": { "$id": { ".write": true } } },
              "races":   { ".read": true, "$race": { ".write": true } },
              "inbox":   { "$id": { ".read": true, ".write": true } } } }
   While LEADERBOARD_URL is empty the leaderboard shows only this player.

   COMPUTER PLAYERS: 100 made-up players (made the same way every time, never
   stored online) fill the all-time and weekly boards. Real players push them
   off the bottom of the board as more people play.
   ========================================================================== */
'use strict';

const LEADERBOARD_URL = 'https://code-quest-bf804-default-rtdb.firebaseio.com';
const LEADERBOARD_SIZE = 100;     // how many players the all-time list shows
const WEEKLY_SIZE = 50;           // how many players the weekly list shows
const WEEKLY_PRIZES = [5000, 2500, 1000];    // coins for the 1st, 2nd and 3rd REAL player of each week
const BOT_COUNT = 100;            // computer players
const BOT_TOP_LEVEL = 203;        // the best computer player's level
const BOT_START_DAY = '2026-11-29';  // computer players have their starting levels on this day (UTC)...
// ...and then every day each one wins some levels, picked at random per player per day,
// so the order keeps changing. [chance, levels] - the rest of the time it's 3 or 4.
const BOT_DAY_GAINS = [[0.07, 10], [0.25, 5]];
const BOT_DAY_NORMAL = [3, 4];

const Board = (function () {
  function base() {
    let u = LEADERBOARD_URL;
    if (Server.devTools) { try { u = localStorage.getItem('ctcm-lb-url') || u; } catch (e) { /* ignore */ } }   // testing override (developer tools only)
    return u.replace(/\/+$/, '');
  }
  // with the game server on, everything here comes from the server (written only by it);
  // the old open database is not used at all
  const SRV = typeof Server !== 'undefined' && Server.on;
  function on() { return SRV || (!!base() && !!window.fetch); }
  // a quiet server call: done(result) or done(undefined) when offline / refused
  function ask(name, data, done) {
    Server.call(name, data || {}, { quiet: true }).then(function (r) { done(r); }, function () { done(undefined); });
  }

  // ======================= COMPUTER PLAYERS ================================
  // a fixed random number maker: the same seed always gives the same numbers
  function seeded(seed) {
    let h = 1779033703 ^ String(seed).length;
    for (let i = 0; i < String(seed).length; i++) { h = Math.imul(h ^ String(seed).charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
    let a = h >>> 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  let botList = null;
  function bots() {
    if (botList) return grow(botList);
    const r = seeded('code-quest-players');
    const seen = {};
    botList = [];
    for (let i = 0; i < BOT_COUNT; i++) {
      // levels spread from BOT_TOP_LEVEL down to 1, more of them low than high
      const f = (BOT_COUNT - 1 - i) / (BOT_COUNT - 1);
      let level = i === 0 ? BOT_TOP_LEVEL : Math.round(1 + (BOT_TOP_LEVEL - 6) * Math.pow(f, 1.7) + (r() * 6 - 3));
      level = Math.max(1, Math.min(i === 0 ? BOT_TOP_LEVEL : BOT_TOP_LEVEL - 4, level));
      let name;
      do { name = Game.randomName(r); } while (seen[name.toLowerCase()]);
      seen[name.toLowerCase()] = 1;
      const open = (typeof AVATARS !== 'undefined' ? AVATARS : [{ lvl: 1 }]).map(function (a, k) { return !a.buy && a.lvl <= level ? k : -1; }).filter(function (k) { return k >= 0; });   // free characters only
      const id = (1690000000000 + Math.floor(r() * 4e10)).toString(36) + r().toString(36).slice(2, 8);
      botList.push({ id: id, code: userCode(seeded('code-' + id)), name: name, avatar: open[Math.floor(r() * open.length)] || 0, level: level,
                     base: level, starRate: 1.9 + r() * 0.9, stars: 0, wins: level - 1, bot: true, seed: i });
    }
    return grow(botList);
  }

  // ---- computer players win levels every day ----
  const DAY = 86400000;
  const START = Math.floor(Date.parse(BOT_START_DAY + 'T00:00:00Z') / DAY);
  const FROM = START - 60;        // levels are worked out from here, so past weeks have computer players too
  function dayGain(b, day) {
    const x = seeded(b.id + '|day' + day)();
    for (let k = 0; k < BOT_DAY_GAINS.length; k++) {
      if (x < BOT_DAY_GAINS[k][0]) return BOT_DAY_GAINS[k][1];
    }
    return x < 0.66 ? BOT_DAY_NORMAL[0] : BOT_DAY_NORMAL[1];
  }
  const doneDays = {};            // id|day -> levels won on all days before that day (since START)
  function before(b, day) {
    const k = b.id + '|' + day;
    if (doneDays[k] !== undefined) return doneDays[k];
    let sum = 0;
    for (let d = FROM; d < day; d++) sum += dayGain(b, d);
    return (doneDays[k] = sum);
  }
  // a computer player's level at time t (the day's levels come in bit by bit through the day)
  function levelAt(b, t) {
    const day = Math.max(FROM, Math.floor(t / DAY));
    const part = t < FROM * DAY ? 0 : Math.min(dayGain(b, day), Math.floor(dayGain(b, day) * ((t % DAY) / DAY + seeded(b.id + '|off')() * 0.3)));
    return Math.max(1, b.base + before(b, day) + part - before(b, START));
  }
  function grow(list) {
    const now = Date.now();
    list.forEach(function (b) {
      b.level = levelAt(b, now);
      b.wins = b.level - 1;
      b.stars = Math.round((b.level - 1) * b.starRate);
    });
    return list;
  }
  function isBot(id) { return bots().some(function (b) { return b.id === id; }); }
  function bot(id) { return bots().filter(function (b) { return b.id === id; })[0] || null; }

  // ======================= WEEKS ===========================================
  // a week runs Monday 00:00 to Sunday 24:00 (UTC); its key is the Monday, e.g. "2026-11-23"
  function weekKey(t) {
    const d = new Date(t === undefined ? Date.now() : t);
    const m = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (d.getUTCDay() + 6) % 7);
    return new Date(m).toISOString().slice(0, 10);
  }
  function weekStart(key) { return Date.parse(key + 'T00:00:00Z'); }
  function lastWeekKey() { return weekKey(weekStart(weekKey()) - 86400000); }
  function weekEndsIn() { return weekStart(weekKey()) + 7 * 86400000 - Date.now(); }
  // keep this player's "levels won this week" up to date (call before reading or adding to it)
  function weekRoll(s) {
    const k = weekKey();
    if (s.wk === k) return;
    if (s.wk) { s.pwk = s.wk; s.pww = s.ww || 0; }
    s.wk = k; s.ww = 0;
  }
  // levels a computer player has won in a week (grows through the week)
  function botWeek(b, key, now) {
    const from = weekStart(key), to = Math.min(now || Date.now(), from + 7 * DAY);
    return Math.max(0, levelAt(b, to) - levelAt(b, from));
  }

  // ======================= THIS PLAYER =====================================
  let last = '';
  // send this player's entry (only when something changed)
  function push(s) {
    if (SRV || !on()) return;                 // the server publishes your entry itself
    weekRoll(s);
    const me = { name: s.name, code: s.code, avatar: s.avatar, level: s.level, stars: s.stars, wins: s.wins, at: Date.now(),
                 wk: s.wk, ww: s.ww || 0, pwk: s.pwk || '', pww: s.pww || 0 };
    const key = [me.name, me.code, me.avatar, me.level, me.stars, me.wk, me.ww].join('|');
    if (key === last) return;
    last = key;
    fetch(base() + '/players/' + encodeURIComponent(s.pid) + '.json', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(me)
    }).catch(function () { last = ''; });
  }

  function get(path, done) {
    if (!on()) { done(null); return; }
    fetch(base() + path + '.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) { done(j); }).catch(function () { done(undefined); });     // undefined = offline
  }
  function put(path, obj, done) {
    if (!on()) { if (done) done(false); return; }
    fetch(base() + path + '.json', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) })
      .then(function (r) { if (done) done(r.ok); }).catch(function () { if (done) done(false); });
  }
  function del(path, done) {
    if (!on()) { if (done) done(false); return; }
    fetch(base() + path + '.json', { method: 'DELETE' }).then(function (r) { if (done) done(r.ok); }).catch(function () { if (done) done(false); });
  }
  function human(id, p) {
    p = p || {};
    return { id: id, name: String(p.name || 'Player').slice(0, 16), code: String(p.code || ''), avatar: +p.avatar || 0, level: +p.level || 1, stars: +p.stars || 0,
             at: +p.at || 0, wk: p.wk || '', ww: +p.ww || 0, pwk: p.pwk || '', pww: +p.pww || 0 };
  }
  // real players first; computer players fill the places that are left
  function fill(humans, botsList, size, better) {
    humans.sort(better); botsList.sort(better);
    const room = Math.max(0, size - humans.length);
    return humans.concat(botsList.slice(0, room)).sort(better);
  }

  // ---- all-time board: done(top list, full list) - best first ----
  function load(done) {
    if (SRV) {
      ask('board-get', { which: 'all' }, function (r) {
        if (!r) { done(null); return; }
        const humans = r.list.map(function (p) { return { id: p.id, code: p.code, name: p.name, avatar: p.avatar, frame: p.frame, bg: p.bg, level: p.level, stars: p.stars }; });
        const list = fill(humans, bots().slice(), LEADERBOARD_SIZE, function (a, b) { return b.level - a.level || b.stars - a.stars; });
        done(list.slice(0, LEADERBOARD_SIZE), list);
      });
      return;
    }
    get('/players', function (all) {
      if (all === undefined || all === null && !on()) { done(null); return; }
      const humans = Object.keys(all || {}).map(function (id) { return human(id, all[id]); });
      const list = fill(humans, bots().slice(), LEADERBOARD_SIZE, function (a, b) { return b.level - a.level || b.stars - a.stars; });
      done(list.slice(0, LEADERBOARD_SIZE), list);
    });
  }
  // ---- weekly board: levels won this week. which = 'this' or 'last' ----
  function weekly(which, done) {
    const key = which === 'last' ? lastWeekKey() : weekKey();
    const end = which === 'last' ? weekStart(key) + 7 * 86400000 : Date.now();
    if (SRV) {
      ask('board-get', { which: which === 'last' ? 'last' : 'week' }, function (r) {
        if (!r) { done(null); return; }
        const humans = r.list.filter(function (p) { return p.score > 0; });
        const bl = bots().map(function (b) { return Object.assign({ score: botWeek(b, r.week, end) }, b); }).filter(function (b) { return b.score > 0; });
        done(fill(humans, bl, WEEKLY_SIZE, function (a, b) { return b.score - a.score || b.level - a.level; }).slice(0, WEEKLY_SIZE), r.week);
      });
      return;
    }
    get('/players', function (all) {
      if (all === undefined || all === null && !on()) { done(null); return; }
      const humans = Object.keys(all || {}).map(function (id) { return human(id, all[id]); }).map(function (p) {
        p.score = p.wk === key ? p.ww : p.pwk === key ? p.pww : 0; return p;
      }).filter(function (p) { return p.score > 0; });
      const bl = bots().map(function (b) { return Object.assign({ score: botWeek(b, key, end) }, b); }).filter(function (b) { return b.score > 0; });
      done(fill(humans, bl, WEEKLY_SIZE, function (a, b) { return b.score - a.score || b.level - a.level; }).slice(0, WEEKLY_SIZE), key);
    });
  }

  const clean = function (p) {
    // a computer player in a race "finishes" at its finish time, not before
    const fin = +p.fin || 0;
    return { name: String(p.name || 'Player').slice(0, 16), avatar: +p.avatar || 0, tries: +p.tries || 99, ms: +p.ms || 0,
             done: !!p.done && !(fin > Date.now()), paid: !!p.paid, fin: fin, set: !!p.set };
  };

  // ---- friends: find a player by their user code (usernames can be the same for many players) ----
  function findByCode(code, done) {
    if (SRV) { ask('social-find', { code: code }, function (r) { done(r === undefined ? undefined : r.player); }); return; }
    players(function (all) {
      if (all === null) { done(undefined); return; }
      const want = String(code).replace(/\s+/g, '').toUpperCase();
      const id = Object.keys(all).filter(function (k) { return String((all[k] || {}).code || '').toUpperCase() === want; })[0];
      done(id ? { id: id, code: all[id].code, name: all[id].name, avatar: +all[id].avatar || 0, level: +all[id].level || 1, stars: +all[id].stars || 0 } : null);
    });
  }
  // everyone (real and computer players) as { id: entry }
  function players(done) {
    if (SRV) {                                 // with the server: your friends (with their levels) and the computer players
      ask('social-get', {}, function (r) {
        if (!r) { done(null); return; }
        const out = {};
        bots().forEach(function (b) { out[b.id] = b; });
        r.friends.forEach(function (f) { out[f.id] = f; });
        done(out);
      });
      return;
    }
    get('/players', function (all) {
      if (all === undefined) { done(null); return; }
      const out = {};
      bots().forEach(function (b) { out[b.id] = b; });
      Object.keys(all || {}).forEach(function (id) { out[id] = all[id]; });
      done(out);
    });
  }
  // real players seen in the last few days (for random races)
  function active(days, done) {
    get('/players', function (all) {
      if (!all) { done([]); return; }
      const since = Date.now() - days * 86400000;
      done(Object.keys(all).map(function (id) { return human(id, all[id]); }).filter(function (p) { return p.at >= since; }));
    });
  }

  // ---- messages between players (race invites, "added you as a friend") ----
  function inbox(pid, done) {
    if (SRV) { ask('social-get', {}, function (r) { done(r ? r.inbox || {} : null); }); return; }
    get('/inbox/' + encodeURIComponent(pid), function (m) { done(m === undefined ? null : m || {}); });
  }
  function send(toPid, msgId, msg, done) {
    if (SRV || isBot(toPid)) { if (done) done(true); return; }   // the server sends messages; computer players have no inbox
    put('/inbox/' + encodeURIComponent(toPid) + '/' + msgId, msg, done);
  }
  function unsend(pid, msgId) {
    if (SRV) { if (pid === Server.uid()) ask('social-dismiss', { msg: msgId }, function () {}); return; }   // only your own messages
    del('/inbox/' + encodeURIComponent(pid) + '/' + msgId);
  }

  // ---- daily puzzle: fewest tries first, then fastest ----
  function dailyPush(day, pid, me) { if (!SRV) put('/daily/' + day + '/' + encodeURIComponent(pid), me); }
  function dailyLoad(day, done) {
    if (SRV) {
      ask('daily-board', {}, function (r) {
        done(r ? r.list.map(function (p) { return { id: p.id, name: p.name, avatar: p.avatar, frame: p.frame, tries: p.tries, ms: p.ms, done: true, paid: true, fin: 0 }; }) : null);
      });
      return;
    }
    get('/daily/' + day, function (all) {
      if (all === undefined) { done(null); return; }
      const list = Object.keys(all || {}).map(function (id) { return Object.assign({ id: id }, clean(all[id])); });
      list.sort(function (a, b) { return a.tries - b.tries || a.ms - b.ms; });
      done(list);
    });
  }

  // ---- races ----
  function raceCreate(id, race, done) { put('/races/' + id, race, done); }
  function raceCancel(id) { del('/races/' + id); }
  function raceGet(id, done) {
    if (SRV) {                                 // the server's match record (results by the server clock)
      Server.call('match-get', { id: id }, { quiet: true }).then(function (r) { done(r.match || null); },
        function (e) { done(e && e.code === 'bad-match' ? null : undefined); });
      return;
    }
    get('/races/' + id, function (r) {
      if (r === undefined) { done(undefined); return; }
      if (!r) { done(null); return; }
      const players = Object.keys(r.players || {}).map(function (pid) { return Object.assign({ id: pid }, clean(r.players[pid])); });
      done({ by: r.by || {}, at: r.at || 0, day: r.day || '', fee: +r.fee || 0, max: +r.max || 10, invited: r.invited || [],
             random: !!r.random, players: players });
    });
  }
  function raceSubmit(id, pid, me, done) { put('/races/' + id + '/players/' + encodeURIComponent(pid), me, done); }

  return { on: on, push: push, load: load, weekly: weekly, dailyPush: dailyPush, dailyLoad: dailyLoad,
           raceCreate: raceCreate, raceCancel: raceCancel, raceGet: raceGet, raceSubmit: raceSubmit,
           findByCode: findByCode, players: players, active: active, inbox: inbox, send: send, unsend: unsend,
           bots: bots, isBot: isBot, bot: bot, seeded: seeded,
           weekKey: weekKey, lastWeekKey: lastWeekKey, weekEndsIn: weekEndsIn, weekRoll: weekRoll };
})();
