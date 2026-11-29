/* ==========================================================================
   SERVER - the connection to the game server (Firebase Cloud Functions)
   --------------------------------------------------------------------------
   When the server is on, coins, items, lives, levels and rewards live on the
   server. The app only shows what the server sends back; the secret code of
   a level never reaches the phone until the level is over.

   Switched on by:
     ?server=emulator   the Firebase Emulator Suite on this computer (testing)
     ?server=off        back to the old phone-only game
   (remembered on this device). A production project is added later with
   SERVER_PROJECT below, after approval.

   No Firebase code library is needed: sign-in and calls use plain fetch().
   Every call carries a request id; a call that fails on the way is sent
   again with the SAME id, so the server never pays or charges twice.
   ========================================================================== */
'use strict';

// ---------------- SETTINGS ----------------
const SERVER_PROJECT = null;          // later: { projectId, apiKey, region } of the real project (needs approval)
const SERVER_EMULATOR = { projectId: 'demo-codehunt', apiKey: 'fake-api-key', region: 'us-central1',
                          auth: 'http://127.0.0.1:9099', functions: 'http://127.0.0.1:5001' };
const SERVER_TIMEOUT_MS = 12000;      // a call that takes longer counts as "no internet"
const SERVER_RETRIES = 2;             // extra tries for a call lost on the way (same request id)
// ------------------------------------------

