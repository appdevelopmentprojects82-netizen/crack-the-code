/* ==========================================================================
   STYLE SHOP - cosmetics bought with coins (with the game server on)
   --------------------------------------------------------------------------
   Looks only: nothing here changes tries, hints, lives, coins or matches.
   The server sells, records and remembers every item (style-buy, style-equip);
   this file only shows them. Prices and level needed come from the server.
   Premium characters are numbered after the 30 free ones, in this order.
   ========================================================================== */
'use strict';

const STYLE_ITEMS = {
  // premium characters (anim: glow / shimmer / float)
  av_eagle: { name: 'Sky Eagle', e: '🦅' }, av_wolf: { name: 'Moon Wolf', e: '🐺' }, av_shark: { name: 'Reef Shark', e: '🦈' },
  av_turtle: { name: 'Wise Turtle', e: '🐢' }, av_fairy: { name: 'Forest Fairy', e: '🧚' }, av_elf: { name: 'Elf Ranger', e: '🧝' },
  av_rex: { name: 'Rex', e: '🦖' }, av_butterfly: { name: 'Crystal Butterfly', e: '🦋', anim: 'shimmer' },
  av_whale: { name: 'Sky Whale', e: '🐳', anim: 'float' }, av_dragon: { name: 'Golden Dragon', e: '🐉', anim: 'glow', tag: 'LEGENDARY' },
  // keypad designs
  pad_sand: { name: 'Desert Sandstone' }, pad_jade: { name: 'Marsh Jade' }, pad_ocean: { name: 'Deep Ocean' }, pad_candy: { name: 'Candy Pop' },
  pad_obsidian: { name: 'Volcano Obsidian' }, pad_marble: { name: 'Sky Marble' }, pad_night: { name: 'Starfall Night' }, pad_dragon: { name: 'Dragon Scale' },
  // keypad effects (a small burst on each tap)
  fx_leaf: { name: 'Leaf Flutter' }, fx_snow: { name: 'Snow Sparkle' }, fx_sand: { name: 'Sand Swirl' },
  fx_ember: { name: 'Ember Trail' }, fx_neon: { name: 'Neon Pulse' }, fx_star: { name: 'Starlight' },
  // victory animations (instead of the confetti; same length)
  win_fireworks: { name: 'Fireworks' }, win_snow: { name: 'Snow Burst' }, win_ember: { name: 'Ember Shower' },
  win_leaf: { name: 'Leaf Swirl' }, win_star: { name: 'Star Rain' }, win_coin: { name: 'Coin Shower' },
  // profile frames
  fr_wood: { name: 'Carved Wood' }, fr_silver: { name: 'Silver Ring' }, fr_gold: { name: 'Gold Ring' }, fr_vine: { name: 'Forest Vine' },
  fr_ice: { name: 'Ice Crystal' }, fr_flame: { name: 'Living Flame', anim: true }, fr_amethyst: { name: 'Royal Amethyst' }, fr_star: { name: 'Starlight Halo', anim: true },
  // profile backgrounds: the painted worlds
  bg_forest: { name: 'Enchanted Forest', img: 'art/world/1a.jpg' }, bg_desert: { name: 'Desert Tombs', img: 'art/world/2a.jpg' },
  bg_ice: { name: 'Ice Caverns', img: 'art/world/3a.jpg' }, bg_marsh: { name: 'Misty Marsh', img: 'art/world/4a.jpg' },
  bg_sky: { name: 'Sky Temple', img: 'art/world/5a.jpg' }, bg_volcano: { name: 'Volcano Forge', img: 'art/world/6a.jpg' },
  bg_dragon: { name: "Dragon's Keep", img: 'art/world/7a.jpg' }, bg_starfall: { name: 'Starfall Citadel', img: 'art/world/8a.jpg' }
};
const STYLE_TYPES = [
  { type: 'avatar', title: 'CHARACTERS', note: 'New characters next to the free ones.' },
  { type: 'pad', title: 'KEYPAD DESIGNS', note: 'Your keypad in world colours.' },
  { type: 'fx', title: 'KEYPAD EFFECTS', note: 'A little burst every time you tap a key.' },
  { type: 'win', title: 'VICTORY ANIMATIONS', note: 'Instead of the confetti when you escape.' },
  { type: 'frame', title: 'PROFILE FRAMES', note: 'Around your character, for everyone to see.' },
  { type: 'bg', title: 'PROFILE BACKGROUNDS', note: 'Your player card. Unlock each world first.' }
];
const STYLE_AVATAR_IDS = ['av_eagle', 'av_wolf', 'av_shark', 'av_turtle', 'av_fairy', 'av_elf', 'av_rex', 'av_butterfly', 'av_whale', 'av_dragon'];

