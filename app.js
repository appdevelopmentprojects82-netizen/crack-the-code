/* ==========================================================================
   SCREENS - loading screen, home, shop, leaderboard, profile, settings
   ========================================================================== */
'use strict';

// ---------------- SETTINGS (easy to change) ----------------
const SPLASH_MIN_SECONDS = 2.2;   // the loading screen shows at least this long
const SUPPORT_EMAIL = '';         // e.g. 'help@yourgame.com' - adds an "Email support" button to Help & Support

// 30 characters for the profile picture. lvl = level needed to unlock it.
const AVATARS = [
  { e: '🦊', lvl: 1 },   { e: '🐼', lvl: 1 },   { e: '🐸', lvl: 1 },   { e: '🐱', lvl: 3 },   { e: '🐶', lvl: 5 },
  { e: '🐵', lvl: 8 },   { e: '🐯', lvl: 10 },  { e: '🐨', lvl: 13 },  { e: '🐷', lvl: 16 },  { e: '🐰', lvl: 20 },
  { e: '🦁', lvl: 25 },  { e: '🐻', lvl: 30 },  { e: '🐙', lvl: 35 },  { e: '🦉', lvl: 40 },  { e: '🐧', lvl: 45 },
  { e: '🤖', lvl: 50 },  { e: '👻', lvl: 60 },  { e: '👽', lvl: 70 },  { e: '🎃', lvl: 80 },  { e: '🦄', lvl: 90 },
  { e: '🐲', lvl: 100 }, { e: '🧙', lvl: 115 }, { e: '🥷', lvl: 130 }, { e: '🧛', lvl: 145 }, { e: '🧜', lvl: 160 },
  { e: '🧞', lvl: 175 }, { e: '🦸', lvl: 190 }, { e: '🧟', lvl: 210 }, { e: '💀', lvl: 230 }, { e: '🤴', lvl: 250 }
].concat(typeof Style !== 'undefined' ? Style.premiumAvatars() : []);   // Style Shop characters: 30, 31, ... (owned only)
const AVATAR_COLOURS = ['#ff8a3d', '#4cc9ff', '#25c45f', '#c77dff', '#ff5c8a', '#ffd84a'];
const AVATAR_MOVES = ['bob', 'wiggle', 'bounce', 'tilt', 'pulse'];
// -----------------------------------------------------------