const Server = (function () {
  const MODE_KEY = 'ctcm-server';
  function readMode() {
    let m = null;
    try {
      const q = new URLSearchParams(location.search).get('server');
      if (q === 'off') localStorage.removeItem(MODE_KEY);
      else if (q === 'emulator') localStorage.setItem(MODE_KEY, q);
      m = localStorage.getItem(MODE_KEY);
    } catch (e) { /* private mode */ }
    if (m === 'emulator') return Object.assign({ emulator: true }, SERVER_EMULATOR);
    if (SERVER_PROJECT) return Object.assign({ emulator: false }, SERVER_PROJECT);
    return null;
  }
  const cfg = readMode();
  const on = !!cfg && !!window.fetch;
  const AUTH_KEY = cfg ? 'ctcm-auth-' + cfg.projectId : '';

  // ---------------- sign-in (anonymous, kept on this device) ----------------
  let auth = null;
  try { auth = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null'); } catch (e) { auth = null; }
  function keepAuth() { try { localStorage.setItem(AUTH_KEY, JSON.stringify(auth)); } catch (e) { /* ignore */ } }
  function authUrl(path, host) {
    const base = cfg.emulator ? cfg.auth + '/' + host : 'https://' + host;
    return base + path + '?key=' + encodeURIComponent(cfg.apiKey);
  }
  function post(url, body, headers, form) {
    const ctl = window.AbortController ? new AbortController() : null;
    const timer = setTimeout(function () { if (ctl) ctl.abort(); }, SERVER_TIMEOUT_MS);
    return fetch(url, {
      method: 'POST', signal: ctl ? ctl.signal : undefined,
      headers: Object.assign({ 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json' }, headers || {}),
      body: form ? body : JSON.stringify(body)
    }).then(function (r) {
      clearTimeout(timer);
      return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, body: j }; });
    }, function (e) { clearTimeout(timer); throw netError(e); });
  }
  function netError(e) { const x = new Error('offline'); x.code = 'offline'; x.offline = true; x.cause = e; return x; }
  function gameError(code, status) { const x = new Error(code || 'error'); x.code = code || 'error'; x.status = status; return x; }

  function signUp() {
    return post(authUrl('/v1/accounts:signUp', 'identitytoolkit.googleapis.com'), { returnSecureToken: true }).then(function (r) {
      if (r.status !== 200 || !r.body.idToken) throw gameError('sign-in-failed', r.status);
      auth = { uid: r.body.localId, id: r.body.idToken, refresh: r.body.refreshToken, exp: Date.now() + (+r.body.expiresIn || 3600) * 1000 };
      keepAuth();
      return auth;
    });
  }
  function refresh() {
    const body = 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(auth.refresh);
    return post(authUrl('/v1/token', 'securetoken.googleapis.com'), body, null, true).then(function (r) {
      if (r.status === 400) { auth = null; keepAuth(); return signUp(); }        // the sign-in was removed: start a new one
      if (r.status !== 200 || !r.body.id_token) throw gameError('sign-in-failed', r.status);
      auth = { uid: r.body.user_id, id: r.body.id_token, refresh: r.body.refresh_token, exp: Date.now() + (+r.body.expires_in || 3600) * 1000 };
      keepAuth();
      return auth;
    });
  }
  function token(force) {
    if (!auth || !auth.refresh) return signUp();
    if (force || !auth.id || Date.now() > auth.exp - 120000) return refresh();
    return Promise.resolve(auth);
  }

  // ---------------- calls ----------------
  function reqId() {
    const b = new Uint8Array(12);
    (window.crypto || window.msCrypto).getRandomValues(b);
    return Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
  }
  function fnUrl(name) {
    return cfg.emulator ? cfg.functions + '/' + cfg.projectId + '/' + cfg.region + '/' + name
      : 'https://' + cfg.region + '-' + cfg.projectId + '.cloudfunctions.net/' + name;
  }
  // App Check: added with the real project (Play Integrity / App Attest / reCAPTCHA)
  let appCheck = null;
  function send(name, data, tries, fresh) {
    return token(fresh).then(function (a) {
      const h = { Authorization: 'Bearer ' + a.id };
      return (appCheck ? appCheck() : Promise.resolve(null)).then(function (ac) {
        if (ac) h['X-Firebase-AppCheck'] = ac;
        return post(fnUrl(name), { data: data }, h);
      });
    }).then(function (r) {
      if (r.status === 200 && r.body && 'result' in r.body) return r.body.result;
      const err = (r.body && r.body.error) || {};
      if ((err.status === 'UNAUTHENTICATED' || r.status === 401) && !fresh) return send(name, data, tries, true);
      throw gameError(err.message || ('http-' + r.status), err.status);
    }).catch(function (e) {
      if (e.offline && tries > 0) return new Promise(function (ok) { setTimeout(ok, 700); }).then(function () { return send(name, data, tries - 1, false); });
      throw e;
    });
  }
  // one call at a time, in order (e.g. "pause" never overtakes a guess)
  let chain = Promise.resolve();
  const viewers = [];
  function call(name, data, opts) {
    opts = opts || {};
    const body = Object.assign({}, data || {}, { reqId: reqId() });
    const p = chain.then(function () { return send(name, body, SERVER_RETRIES, false); });
    chain = p.catch(function () { /* the next call still goes */ });
    return p.then(function (r) {
      online(true);
      if (r && r.view) viewers.forEach(function (f) { f(r.view); });
      return r;
    }, function (e) {
      if (e.offline && !opts.quiet) online(false);
      throw e;
    });
  }

  // ---------------- "connect to the internet" screen ----------------
  let retryFn = null;
  function online(yes) {
    const box = document.getElementById('net-screen');
    if (box) box.classList.toggle('hidden', !!yes);
  }
  function offlineScreen(retry) {
    retryFn = retry || null;
    online(false);
  }
  document.addEventListener('DOMContentLoaded', function () {
    const b = document.getElementById('net-retry');
    if (b) b.onclick = function () {
      b.disabled = true;
      const f = retryFn || function () { return call('game-sync'); };
      Promise.resolve().then(f).then(function () { b.disabled = false; online(true); }, function () { b.disabled = false; });
    };
  });

  // DEVELOPER TOOLS (test shortcuts like Game._state, free test purchases):
  // only in a browser on this computer, or against the emulator. Never in the
  // store app (Capacitor also runs as "localhost") and never on the website.
  const native = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
  const devTools = !native && (!!(cfg && cfg.emulator) || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname));

  return {
    on: on, emulator: !!(cfg && cfg.emulator), devTools: devTools,
    // adds test shortcuts to a module only when developer tools are allowed
    dev: function (obj, tools) { return devTools ? Object.assign(obj, tools) : obj; },
    call: call, onView: function (f) { viewers.push(f); },
    uid: function () { return auth && auth.uid; },
    offline: offlineScreen, online: online,
    setAppCheck: function (f) { appCheck = f; }
  };
})();