const Style = (function () {
  const $ = function (id) { return document.getElementById(id); };
  const S = function () { return Game.data(); };
  const FREE_AVATARS = 30;
  function on() { return typeof Game !== 'undefined' && Game.srv; }
  function mine() { const st = S().style || {}; return { owned: st.owned || [], equip: st.equip || {} }; }
  function owns(id) { return mine().owned.indexOf(id) >= 0; }
  function equipped(slot) { return on() ? mine().equip[slot] || '' : ''; }
  function catalogue() { const e = S().econ; return (e && e.cosmetics) || []; }
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) coinText(e, text); return e; }
  function avatarIndex(id) { return FREE_AVATARS + STYLE_AVATAR_IDS.indexOf(id); }

  // the premium characters, for the character list in app.js (numbered 30, 31, ...)
  function premiumAvatars() {
    return STYLE_AVATAR_IDS.map(function (id) { const it = STYLE_ITEMS[id]; return { e: it.e, lvl: 1, buy: id, anim: it.anim || '' }; });
  }

  // ---------------- a small picture of an item ----------------
  function preview(c, big) {
    const it = STYLE_ITEMS[c.id] || { name: c.id };
    const box = el('div', 'st-prev' + (big ? ' big' : ''));
    if (c.type === 'avatar') { const p = el('div', 'pfp'); App.avatar(p, avatarIndex(c.id), equipped('frame')); box.appendChild(p); }
    else if (c.type === 'pad') {
      const pad = el('div', 'st-pad'); pad.dataset.skin = c.id;
      pad.appendChild(el('i', 'cb', '? ? ?')); ['1', '2', '3'].forEach(function (d) { pad.appendChild(el('i', 'kb', d)); });
      box.appendChild(pad);
    } else if (c.type === 'fx') {
      const k = el('div', 'st-key fx-' + c.id.slice(3), '7');
      box.appendChild(k);
      const loop = function () { if (!document.body.contains(k) || !k.offsetParent) return; burst(k, c.id); setTimeout(loop, 1400); };   // only while on screen
      setTimeout(loop, 300);
    } else if (c.type === 'win') {
      const st = el('div', 'st-stage'); st.appendChild(el('span', 'lbl', 'ESCAPED!'));
      box.appendChild(st); victory(st, c.id, big ? 34 : 18);
      if (!big) st.classList.add('small');
    } else if (c.type === 'frame') { const p = el('div', 'pfp'); App.avatar(p, S().avatar, c.id); box.appendChild(p); }
    else if (c.type === 'bg') {
      const b = el('div', 'st-bg'); b.style.backgroundImage = 'url("' + it.img + '")';
      const p = el('div', 'pfp'); App.avatar(p, S().avatar, equipped('frame')); b.appendChild(p); box.appendChild(b);
    }
    return box;
  }

  // ---------------- the STYLE tab of the shop ----------------
  function fill(list) {
    const cat = catalogue();
    if (!cat.length) { list.appendChild(el('div', 'rank-wait', 'CONNECTING…')); return; }
    STYLE_TYPES.forEach(function (t) {
      const items = cat.filter(function (c) { return c.type === t.type && (c.on || owns(c.id)); });
      if (!items.length) return;
      list.appendChild(el('div', 'field-label st-head', t.title));
      list.appendChild(el('div', 'st-note', t.note));
      const grid = el('div', 'st-grid');
      items.forEach(function (c) { grid.appendChild(tile(c)); });
      list.appendChild(grid);
    });
  }
  function state(c) {
    if (owns(c.id)) return isOn(c) ? 'on' : 'owned';
    return S().level < c.lvl ? 'locked' : 'sale';
  }
  function isOn(c) { return c.type === 'avatar' ? S().avatar === avatarIndex(c.id) : equipped(c.type) === c.id; }
  function tile(c) {
    const it = STYLE_ITEMS[c.id] || { name: c.id };
    const t = el('button', 'st-tile');
    if (it.tag) t.appendChild(el('span', 'tag', it.tag));
    t.appendChild(preview(c));
    t.appendChild(el('b', '', it.name));
    const st = state(c);
    t.appendChild(el('span', 'st-price ' + st, st === 'on' ? 'EQUIPPED ✓' : st === 'owned' ? 'EQUIP' : st === 'locked' ? '🔒 LEVEL ' + c.lvl : c.price.toLocaleString() + ' 🪙'));
    t.onclick = function () { open(c); };
    return t;
  }
  // a big preview with BUY / EQUIP / TAKE OFF
  function open(c) {
    const it = STYLE_ITEMS[c.id] || { name: c.id };
    const st = state(c);
    const body = el('div', 'st-sheet');
    body.appendChild(preview(c, true));
    body.appendChild(el('div', 'st-sub', st === 'locked' ? 'Reach level ' + c.lvl + ' to unlock it.' : st === 'sale' ? 'Yours forever, on every device. Looks only.' : 'You own this.'));
    let main;
    if (st === 'sale') main = { text: 'BUY · ' + c.price.toLocaleString() + ' 🪙', cls: 'green', disabled: S().coins < c.price, action: function () { buy(c); } };
    else if (st === 'owned') main = { text: 'EQUIP', cls: 'green', action: function () { wear(c, true); } };
    else if (st === 'on' && c.type !== 'avatar') main = { text: 'TAKE OFF', action: function () { wear(c, false); } };
    if (st === 'sale' && S().coins < c.price) body.appendChild(el('div', 'st-sub', 'You need ' + (c.price - S().coins).toLocaleString() + ' more 🪙'));
    Extras.sheet({ icon: '', title: it.name.toUpperCase(), body: body, main: main });
  }
  function buy(c) {
    $('x-main').disabled = true;
    Server.call('style-buy', { id: c.id }).then(function (r) {
      Game.applyView(r.view, true); App.update(); Sounds.play('correct'); App.buzz([30, 40, 30]);
      Game.toast('✨ ' + STYLE_ITEMS[c.id].name + ' is yours!');
      wear(c, true);
    }, function (e) { $('x-main').disabled = false; Game.failed(e); });
  }
  function wear(c, yes) {
    const call = c.type === 'avatar'
      ? Server.call('profile-set', { name: S().name, avatar: avatarIndex(c.id) })
      : Server.call('style-equip', { slot: c.type, id: yes ? c.id : null });
    call.then(function (r) { Game.applyView(r.view, true); apply(); App.update(); Extras.closeSheet(); App.refreshShop(); },
      function (e) { Game.failed(e); });
  }

  // ---------------- wearing it ----------------
  // keypad design: the premium one wins over the free style
  function apply() {
    if (!on()) return;
    const pad = equipped('pad');
    if (pad) document.body.dataset.skin = pad;
    const bg = equipped('bg');
    const card = document.querySelector('#profile .card');
    if (card) card.style.backgroundImage = bg && STYLE_ITEMS[bg] ? 'linear-gradient(rgba(30,18,8,.5), rgba(30,18,8,.88) 55%), url("' + STYLE_ITEMS[bg].img + '")' : '';
  }
  // keypad effect: a small burst of particles where the key was tapped
  let layer = null;
  function burst(target, id) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const kind = id.slice(3);
    if (kind === 'neon') { target.classList.remove('st-neon'); void target.offsetWidth; target.classList.add('st-neon'); return; }
    if (!layer) { layer = el('div', ''); layer.id = 'st-fx'; document.body.appendChild(layer); }
    const r = target.getBoundingClientRect();
    for (let i = 0; i < 8; i++) {
      const p = el('i', 'st-p fx-' + kind);
      const a = i / 8 * 6.283 + Math.random() * 0.4;
      p.style.left = (r.left + r.width / 2) + 'px'; p.style.top = (r.top + r.height / 2) + 'px';
      p.style.setProperty('--x', Math.round(Math.cos(a) * (26 + Math.random() * 14)) + 'px');
      p.style.setProperty('--y', Math.round(Math.sin(a) * (26 + Math.random() * 14)) + 'px');
      layer.appendChild(p);
      setTimeout(function () { p.remove(); }, 700);
    }
  }
  // victory animation instead of the confetti; true = done
  function victory(box, id, count) {
    id = id || equipped('win');
    if (!id) return false;
    const kind = id.slice(4);
    box.querySelectorAll('i').forEach(function (x) { x.remove(); });
    const n = count || 60;
    for (let i = 0; i < n; i++) {
      const p = el('i', 'st-win w-' + kind);
      if (kind === 'fireworks') {
        const a = Math.random() * 6.283, d = 30 + Math.random() * 40;
        p.style.left = (15 + Math.floor(i / (n / 3)) * 33 + Math.random() * 6) + '%'; p.style.top = (20 + Math.random() * 25) + '%';
        p.style.setProperty('--x', Math.round(Math.cos(a) * d) + 'px'); p.style.setProperty('--y', Math.round(Math.sin(a) * d) + 'px');
        p.style.background = ['#25e06b', '#ffc933', '#ff5c8a', '#4cc9ff', '#ffffff'][i % 5];
        p.style.animationDelay = (Math.floor(i / (n / 3)) * 0.5 + Math.random() * 0.1) + 's';
      } else {
        p.style.left = (Math.random() * 100) + '%';
        p.style.animationDelay = (Math.random() * 0.9) + 's';
        p.style.animationDuration = (1.8 + Math.random() * 1.6) + 's';
      }
      box.appendChild(p);
    }
    return true;
  }

  function init() {
    const pad = $('keypad');
    if (pad) pad.addEventListener('pointerdown', function (e) {
      const b = e.target.closest('button'); const fx = equipped('fx');
      if (b && fx && !b.disabled) burst(b, fx);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  return { on: on, fill: fill, apply: apply, victory: victory, premiumAvatars: premiumAvatars, equipped: equipped, owns: owns,
           avatarIndex: avatarIndex, items: STYLE_ITEMS, preview: preview, open: open };
})();