const App = (function () {
  const $ = function (id) { return document.getElementById(id); };
  const S = function () { return Game.data(); };
  let screen = 'splash';

  // ======================= LOADING SCREEN =================================
  function splash() {
    const box = document.querySelector('.splash-digits');
    for (let i = 0; i < 16; i++) {
      const d = document.createElement('span');
      d.textContent = Math.floor(Math.random() * 10);
      d.style.left = (4 + Math.random() * 92) + '%';
      d.style.fontSize = (14 + Math.random() * 30) + 'px';
      d.style.animationDelay = (-Math.random() * 7) + 's';
      d.style.animationDuration = (5 + Math.random() * 5) + 's';
      box.appendChild(d);
    }
    const files = ['art/splash.jpg', 'art/wood.jpg', 'pictures/' + (((S().level - 1) % PICTURES) + 1) + '.jpg'];
    let loaded = 0;
    const start = Date.now();
    const bar = $('load-bar');
    let shown = 0;
    const tick = setInterval(function () {
      const byTime = Math.min(1, (Date.now() - start) / (SPLASH_MIN_SECONDS * 1000));
      const target = Math.min(byTime, (loaded + 0.5) / files.length);
      shown += (target - shown) * 0.25;
      bar.style.width = Math.round(shown * 100) + '%';
      if (loaded >= files.length && byTime >= 1 && Game.ready()) {     // with the server: also wait for this player's state
        clearInterval(tick);
        bar.style.width = '100%';
        $('load-text').textContent = 'READY!';
        setTimeout(function () {
          $('splash').classList.add('gone');
          show('home');                         // always start on the home page (a level in progress is kept)
          Board.push(S());
          Extras.onStart();
          setTimeout(function () { $('splash').remove(); }, 700);
        }, 250);
      }
    }, 50);
    files.forEach(function (f) {
      const im = new Image();
      im.onload = im.onerror = function () { loaded++; };
      im.src = f;
    });
  }

  // ======================= SCREENS ========================================
  function show(name, fromHistory) {
    if (name === screen) { update(); return; }
    if (screen === 'game') Game.close();
    // the phone's back button returns to the home page
    if (!fromHistory && name !== 'home' && screen === 'home') { try { history.pushState({ sub: 1 }, ''); } catch (e) { /* ignore */ } }
    screen = name;
    ['home', 'shop-screen', 'ranks', 'app'].forEach(function (id) { $(id).classList.add('hidden'); });
    const map = { home: 'home', shop: 'shop-screen', ranks: 'ranks', game: 'app' };
    $(map[name]).classList.remove('hidden');
    $('nav').classList.toggle('hidden', name === 'game');
    document.querySelectorAll('#nav button').forEach(function (b) { b.classList.toggle('on', b.dataset.go === name); });
    document.body.classList.toggle('in-game', name === 'game');
    if (name === 'shop') buildShop();
    if (name === 'ranks') buildRanks();
    if (name === 'home') mapLevel = 0;              // redraw the map (and scroll to the next level)
    update();
  }
  // after = something to open once the home page is showing (e.g. the daily ranking)
  let afterHome = null;
  function home(after) {
    closeModals();
    if (history.state && history.state.sub) { afterHome = after || null; history.back(); }   // popstate brings us home
    else { show('home', true); if (after) after(); }
  }
  window.addEventListener('popstate', function () {
    closeModals(); show('home', true);
    const f = afterHome; afterHome = null;
    if (f) f();
  });
  function closeModals() { ['lives-modal', 'profile', 'settings', 'notice', 'daily', 'adr', 'x-modal'].forEach(function (id) { $(id).classList.add('hidden'); }); }

  function play() { playMode('level'); }
  // "buy more coins" from anywhere (a level keeps its progress)
  function goShop() { closeModals(); show('shop'); }
  // the quest, today's daily puzzle, or a race
  function playMode(which, id) {
    show('game');
    if (!Game.open(which, id)) show('home', true);
  }

  // ======================= HOME ===========================================
  let mapLevel = 0, mapSeen = 0;
  window.addEventListener('resize', function () { if (screen === 'home') { mapLevel = 0; update(); } });
  // frame: a Style Shop frame id (other players' frames come from the server)
  function avatarHTML(el, i, frame) {
    const a = AVATARS[i] || AVATARS[0];
    el.style.setProperty('--av', a.buy === 'av_dragon' ? '#ffd84a' : AVATAR_COLOURS[i % AVATAR_COLOURS.length]);
    el.innerHTML = '';
    const f = document.createElement('span');
    f.className = 'fig ' + (a.anim === 'float' ? 'st-float' : AVATAR_MOVES[i % AVATAR_MOVES.length]);
    f.textContent = a.e;
    el.appendChild(f);
    el.classList.toggle('st-glow', a.anim === 'glow');
    el.classList.toggle('st-shimmer', a.anim === 'shimmer');
    if (frame) el.dataset.frame = frame; else delete el.dataset.frame;
  }
  function myFrame() { return typeof Style !== 'undefined' ? Style.equipped('frame') : ''; }
  function update() {
    const s = S();
    Game.regenLives();
    ['home-coins', 'shop-coins'].forEach(function (id) { coinText($(id), '🪙 ' + s.coins.toLocaleString()); });
    const inf = Game.unlimited();
    $('home-lives').firstElementChild.textContent = inf ? '∞' : s.lives;
    document.querySelectorAll('.heart').forEach(function (h) { h.classList.toggle('full', s.lives >= Game.LIVES_MAX && !inf); h.classList.toggle('inf', inf); });
    $('daily-btn').classList.toggle('ready', Game.dailyReady());
    if (!$('daily').classList.contains('hidden')) fillDaily();
    if (!$('adr').classList.contains('hidden')) fillAds();
    if (screen === 'home' && (mapLevel !== s.level || !$('play-btn'))) {
      mapLevel = s.level;
      Quest.drawMap($('map'), s.level, play, mapSeen);          // glides up from the last level seen
      mapSeen = s.level;
    }
    Extras.refreshHome();
    $('home-ad').classList.toggle('ready', Game.adDay().count < Game.AD_LADDER[Game.AD_LADDER.length - 1].ads);
    avatarHTML($('pfp-btn'), s.avatar, myFrame());
    const wait = Game.nextLifeIn();
    const note = inf ? '❤️ ∞ Unlimited lives · ' + clock(Game.unlimitedLeft())
      : s.lives <= 0 ? (wait ? '❤️ Next life in ' + clock(wait) : 'Out of lives')
      : s.level === 101 ? 'NEW: 5-DIGIT CODES!' : s.level === 201 ? 'NEW: 6-DIGIT CODES!' : '';
    $('play-note').textContent = note;
    $('play-note').classList.toggle('hidden', !note);
    Game.render();
    if (!$('lives-modal').classList.contains('hidden')) fillLives();
    if (screen === 'shop') refreshShop();
  }
  function clock(ms) {
    const t = Math.ceil(ms / 1000);
    const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, sec = t % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec).padStart(2, '0');
  }
  setInterval(function () { if (screen === 'home' || !$('lives-modal').classList.contains('hidden') || !$('daily').classList.contains('hidden') || !$('adr').classList.contains('hidden')) update(); }, 1000);

  // max = end of the line; marks = [{ at, label, state: 'done' | 'ready' | '' }]
  function ladder(el, max, value, marks) {
    const key = max + '|' + value + '|' + marks.map(function (m) { return m.state; }).join(',');
    if (el.dataset.key === key) return;
    el.dataset.key = key;
    el.innerHTML = '';
    const track = document.createElement('div'); track.className = 'lad-track';
    const fill = document.createElement('i'); fill.style.width = Math.min(100, value / max * 100) + '%';
    track.appendChild(fill); el.appendChild(track);
    marks.forEach(function (m) {
      const k = document.createElement('div');
      k.className = 'lad-mark ' + (m.state || (value >= m.at ? 'done' : ''));
      k.style.left = (m.at / max * 100) + '%';
      const r = document.createElement('b'); r.className = 'lad-prize'; coinText(r, m.label); k.appendChild(r);
      const pin = document.createElement('i'); pin.className = 'lad-pin'; pin.textContent = m.state === 'done' ? '✓' : (m.pin || m.at); k.appendChild(pin);
      if (m.cap) { const cp = document.createElement('small'); cp.className = 'lad-cap'; cp.textContent = m.cap; k.appendChild(cp); }
      el.appendChild(k);
    });
  }
  function untilMidnight() {
    const now = new Date();
    if (Game.srv) return '⏳ ' + clock(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1) - now);   // server: resets at 00:00 UTC
    return '⏳ ' + clock(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now);
  }
  function popCoins() {
    ['home-coins', 'shop-coins', 'coins'].forEach(function (id) { const c = $(id); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); });
  }

  // ======================= WATCH & EARN ===================================
  // 1 ad = 50 coins, 3 ads = 200 more, 5 ads = 300 more (every day)
  function openAds() { fillAds(); $('adr').classList.remove('hidden'); }
  function fillAds() {
    const a = Game.adDay(), L = Game.AD_LADDER, max = L[L.length - 1].ads;
    ladder($('adr-line'), max, a.count, L.map(function (t) { return { at: t.ads, label: '+' + t.coins + ' 🪙', state: a.count >= t.ads ? 'done' : '' }; }));
    $('adr-count').textContent = '🎬 ' + a.count + '/' + max;
    $('adr-reset').textContent = untilMidnight();
    const b = $('adr-watch');
    b.disabled = a.count >= max;
    b.textContent = a.count >= max ? '✓ ALL DONE TODAY' : '🎬 WATCH AD';
  }
  function watchAdForCoins() {
    if (Game.srv) {                                    // paid by the server after Google confirms the ad
      $('adr-watch').disabled = true;
      Ads.earn('watch', function (r) {
        if (r && r.coins) { buzz(40); Sounds.play('correct'); Game.toast('+' + r.coins + ' 🪙'); popCoins(); }
        fillAds(); update();
      }, Game.musicHooks);
      return;
    }
    Ads.reward(function (watched) {
      if (!watched) { Game.toast('No ad available right now — try again later'); return; }
      const got = Game.adWatched();
      buzz(40);
      if (got) { Sounds.play('correct'); Game.toast('+' + got + ' 🪙'); popCoins(); }
      else Sounds.play('hint');
      update();
    }, Game.musicHooks);
  }

  // ======================= SHARE THE GAME =================================
  function shareGame() {
    const url = location.origin + location.pathname;
    const text = 'Can you crack the codes and escape? Play Code Hunt: Escape with me!';
    if (navigator.share) {
      navigator.share({ title: 'Code Hunt: Escape', text: text, url: url }).catch(function () { /* closed */ });
      return;
    }
    const done = function () { Game.toast('🔗 Link copied — send it to your friends!'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text + ' ' + url).then(done, function () { Game.toast(url); });
    else Game.toast(url);
  }

  // ======================= LIVES ==========================================
  function livesModal() {
    fillLives();
    $('lives-modal').classList.remove('hidden');
  }
  function fillLives() {
    const s = S();
    const full = s.lives >= Game.LIVES_MAX;
    const wait = Game.nextLifeIn();
    const inf = Game.unlimited();
    $('lm-count').textContent = inf ? '∞' : s.lives;
    $('lm-title').textContent = inf ? 'UNLIMITED LIVES' : s.lives <= 0 ? 'OUT OF LIVES' : full ? 'LIVES FULL' : 'LIVES';
    $('lm-text').textContent = inf ? 'Losing a level costs no life right now.' : '';
    $('lm-timer').textContent = inf ? '⏳ ' + clock(Game.unlimitedLeft()) + ' left' : full ? '' : (wait ? '❤️ +1 in ' + clock(wait) : '');
    fillInfPasses();
    coinText($('lm-refill'), 'REFILL ❤️ · ' + Game.LIFE_REFILL_PRICE.toLocaleString() + ' 🪙');
    $('lm-refill').disabled = full || s.coins < Game.LIFE_REFILL_PRICE;
    $('lm-refill').classList.toggle('hidden', full || inf);
    const short = $('lm-short');
    short.innerHTML = '';
    if (!full && !inf && s.coins < Game.LIFE_REFILL_PRICE) {
      const need = document.createElement('span');
      coinText(need, 'You need ' + (Game.LIFE_REFILL_PRICE - s.coins).toLocaleString() + ' more 🪙  ');
      short.appendChild(need);
      const go = document.createElement('button');
      go.className = 'inline-link'; go.textContent = 'Get coins →';
      go.onclick = function () { $('lives-modal').classList.add('hidden'); Game.close(); show('shop'); };
      short.appendChild(go);
    }
    if (Game.srv && !full && !inf) {                    // a life for a rewarded ad (3 a day)
      const e = S().econ || {}, used = (S().srvAds && S().srvAds.life) || 0, max = e.adLivesPerDay || 3;
      const ad = document.createElement('button');
      ad.className = 'wide-btn lm-ad';
      ad.textContent = used >= max ? '🎬 AD LIVES USED TODAY (' + max + '/' + max + ')' : '🎬 WATCH AD · +1 ❤️  (' + (max - used) + ' LEFT TODAY)';
      ad.disabled = used >= max;
      ad.onclick = function () {
        ad.disabled = true;
        Ads.earn('life', function (r) {
          if (r) { Sounds.play('hint'); buzz([30, 50, 30]); Game.toast('❤️ +1 life!'); Game.afterRefill(); }
          update(); fillLives();
        }, Game.musicHooks);
      };
      short.appendChild(ad);
    }
    if (Game.srv && !full && !inf) {                    // friend life gifts: ask your friends (once a day)
      const ask = document.createElement('button');
      ask.className = 'inline-link lm-ask'; ask.textContent = '❤️ Ask friends for lives →';
      ask.onclick = function () { ask.disabled = true; Extras.askLives(function (ok) { ask.disabled = !!ok; if (ok) ask.textContent = '📨 Friends asked'; }); };
      short.appendChild(ask);
    }
  }
  // unlimited-lives passes (won in daily rewards): switch one on
  function fillInfPasses() {
    const s = S(), box = $('lm-inf');
    const have = Game.INF_PASSES.filter(function (m) { return s.infPasses[m] > 0; });
    const key = have.map(function (m) { return m + 'x' + s.infPasses[m]; }).join(',');
    if (box.dataset.key === key) return;
    box.dataset.key = key;
    box.innerHTML = '';
    if (!have.length) return;
    const lab = document.createElement('div'); lab.className = 'field-label'; lab.textContent = 'YOUR UNLIMITED LIVES';
    box.appendChild(lab);
    have.forEach(function (m) {
      const b = document.createElement('button');
      b.className = 'wide-btn inf-btn';
      b.innerHTML = '<span>❤️∞ ' + m + ' MIN</span><b>×' + s.infPasses[m] + '</b><em>ACTIVATE</em>';
      b.onclick = function () {
        const done = function () {
          Sounds.play('hint'); buzz([30, 50, 30]);
          Game.toast('❤️ ∞ Unlimited lives for ' + m + ' minutes!');
          $('lives-modal').classList.add('hidden');
          update(); Game.afterRefill();
        };
        if (Game.srv) { Game.useInfPass(m, done); return; }      // the server answers, then done()
        if (!Game.useInfPass(m)) return;
        done();
      };
      box.appendChild(b);
    });
  }
  function refill() {
    if (Game.srv) { $('lm-refill').disabled = true; Game.refillLives(refilled); return; }
    if (!Game.refillLives()) return;
    refilled();
  }
  function refilled() {
    Sounds.play('hint');
    buzz([30, 50, 30]);
    $('lives-modal').classList.add('hidden');
    Game.toast('❤️ Lives refilled!');
    update();
    Game.afterRefill();
  }
  function livesChanged(full) {
    update();
    if (!full) return;
    const s = S();
    if (document.hidden && s.settings.notify && window.Notification && Notification.permission === 'granted') {
      const opts = { body: 'Your lives are full ❤️ Come back and crack the next code!', icon: 'icons/icon-192.png', tag: 'lives' };
      if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.ready.then(function (r) { r.showNotification('Code Hunt: Escape', opts); });
      else { try { new Notification('Code Hunt: Escape', opts); } catch (e) { /* not allowed here */ } }
    }
  }

  // ======================= DAILY TARGETS ==================================
  function openDaily() { fillDaily(); $('daily').classList.remove('hidden'); }
  function fillDaily() {
    const d = Game.daily(), T = Game.DAILY_TARGETS, max = T[T.length - 1].levels;
    ladder($('dl-line'), max, d.wins, T.map(function (t, i) {
      return { at: t.levels, pin: t.login ? '👋' : '', cap: t.login ? 'LOGIN' : t.inf ? '❤️∞ ' + t.inf + ' MIN' : '', label: '+' + t.coins + ' 🪙', state: d.claimed[i] ? 'done' : d.wins >= t.levels ? 'ready' : '' };
    }));
    $('dl-count').textContent = '🔓 ' + Math.min(d.wins, max) + '/' + max;
    $('dl-reset').textContent = untilMidnight();
    $('dl-claim').disabled = !Game.dailyReady();
  }
  function claimDaily() {
    if (Game.srv) { $('dl-claim').disabled = true; Game.claimDailyAll(claimedDaily); return; }
    let got = 0, inf = 0;
    Game.DAILY_TARGETS.forEach(function (t, i) { const c = Game.claimDaily(i); got += c; if (c && t.inf) inf += t.inf; });
    claimedDaily(got, inf);
  }
  function claimedDaily(got, inf) {
    if (!got) { update(); return; }
    Sounds.play('correct'); buzz([30, 40, 30]);
    Game.toast('+' + got + ' 🪙' + (inf ? '  +❤️∞ ' + inf + ' min — tap the heart to use it' : ''));
    popCoins();
    update();
  }

  // ======================= PROFILE ========================================
  function openProfile() {
    const s = S();
    avatarHTML($('pf-pic'), s.avatar, myFrame());
    if (typeof Style !== 'undefined') Style.apply();               // your background on the card
    $('pf-name').value = s.name;
    $('pf-code').textContent = s.code;
    $('pf-level').textContent = s.level;
    $('pf-stars').textContent = s.stars;
    $('pf-wins').textContent = s.wins;
    const grid = $('pf-grid');
    grid.innerHTML = '';
    AVATARS.forEach(function (a, i) {
      if (a.buy && !(typeof Style !== 'undefined' && Style.owns(a.buy))) return;   // Style Shop characters: only once bought
      const b = document.createElement('button');
      b.className = 'pfp tile';
      const open = s.level >= a.lvl;
      avatarHTML(b, i);
      if (!open) {
        b.classList.add('locked');
        const l = document.createElement('small'); l.textContent = '🔒 ' + a.lvl; b.appendChild(l);
        b.onclick = function () { Game.toast('Unlocks at level ' + a.lvl); };
      } else {
        if (i === s.avatar) b.classList.add('chosen');
        b.onclick = function () {
          if (Game.srv) {                       // the server checks the character is unlocked
            Server.call('profile-set', { name: s.name, avatar: i }).then(function (r) { Game.applyView(r.view, true); buzz(15); openProfile(); update(); }, function (e) { Game.failed(e); });
            return;
          }
          s.avatar = i; Game.persist(); buzz(15); openProfile(); update(); Board.push(s);
        };
      }
      grid.appendChild(b);
    });
    Extras.fillSkins($('pf-skins'));
    $('pf-streak').textContent = '🔥 ' + ((s.streak && s.streak.run) || 0);
    $('profile').classList.remove('hidden');
  }
  function saveName() {
    const s = S();
    const clean = $('pf-name').value.replace(/[^\p{L}\p{N}_ .-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
    if (Game.srv) {                             // the server checks the name, then it is shown
      $('pf-name').value = s.name;
      if (clean.length < 3 || clean === s.name) return;
      $('pf-name').value = clean;
      Server.call('profile-set', { name: clean, avatar: s.avatar }).then(function (r) { Game.applyView(r.view, true); $('pf-name').value = S().name; update(); },
        function (e) { $('pf-name').value = S().name; Game.failed(e); });
      return;
    }
    if (clean.length >= 3) s.name = clean;
    $('pf-name').value = s.name;
    Game.persist();
    Board.push(s);
  }

  // ======================= SETTINGS =======================================
  function openSettings() {
    fillSettings();
    $('set-note').textContent = '';
    $('settings').classList.remove('hidden');
  }
  function fillSettings() {
    const s = S();
    setToggle('set-sfx', Sounds.sfxOn());
    setToggle('set-music', Sounds.musicOn());
    setToggle('set-vibe', s.settings.vibrate);
    setToggle('set-notify', s.settings.notify && window.Notification && Notification.permission === 'granted');
    const a = Account.status();
    $('acct-kind').textContent = (a.icon ? a.icon + ' ' : '') + a.kind;
    $('acct-name').textContent = a.name;
    $('acct-name').classList.toggle('linked', a.linked);
  }
  function setToggle(id, on) { $(id).classList.toggle('on', !!on); $(id).setAttribute('aria-pressed', on ? 'true' : 'false'); }
  function toggleNotify() {
    const s = S();
    const note = $('set-note');
    if (s.settings.notify) { s.settings.notify = false; Game.persist(); fillSettings(); return; }
    if (!window.Notification) {
      note.textContent = 'This browser can’t show notifications. On iPhone, add the game to your Home Screen first.';
      return;
    }
    Notification.requestPermission().then(function (p) {
      s.settings.notify = p === 'granted';
      Game.persist();
      fillSettings();
      note.textContent = p === 'granted' ? 'We’ll tell you when your lives are full.' : 'Notifications are blocked — allow them in your phone’s settings.';
    });
  }
  function restore() {
    if (Game.srv) { Store.restore(function (msg) { notice('🔄', 'RESTORE PURCHASES', msg); update(); }); return; }
    Pay.restore(function (items, msg) {
      const s = S();
      if (items.indexOf('remove_ads') >= 0 && !s.noAds && !Game.srv) { s.noAds = true; Game.persist(); }   // server: verified purchases only (phase 4)
      notice('🔄', 'RESTORE PURCHASES', s.noAds ? 'Remove ads is active. ' + msg : msg);
    });
  }
  function openHelp() {
    const box = $('support-box');
    box.innerHTML = '';
    if (SUPPORT_EMAIL) {
      const a = document.createElement('a');
      a.className = 'wide-btn'; a.href = 'mailto:' + SUPPORT_EMAIL + '?subject=' + encodeURIComponent('Code Hunt: Escape help');
      a.textContent = '✉️ EMAIL SUPPORT';
      box.appendChild(a);
    }
    $('help-close').textContent = 'GOT IT';
    $('settings').classList.add('hidden');
    $('help').classList.remove('hidden');
  }

  // ======================= SHOP ===========================================
  let shopTab = 'coins';
  function buildShop() {
    const list = $('shop-list');
    list.innerHTML = '';
    const s = S();
    if (typeof Style !== 'undefined' && Style.on()) {
      const tabs = document.createElement('div'); tabs.className = 'rank-tabs st-tabs';
      [['coins', '🪙 COINS'], ['style', '✨ STYLE']].forEach(function (t) {
        const b = document.createElement('button'); b.textContent = t[1]; b.className = shopTab === t[0] ? 'on' : '';
        b.onclick = function () { shopTab = t[0]; buildShop(); };
        tabs.appendChild(b);
      });
      list.appendChild(tabs);
      if (shopTab === 'style') { Style.fill(list); return; }
    }
    if (Game.srv) welcomeCard(list);
    const grid = document.createElement('div'); grid.className = 'shop-grid';
    PRODUCTS.forEach(function (p) {
      const box = document.createElement('div');
      box.className = 'shop-box' + (p.noAds ? ' noads' : '');
      if (p.tag) { const tg = document.createElement('span'); tg.className = 'tag'; tg.textContent = p.tag; box.appendChild(tg); }
      const ic = document.createElement('div'); ic.className = 'shop-icon';
      if (p.coins) {
        const n = p.coins >= 10000 ? 3 : p.coins >= 3000 ? 2 : 1;
        ic.classList.add('pile', 'p' + n);
        for (let k = 0; k < n; k++) { const c = document.createElement('i'); c.className = 'coin'; ic.appendChild(c); }
      } else ic.textContent = '🚫';
      box.appendChild(ic);
      const t = document.createElement('b'); t.className = 'box-title';
      t.textContent = p.coins ? p.coins.toLocaleString() : 'NO ADS'; box.appendChild(t);
      const sub = document.createElement('small'); sub.textContent = p.coins ? (p.name || 'COINS').toUpperCase() : 'BETWEEN LEVELS'; box.appendChild(sub);
      const owned = p.noAds && s.noAds;
      const promo = document.createElement('div'); promo.className = 'promo';
      const was = Prices.was(p.usd, p);
      if (was && !owned) {
        const off = document.createElement('span'); off.className = 'off'; off.textContent = '-' + Prices.promoPercent(p) + '%'; promo.appendChild(off);
        const st = document.createElement('s'); st.textContent = was; promo.appendChild(st);
      }
      box.appendChild(promo);
      const b = document.createElement('button'); b.className = 'price-btn';
      b.textContent = owned ? 'OWNED ✓' : Game.srv ? Store.price(p.id, p.usd) : Prices.local(p.usd);
      b.disabled = owned;
      b.onclick = function () { if (!(p.noAds && S().noAds)) buy(p); };
      box.appendChild(b);
      grid.appendChild(box);
    });
    list.appendChild(grid);
    const free = document.createElement('button'); free.className = 'shop-free';
    free.innerHTML = '<span class="fi">🎬</span><span class="ft"><b>FREE COINS</b><small></small></span><span class="fgo">▶</span>';
    coinText(free.querySelector('small'), 'WATCH ADS · UP TO ' + Game.AD_LADDER.reduce(function (a, t) { return a + t.coins; }, 0) + ' 🪙 A DAY');
    free.onclick = openAds;
    list.appendChild(free);
    refreshShop();
  }
  function refreshShop() {
    const s = S();
    document.querySelectorAll('#shop-list .price-btn[data-cost]').forEach(function (b) {
      b.disabled = s.coins < +b.dataset.cost || (b.dataset.lives && s.lives >= Game.LIVES_MAX);
    });
  }
  // the Explorer Starter Bundle (§17): from level 10, once per player, until bought or switched off
  function welcomeOn() {
    const w = ((S().econ || {}).store || {}).welcome;
    return !!(w && w.active && !S().welcome && S().level >= w.fromLevel) && w;
  }
  function welcomeCard(list) {
    const w = welcomeOn();
    if (!w) return;
    const box = document.createElement('div'); box.className = 'shop-welcome';
    box.innerHTML = '<span class="tag">ONE-TIME OFFER</span><div class="sw-icon">🎁</div>' +
      '<div class="sw-text"><b>EXPLORER STARTER BUNDLE</b><small></small></div><button class="price-btn"></button>';
    coinText(box.querySelector('small'), w.coins.toLocaleString() + ' 🪙 · ' + w.hints + ' HINTS · ' + w.elims + ' ELIMINATES · ' + w.infMinutes + ' MIN UNLIMITED ❤️');
    const b = box.querySelector('button');
    b.textContent = Store.price(w.id, w.usd);
    b.onclick = function () { buy({ id: w.id, welcome: w, usd: w.usd }); };
    list.appendChild(box);
  }
  // shown once, when a player first reaches the offer's level; it stays in the shop after that
  function welcomeOffer() {
    const w = Game.srv && welcomeOn();
    if (!w || S().welcomeSeen) return;
    S().welcomeSeen = true; Game.persist();
    const body = document.createElement('div'); body.className = 'sw-pop';
    const t = document.createElement('div'); t.className = 'shop-text';
    coinText(t, w.coins.toLocaleString() + ' 🪙, ' + w.hints + ' Hints, ' + w.elims + ' Eliminates and ' + w.infMinutes + ' minutes of unlimited lives. ' +
      'The unlimited lives are added as a pass — switch it on from the lives window whenever you like. One time only; it stays in the shop until you buy it.');
    body.appendChild(t);
    Extras.sheet({ icon: '🎁', title: 'EXPLORER STARTER BUNDLE', body: body,
      main: { text: 'SEE IT IN THE SHOP', cls: 'green', action: function () { Extras.closeSheet(); goShop(); } } });
  }
  function buy(p) {
    if (Game.srv) {                                   // checked with the App Store / Google Play by the server
      Store.buy(p.id, function (ok, r, e) {
        if (!ok) {
          if (e && e.code === 'web') notice('📱', 'IN THE APP', 'Coins, No Ads and the starter bundle can be bought in the Code Hunt app from the App Store or Google Play.');
          else if (e && e.code !== 'cancelled') Game.failed(e);
          return;
        }
        Sounds.play('correct');
        if (r.already) notice('✓', 'ALREADY ADDED', 'This purchase was already added to your account.');
        else if (p.coins) notice('🪙', '+' + p.coins.toLocaleString() + ' 🪙', 'Thank you! Your coins have been added.');
        else if (p.noAds) notice('🚫', 'ADS REMOVED', r.restored ? 'Remove Ads was restored to this account.' : 'Thank you! Banner and between-level ads are gone. Optional reward ads stay available.');
        else if (p.welcome) notice('🎁', 'BUNDLE ADDED', 'Thank you! ' + p.welcome.coins.toLocaleString() + ' coins, ' + p.welcome.hints + ' hints and ' + p.welcome.elims +
          ' eliminates are yours. Your ' + p.welcome.infMinutes + '-minute unlimited lives pass is waiting in the lives window.');
        buildShop(); update();
      });
      return;
    }
    Pay.buy(p, function (ok, msg) {
      if (!ok) { notice('🛒', 'COMING SOON', msg); return; }
      const s = S();
      if (p.coins) { Game.addCoins(p.coins); notice('🪙', '+' + p.coins.toLocaleString() + ' 🪙', msg); }
      if (p.noAds) { s.noAds = true; Game.persist(); notice('🚫', 'ADS REMOVED', msg); }
      Sounds.play('correct');
      buildShop(); update();
    });
  }
  function notice(icon, title, text) {
    coinText($('nt-icon'), icon); coinText($('nt-title'), title); $('nt-text').textContent = text;
    $('notice').classList.remove('hidden');
  }

  // ======================= LEADERBOARD ====================================
  let rankTab = 'all';
  function buildRanks() {
    const s = S();
    const body = $('ranks-body');
    body.innerHTML = '';
    const me = document.createElement('div'); me.className = 'rank-me';
    const pic = document.createElement('div'); pic.className = 'pfp'; avatarHTML(pic, s.avatar);
    const who = document.createElement('div'); who.className = 'rank-who';
    const n = document.createElement('b'); n.textContent = s.name; who.appendChild(n);
    const sm = document.createElement('small'); sm.textContent = 'LEVEL ' + s.level + ' · ⭐ ' + s.stars; who.appendChild(sm);
    me.appendChild(pic); me.appendChild(who);
    body.appendChild(me);
    const stats = document.createElement('div'); stats.className = 'rank-stats';
    [['🔓', s.wins, 'escapes'], ['⭐', s.stars, 'stars'], ['🏆', s.level, 'level']].forEach(function (x) {
      const d = document.createElement('div');
      d.innerHTML = '<i></i><b></b><span></span>';
      d.children[0].textContent = x[0]; d.children[1].textContent = x[1]; d.children[2].textContent = x[2];
      stats.appendChild(d);
    });
    body.appendChild(stats);
    const tabs = document.createElement('div'); tabs.className = 'rank-tabs three';
    [['all', '🏆 ALL TIME'], ['week', '📆 WEEKLY'], ['daily', '📅 PUZZLE']].forEach(function (t) {
      const b = document.createElement('button'); b.textContent = t[1]; b.className = rankTab === t[0] ? 'on' : '';
      b.onclick = function () { rankTab = t[0]; buildRanks(); };
      tabs.appendChild(b);
    });
    body.appendChild(tabs);
    if (!Board.on()) {
      const soon = document.createElement('div'); soon.className = 'rank-soon';
      soon.innerHTML = '<div class="m-big">🌍</div><b>WORLD RANKINGS COMING SOON</b>';
      body.appendChild(soon);
      return;
    }
    const box = document.createElement('div'); box.className = 'rank-list';
    box.innerHTML = '<div class="rank-wait">LOADING…</div>';
    if (rankTab === 'daily') { body.appendChild(box); Extras.dailyList(box); return; }
    Board.push(s);
    if (rankTab === 'week') {
      // prizes for the top 3 and the time left this week
      const head = document.createElement('div'); head.className = 'wk-head';
      const pz = document.createElement('div'); pz.className = 'wk-prizes';
      WEEKLY_PRIZES.forEach(function (c, k) { const b = document.createElement('span'); coinText(b, ['🥇', '🥈', '🥉'][k] + ' ' + c.toLocaleString() + ' 🪙'); pz.appendChild(b); });
      const end = document.createElement('div'); end.className = 'wk-end';
      const tick = function () { if (!document.body.contains(end)) { clearInterval(tm); return; } end.textContent = '⏳ ENDS IN ' + longClock(Board.weekEndsIn()); };
      head.appendChild(pz); head.appendChild(end);
      body.appendChild(head);
      const tm = setInterval(tick, 1000); tick();
      body.appendChild(box);
      Board.weekly('this', function (list) {
        box.innerHTML = '';
        if (!list) { box.innerHTML = '<div class="rank-wait">OFFLINE — TRY AGAIN LATER</div>'; return; }
        if (!list.length) { box.innerHTML = '<div class="rank-wait">WIN LEVELS TO GET ON THE BOARD!</div>'; return; }
        const mine = list.findIndex(function (p) { return p.id === s.pid; });
        sm.textContent = (mine >= 0 ? 'WEEK RANK #' + (mine + 1) + ' · ' : '') + '+' + (s.ww || 0) + ' LEVELS THIS WEEK';
        list.forEach(function (p, k) { box.appendChild(rankRow(p, k, '+' + p.score + ' LV', '')); });
      });
      return;
    }
    body.appendChild(box);
    Board.load(function (top, all) {
      box.innerHTML = '';
      if (!top) { box.innerHTML = '<div class="rank-wait">OFFLINE — TRY AGAIN LATER</div>'; return; }
      const mine = (all || []).findIndex(function (p) { return p.id === s.pid; });
      if (mine >= 0) sm.textContent = 'RANK #' + (mine + 1) + ' · LEVEL ' + s.level + ' · ⭐ ' + s.stars;
      top.forEach(function (p, k) { box.appendChild(rankRow(p, k, 'LV ' + p.level, '⭐ ' + p.stars)); });
    });
  }
  function rankRow(p, k, a, b) {
    const s = S();
    const r = document.createElement('div');
    r.className = 'rank-row' + (p.id === s.pid ? ' me' : '') + (k < 3 ? ' top' + (k + 1) : '');
    const n = document.createElement('span'); n.className = 'rk'; n.textContent = k < 3 ? ['🥇', '🥈', '🥉'][k] : k + 1;
    const pic = document.createElement('div'); pic.className = 'pfp'; avatarHTML(pic, p.avatar, p.id === s.pid ? myFrame() : p.frame);
    const nm = document.createElement('b'); nm.className = 'rn'; nm.textContent = p.name;
    if (p.bot) { const t = document.createElement('i'); t.className = 'bot-tag'; t.textContent = 'BOT'; t.title = 'Computer player'; pic.appendChild(t); }   // always labelled
    const lv = document.createElement('span'); lv.className = 'rl'; lv.textContent = a;
    const st = document.createElement('span'); st.className = 'rs'; st.textContent = b;
    [n, pic, nm, lv, st].forEach(function (x) { r.appendChild(x); });
    if (p.id !== s.pid) { r.classList.add('tap'); r.onclick = function () { Extras.playerCard(p); }; }
    return r;
  }
  // 3d 4h, 5h 12m or 12:30
  function longClock(ms) {
    const m = Math.max(0, Math.floor(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor(m / 60) % 24;
    return d ? d + 'd ' + h + 'h' : h ? h + 'h ' + (m % 60) + 'm' : clock(ms);
  }

  // ======================= LITTLE HELPERS =================================
  function buzz(p) {
    if (!S().settings.vibrate || !navigator.vibrate) return;
    try { navigator.vibrate(p); } catch (e) { /* not supported */ }
  }

  // ======================= START ==========================================
  // every pop-up closes with a white x in its top-left corner (it does what the old close button did)
  const CLOSERS = { shop: 'shop-close', 'elim-modal': 'el-close', 'x-modal': 'x-close', 'extra-modal': 'ex-close', adr: 'adr-close',
                    daily: 'dl-close', 'lives-modal': 'lm-close', profile: 'pf-done', settings: 'set-close', notice: 'nt-ok', help: 'help-close' };
  function addCloseX() {
    Object.keys(CLOSERS).forEach(function (id) {
      const card = $(id).querySelector('.card');
      const x = document.createElement('button');
      x.className = 'x-btn'; x.setAttribute('aria-label', 'Close');
      x.innerHTML = '<svg viewBox="0 0 16 16"><path d="M3 3l10 10M13 3L3 13"/></svg>';
      x.onclick = function () { $(CLOSERS[id]).click(); };
      card.insertBefore(x, card.firstChild);
    });
  }

  function init() {
    addCloseX();
    document.querySelectorAll('#nav button').forEach(function (b) {
      b.onclick = function () {
        const go = b.dataset.go;
        if (go === 'home') home();
        else if (screen === 'home') show(go);
        else show(go, true);
      };
    });
    $('home-lives').onclick = livesModal;
    $('share-btn').onclick = shareGame;
    // tapping the coins opens the shop (same as the shop tile at the bottom)
    $('home-coins').onclick = function () { document.querySelector('#nav [data-go="shop"]').click(); };
    $('pfp-btn').onclick = openProfile;
    $('daily-btn').onclick = openDaily;
    $('dl-close').onclick = function () { $('daily').classList.add('hidden'); };
    $('dl-claim').onclick = claimDaily;
    $('home-ad').onclick = openAds;
    $('adr-watch').onclick = watchAdForCoins;
    $('adr-close').onclick = function () { $('adr').classList.add('hidden'); };
    $('settings-btn').onclick = openSettings;
    $('lm-refill').onclick = refill;
    $('lm-close').onclick = function () { $('lives-modal').classList.add('hidden'); };
    $('pf-name').addEventListener('change', saveName);
    $('pf-name').addEventListener('keydown', function (e) { if (e.key === 'Enter') { saveName(); $('pf-name').blur(); } });
    $('pf-copy').onclick = function () {
      const code = S().code;
      const ok = function () { Game.toast('User code copied: ' + code); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(ok, function () { Game.toast('Your user code: ' + code); });
      else Game.toast('Your user code: ' + code);
    };
    $('pf-done').onclick = function () { if (document.activeElement) document.activeElement.blur(); saveName(); $('profile').classList.add('hidden'); update(); };
    $('set-sfx').onclick = function () { Sounds.setSfx(!Sounds.sfxOn()); fillSettings(); };
    $('set-music').onclick = function () { Sounds.setMusic(!Sounds.musicOn()); fillSettings(); };
    $('set-vibe').onclick = function () { const s = S(); s.settings.vibrate = !s.settings.vibrate; Game.persist(); fillSettings(); buzz(30); };
    $('set-notify').onclick = toggleNotify;
    $('set-restore').onclick = restore;
    $('set-help').onclick = openHelp;
    $('set-close').onclick = function () { $('settings').classList.add('hidden'); };
    $('nt-ok').onclick = function () { $('notice').classList.add('hidden'); };
    Prices.refresh(function () { if (screen === 'shop') buildShop(); });
    Account.signIn(function () { if (!$('settings').classList.contains('hidden')) fillSettings(); });
    // the free-life clock keeps running while the phone is away
    document.addEventListener('visibilitychange', function () { if (!document.hidden) update(); });
    splash();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  return { home: home, show: show, livesModal: livesModal, livesChanged: livesChanged, buzz: buzz, update: update,
           playMode: playMode, avatar: avatarHTML, goShop: goShop, welcomeOffer: welcomeOffer,
           refreshShop: function () { if (screen === 'shop') buildShop(); },
           longClock: longClock,
           // a level won: count it for this week's board too
           onWin: function () { const s = S(); Board.weekRoll(s); s.ww = (s.ww || 0) + 1; Game.persist(); Board.push(s); } };
})();
