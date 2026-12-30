/* ============================================================
   FORGIA DEGLI INCANTESIMI (Spellcrafting Point-Buy) &
   INCANTESIMI CREATI + IMMAGINI INCANTESIMI
   Modulo isolato additivo — Branch restyling-v3
   Nodi Firebase:
     - spellcraftPermissions/<userKey>
     - customSpells/<spellId>
   ============================================================ */
(function () {
  'use strict';

  /* ---------- Safe localStorage helpers ---------- */
  var LS_PERMS_CACHE = 'mercante_sc_perms_v1';
  var LS_SPELLS_CACHE = 'mercante_sc_spells_v1';
  var LS_DRAFT_KEY = 'mercante_sc_draft_v1';
  var LS_DM_PANEL_OPEN = 'mercante_sc_dm_panel_v1';

  function safeLsGet(k) {
    try { return localStorage.getItem(k); } catch (e) { return null; }
  }
  function safeLsSet(k, v) {
    try { localStorage.setItem(k, v); } catch (e) { /* noop */ }
  }
  function safeLsRemove(k) {
    try { localStorage.removeItem(k); } catch (e) { /* noop */ }
  }

  /* ---------- DOM & Security helpers ---------- */
  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (attrs[k] == null) return;
        if (k === 'class') e.className = attrs[k];
        else if (k === 'text') e.textContent = attrs[k];
        else if (k === 'html') e.innerHTML = attrs[k];
        else if (k === 'style') e.style.cssText = attrs[k];
        else if (k.indexOf('on') === 0 && typeof attrs[k] === 'function') e.addEventListener(k.slice(2), attrs[k]);
        else e.setAttribute(k, attrs[k]);
      });
    }
    (kids || []).forEach(function (c) {
      if (c == null || c === false) return;
      e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return e;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function isDmUser() {
    try { return typeof isDM === 'function' && !!isDM(); } catch (e) { return false; }
  }
  function isAdminUser() {
    try { return typeof isAdmin === 'function' && !!isAdmin(); } catch (e) { return false; }
  }
  function curUsername() {
    try {
      return (typeof state !== 'undefined' && state && state.currentUser && state.currentUser.username)
        ? String(state.currentUser.username).trim()
        : '';
    } catch (e) { return ''; }
  }
  function sanitizeFbKey(k) {
    return String(k == null ? '' : k).trim().replace(/[.#$\[\]\/]/g, '_');
  }
  function validImgSrc(u) {
    if (!u || typeof u !== 'string') return false;
    var t = u.trim();
    return /^https?:\/\//i.test(t) || /^data:image\//i.test(t);
  }
  function prefersReducedMotion() {
    try {
      return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) { return false; }
  }
  function toast(msg, kind) {
    try {
      if (typeof notify === 'function') notify(msg, kind);
    } catch (e) { /* noop */ }
  }

  /* ---------- _schedaUserKey() case-insensitive ---------- */
  function baseUserKey(username) {
    var raw = username != null ? String(username).trim() : curUsername();
    if (!raw) return '';
    try {
      if (typeof window._schedaUserKey === 'function') {
        var k = window._schedaUserKey(raw);
        if (k) return sanitizeFbKey(k);
      }
    } catch (e) { /* fallback below */ }
    var low = raw.toLowerCase();
    if (low === 'matteo' || low === 'matteo1') return 'Matteo1';
    if (low === 'enri1' || low === 'enrico') return 'Enrico';
    if (low === 'luca1' || low === 'luca') return 'Luca';
    return sanitizeFbKey(raw);
  }

  /* ---------- Module State ---------- */
  var _sc = {
    permissions: {},
    customSpells: {},
    users: {},
    authorizedDMs: {},
    schedeKeys: {},
    listening: false,
    cacheLoaded: false,
    dmPermsOpen: true,
    filterStatus: 'all',
    filterOwner: 'all',
    searchCreated: '',
    editingCustomId: null,
    forgeDraft: null,
    highlightSpellId: '',
    lastSpellsSig: '',
    lastPermsSig: '',
    dmPermTimer: null,
    viewRefreshTimer: null
  };

  function computeCustomSpellsSig(mapObj) {
    if (!mapObj || typeof mapObj !== 'object') return '';
    var ks = Object.keys(mapObj).sort();
    if (!ks.length) return '';
    var out = [];
    for (var i = 0; i < ks.length; i++) {
      var id = ks[i];
      var s = mapObj[id] || {};
      out.push(id + ':' + (s.stato || '') + ':' + (s.updatedAt || s.createdAt || 0) + ':' + (s.nome || '') + ':' + (s.img ? s.img.length : 0));
    }
    return out.join('|');
  }

  function computePermsSig(mapObj) {
    if (!mapObj || typeof mapObj !== 'object') return '';
    var ks = Object.keys(mapObj).sort();
    var out = [];
    for (var i = 0; i < ks.length; i++) {
      out.push(ks[i] + ':' + parseUsesVal(mapObj[ks[i]]));
    }
    return out.join('|');
  }

  function loadLocalCacheOnce() {
    if (_sc.cacheLoaded) return;
    _sc.cacheLoaded = true;
    var rawP = safeLsGet(LS_PERMS_CACHE);
    if (rawP) {
      try {
        var p = JSON.parse(rawP);
        if (p && typeof p === 'object') {
          _sc.permissions = p;
          _sc.lastPermsSig = computePermsSig(p);
        }
      } catch (e) {}
    }
    var rawS = safeLsGet(LS_SPELLS_CACHE);
    if (rawS) {
      try {
        var s = JSON.parse(rawS);
        if (s && typeof s === 'object') {
          _sc.customSpells = s;
          _sc.lastSpellsSig = computeCustomSpellsSig(s);
        }
      } catch (e) {}
    }
    var rawOpen = safeLsGet(LS_DM_PANEL_OPEN);
    if (rawOpen === '0') _sc.dmPermsOpen = false;
  }

  function parseUsesVal(v) {
    if (typeof v === 'number' && isFinite(v)) return Math.max(0, Math.floor(v));
    if (typeof v === 'string' && v.trim() !== '' && !isNaN(+v)) return Math.max(0, Math.floor(+v));
    if (v && typeof v === 'object' && v.uses != null && !isNaN(+v.uses)) return Math.max(0, Math.floor(+v.uses));
    return 0;
  }

  /* Risolve la chiave esistente in spellcraftPermissions in modo case-insensitive */
  function resolvePermKey(username) {
    loadLocalCacheOnce();
    var bk = baseUserKey(username);
    if (!bk) return '';
    var targetLow = bk.toLowerCase();
    var rawLow = String(username != null ? username : curUsername()).trim().toLowerCase();
    var keys = Object.keys(_sc.permissions || {});
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var kl = k.toLowerCase();
      var bkl = baseUserKey(k).toLowerCase();
      if (kl === targetLow || bkl === targetLow || (rawLow && kl === rawLow)) {
        return k;
      }
    }
    return bk;
  }

  function getUserUses(username) {
    loadLocalCacheOnce();
    var bk = baseUserKey(username);
    if (!bk) return 0;
    var targetLow = bk.toLowerCase();
    var rawLow = String(username != null ? username : curUsername()).trim().toLowerCase();
    var keys = Object.keys(_sc.permissions || {});
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var kl = k.toLowerCase();
      var bkl = baseUserKey(k).toLowerCase();
      if (kl === targetLow || bkl === targetLow || (rawLow && kl === rawLow)) {
        return parseUsesVal(_sc.permissions[k]);
      }
    }
    return 0;
  }

  function setUserUses(username, nextVal, cb) {
    if (!isDmUser()) return;
    var canonical = baseUserKey(username);
    if (!canonical) return;
    var clamped = Math.max(0, Math.min(999, Math.floor(Number(nextVal) || 0)));
    var targetLow = canonical.toLowerCase();
    var upd = {};
    Object.keys(_sc.permissions || {}).forEach(function (k) {
      if (k !== canonical && (k.toLowerCase() === targetLow || baseUserKey(k).toLowerCase() === targetLow)) {
        delete _sc.permissions[k];
        upd[k] = null;
      }
    });
    _sc.permissions[canonical] = clamped;
    upd[canonical] = clamped;
    safeLsSet(LS_PERMS_CACHE, JSON.stringify(_sc.permissions));
    syncLivePermBadges();
    if (typeof _db !== 'undefined' && _db) {
      try {
        _db.ref('spellcraftPermissions').update(upd, function (err) {
          if (cb) cb(err);
        });
      } catch (e) { if (cb) cb(e); }
    } else if (cb) {
      cb(null);
    }
  }

  function consumeOnePlayerUse(cb) {
    if (isDmUser()) { if (cb) cb(null, Infinity); return; }
    var key = resolvePermKey();
    if (!key) { if (cb) cb(new Error('Utente non identificato')); return; }
    var cur = getUserUses();
    if (cur <= 0) { if (cb) cb(new Error('Nessun utilizzo disponibile')); return; }
    var nextLocal = Math.max(0, cur - 1);
    _sc.permissions[key] = nextLocal;
    safeLsSet(LS_PERMS_CACHE, JSON.stringify(_sc.permissions));
    syncLivePermBadges();
    if (typeof _db !== 'undefined' && _db) {
      try {
        _db.ref('spellcraftPermissions/' + key).transaction(function (currentVal) {
          var v = currentVal == null ? cur : parseUsesVal(currentVal);
          return Math.max(0, v - 1);
        }, function (err, committed, snap) {
          if (err) {
            _db.ref('spellcraftPermissions/' + key).set(nextLocal, function (err2) {
              if (cb) cb(err2, nextLocal);
            });
            return;
          }
          var finalVal = snap ? parseUsesVal(snap.val()) : nextLocal;
          _sc.permissions[key] = finalVal;
          safeLsSet(LS_PERMS_CACHE, JSON.stringify(_sc.permissions));
          syncLivePermBadges();
          if (cb) cb(null, finalVal);
        }, false);
      } catch (e) {
        if (cb) cb(null, nextLocal);
      }
    } else if (cb) {
      cb(null, nextLocal);
    }
  }

  function syncLivePermBadges() {
    var badges = document.querySelectorAll('[data-sc-uses-badge]');
    var D = isDmUser();
    var uses = D ? '∞' : String(getUserUses());
    for (var i = 0; i < badges.length; i++) {
      badges[i].textContent = uses;
    }
    var btns = document.querySelectorAll('.sc-magic-circle-btn');
    for (var j = 0; j < btns.length; j++) {
      var b = btns[j];
      var dis = !D && getUserUses() <= 0;
      b.classList.toggle('is-disabled', dis);
      b.setAttribute('aria-disabled', dis ? 'true' : 'false');
      b.title = dis
        ? 'Richiedi al Master'
        : (D ? 'Apri la Forgia degli Incantesimi (Accesso Master)' : 'Apri la Forgia degli Incantesimi (' + uses + ' utilizzi disponibili)');
      var tip = b.querySelector('.sc-circle-tooltip');
      if (tip) tip.textContent = dis ? 'Richiedi al Master' : (D ? 'Forgia degli Incantesimi' : 'Forgia (' + uses + ' rimasti)');
    }
    /* Aggiorna anche gli input permessi DM se non focalizzati */
    var dmInputs = document.querySelectorAll('input[data-sc-perm-user]');
    for (var m = 0; m < dmInputs.length; m++) {
      var inp = dmInputs[m];
      if (document.activeElement === inp) continue;
      var u = inp.getAttribute('data-sc-perm-user');
      if (u) inp.value = String(getUserUses(u));
    }
  }

  function refreshDmPermPanelsInPlace() {
    clearTimeout(_sc.dmPermTimer);
    _sc.dmPermTimer = setTimeout(function () {
      var panels = document.querySelectorAll('.sc-dm-perms-panel');
      for (var i = 0; i < panels.length; i++) {
        if (typeof panels[i]._scRepaintPlayers === 'function') {
          try { panels[i]._scRepaintPlayers(); } catch (e) {}
        }
      }
    }, 90);
  }

  function syncSubnavBadges() {
    var cntEls = document.querySelectorAll('[data-sc-created-count]');
    var pendHosts = document.querySelectorAll('[data-sc-pending-host]');
    if (!cntEls.length && !pendHosts.length) return;
    var createdCount = visibleCustomSpellsForCurrentUser().length;
    var pend = pendingSpellsCount();
    for (var i = 0; i < cntEls.length; i++) cntEls[i].textContent = String(createdCount);
    for (var j = 0; j < pendHosts.length; j++) {
      pendHosts[j].innerHTML = '';
      if (pend > 0) pendHosts[j].appendChild(h('span', { class: 'sc-subnav-pending', text: pend + ' in attesa' }));
    }
  }

  function scEnsureListeners() {
    loadLocalCacheOnce();
    if (_sc.listening || typeof _db === 'undefined' || !_db) return;
    _sc.listening = true;
    try {
      _db.ref('spellcraftPermissions').on('value', function (snap) {
        var nextP = snap.val() || {};
        var nextSig = computePermsSig(nextP);
        _sc.permissions = nextP;
        safeLsSet(LS_PERMS_CACHE, JSON.stringify(_sc.permissions));
        syncLivePermBadges();
        if (nextSig !== _sc.lastPermsSig) {
          _sc.lastPermsSig = nextSig;
          refreshDmPermPanelsInPlace();
        }
      });
      _db.ref('customSpells').on('value', function (snap) {
        var nextS = snap.val() || {};
        var nextSig = computeCustomSpellsSig(nextS);
        _sc.customSpells = nextS;
        safeLsSet(LS_SPELLS_CACHE, JSON.stringify(_sc.customSpells));
        syncSubnavBadges();
        if (nextSig === _sc.lastSpellsSig) return;
        _sc.lastSpellsSig = nextSig;
        refreshDmPermPanelsInPlace();
        refreshRelevantViews();
      });
      _db.ref('users').on('value', function (snap) {
        _sc.users = snap.val() || {};
        refreshDmPermPanelsInPlace();
      });
      _db.ref('state/authorizedDMs').on('value', function (snap) {
        _sc.authorizedDMs = snap.val() || {};
        refreshDmPermPanelsInPlace();
      });
      _db.ref('schedePG').on('value', function (snap) {
        var val = snap.val() || {};
        var ks = {};
        Object.keys(val).forEach(function (k) { ks[k] = true; });
        _sc.schedeKeys = ks;
        refreshDmPermPanelsInPlace();
      });
    } catch (e) {
      _sc.listening = false;
    }
  }

  function refreshRelevantViews() {
    clearTimeout(_sc.viewRefreshTimer);
    _sc.viewRefreshTimer = setTimeout(function () {
      try {
        if (typeof state === 'undefined' || !state) return;
        if (state.scForgeOpen) return;
        if (document.querySelector('.sc-modal-backdrop') || document.getElementById('inc-detail-overlay') || document.getElementById('inc-form-backdrop')) return;
        if (state.section !== 'incantesimi') return;
        /* Se siamo nella griglia Catalogo o Incantesimi Creati, aggiorna in-place senza distruggere bottoni o input */
        var createdHost = document.getElementById('sc-created-results-host');
        if (state.scSubTab === 'creati' && createdHost && typeof createdHost._scRepaint === 'function') {
          createdHost._scRepaint();
          return;
        }
        if (state.scSubTab !== 'creati' && typeof window.updateIncantesimiGrid === 'function' && document.getElementById('incantesimi-grid-host')) {
          window.updateIncantesimiGrid();
          return;
        }
        var ae = document.activeElement;
        if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT')) return;
        if (typeof renderMain === 'function') renderMain();
      } catch (e) { /* noop */ }
    }, 150);
  }

  /* ============================================================
     SCUOLE DI MAGIA — TEMI, SIGILLI SVG E UPLOAD IMMAGINI
     ============================================================ */
  var SCUOLE_LIST = ['Invocazione', 'Necromanzia', 'Abiurazione', 'Trasmutazione', 'Divinazione', 'Evocazione', 'Illusione', 'Ammaliamento'];

  var SCHOOL_THEMES = {
    invocazione: {
      name: 'Invocazione',
      primary: '#ff5733',
      secondary: '#ffb347',
      bg1: '#3a120d',
      bg2: '#140809',
      glow: 'rgba(255, 87, 51, 0.45)',
      spin: '15s',
      glyph: '🜂'
    },
    necromanzia: {
      name: 'Necromanzia',
      primary: '#a34dff',
      secondary: '#7CFF3A',
      bg1: '#210f33',
      bg2: '#0b170d',
      glow: 'rgba(124, 255, 58, 0.36)',
      spin: '27s',
      glyph: '☠'
    },
    abiurazione: {
      name: 'Abiurazione',
      primary: '#5cd6ff',
      secondary: '#c4f3ff',
      bg1: '#0d2636',
      bg2: '#08111a',
      glow: 'rgba(92, 214, 255, 0.42)',
      spin: '24s',
      glyph: '❖'
    },
    trasmutazione: {
      name: 'Trasmutazione',
      primary: '#2ecc71',
      secondary: '#a3ffcb',
      bg1: '#0d2b1c',
      bg2: '#07140e',
      glow: 'rgba(46, 204, 113, 0.40)',
      spin: '20s',
      glyph: '🜁'
    },
    divinazione: {
      name: 'Divinazione',
      primary: '#7888ff',
      secondary: '#e2e8f0',
      bg1: '#141938',
      bg2: '#0a0d1c',
      glow: 'rgba(120, 136, 255, 0.42)',
      spin: '32s',
      glyph: '👁'
    },
    evocazione: {
      name: 'Evocazione',
      primary: '#ffd147',
      secondary: '#fff2b2',
      bg1: '#33250b',
      bg2: '#161108',
      glow: 'rgba(255, 209, 71, 0.48)',
      spin: '18s',
      glyph: '☀'
    },
    illusione: {
      name: 'Illusione',
      primary: '#e040fb',
      secondary: '#ff80ab',
      bg1: '#2e0f36',
      bg2: '#15081b',
      glow: 'rgba(224, 64, 251, 0.42)',
      spin: '21s',
      glyph: '✦'
    },
    ammaliamento: {
      name: 'Ammaliamento',
      primary: '#ff6b9d',
      secondary: '#ffc4da',
      bg1: '#361121',
      bg2: '#190810',
      glow: 'rgba(255, 107, 157, 0.42)',
      spin: '25s',
      glyph: '❦'
    },
    arcana: {
      name: 'Magia Arcana',
      primary: '#D4AF37',
      secondary: '#F0CF65',
      bg1: '#261f10',
      bg2: '#111115',
      glow: 'rgba(212, 175, 55, 0.36)',
      spin: '24s',
      glyph: '⚜'
    }
  };

  function getSchoolTheme(scuola) {
    var k = String(scuola || '').trim().toLowerCase();
    if (SCHOOL_THEMES[k]) return SCHOOL_THEMES[k];
    for (var key in SCHOOL_THEMES) {
      if (k && k.indexOf(key) !== -1) return SCHOOL_THEMES[key];
    }
    return SCHOOL_THEMES.arcana;
  }

  function schoolInnerGeometrySvg(schoolKey) {
    if (schoolKey === 'invocazione') {
      return '<polygon points="60,20 71,46 99,48 77,66 84,94 60,78 36,94 43,66 21,48 49,46" fill="none" stroke="currentColor" stroke-width="1.6"/>' +
             '<polygon points="60,30 74,60 60,88 46,60" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.3"/>';
    }
    if (schoolKey === 'necromanzia') {
      return '<polygon points="60,22 86,60 60,98 34,60" fill="none" stroke="currentColor" stroke-width="1.6"/>' +
             '<circle cx="60" cy="54" r="14" fill="currentColor" fill-opacity="0.13" stroke="currentColor" stroke-width="1.4"/>' +
             '<path d="M46,76 Q60,66 74,76" fill="none" stroke="currentColor" stroke-width="1.5"/>';
    }
    if (schoolKey === 'abiurazione') {
      return '<polygon points="60,20 92,38 92,76 60,98 28,76 28,38" fill="currentColor" fill-opacity="0.10" stroke="currentColor" stroke-width="1.7"/>' +
             '<polygon points="60,31 81,44 81,70 60,86 39,70 39,44" fill="none" stroke="currentColor" stroke-width="1.2"/>';
    }
    if (schoolKey === 'trasmutazione') {
      return '<polygon points="60,21 94,81 26,81" fill="none" stroke="currentColor" stroke-width="1.6"/>' +
             '<polygon points="60,95 90,41 30,41" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="4 3"/>' +
             '<circle cx="60" cy="60" r="14" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.4"/>';
    }
    if (schoolKey === 'divinazione') {
      return '<path d="M22,60 Q60,28 98,60 Q60,92 22,60 Z" fill="currentColor" fill-opacity="0.11" stroke="currentColor" stroke-width="1.6"/>' +
             '<circle cx="60" cy="60" r="13" fill="none" stroke="currentColor" stroke-width="1.5"/>' +
             '<circle cx="60" cy="60" r="5" fill="currentColor"/>';
    }
    if (schoolKey === 'evocazione') {
      return '<rect x="33" y="33" width="54" height="54" fill="none" stroke="currentColor" stroke-width="1.4"/>' +
             '<rect x="33" y="33" width="54" height="54" transform="rotate(45 60 60)" fill="currentColor" fill-opacity="0.10" stroke="currentColor" stroke-width="1.4"/>' +
             '<circle cx="60" cy="60" r="12" fill="none" stroke="currentColor" stroke-width="1.5"/>';
    }
    if (schoolKey === 'illusione') {
      return '<ellipse cx="60" cy="60" rx="35" ry="18" fill="none" stroke="currentColor" stroke-width="1.4"/>' +
             '<ellipse cx="60" cy="60" rx="35" ry="18" transform="rotate(60 60 60)" fill="none" stroke="currentColor" stroke-width="1.4"/>' +
             '<ellipse cx="60" cy="60" rx="35" ry="18" transform="rotate(120 60 60)" fill="none" stroke="currentColor" stroke-width="1.4"/>';
    }
    if (schoolKey === 'ammaliamento') {
      return '<polygon points="60,22 92,77 28,77" fill="none" stroke="currentColor" stroke-width="1.3"/>' +
             '<polygon points="60,98 92,43 28,43" fill="none" stroke="currentColor" stroke-width="1.3"/>' +
             '<circle cx="60" cy="60" r="15" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.4"/>';
    }
    return '<rect x="34" y="34" width="52" height="52" fill="none" stroke="currentColor" stroke-width="1.3"/>' +
           '<rect x="34" y="34" width="52" height="52" transform="rotate(45 60 60)" fill="none" stroke="currentColor" stroke-width="1.3"/>' +
           '<circle cx="60" cy="60" r="13" fill="currentColor" fill-opacity="0.12" stroke="currentColor" stroke-width="1.4"/>';
  }

  var _staticCardSigilCache = {};

  function buildSchoolSigilMarkup(scuola, large) {
    var k = String(scuola || '').trim().toLowerCase();
    var key = SCHOOL_THEMES[k] ? k : 'arcana';
    for (var sk in SCHOOL_THEMES) {
      if (k && k.indexOf(sk) !== -1) { key = sk; break; }
    }
    /* Nelle card della griglia (400+ incantesimi) usa un SVG statico super leggero e cachato */
    if (!large) {
      if (!_staticCardSigilCache[key]) {
        _staticCardSigilCache[key] =
          '<svg class="sc-school-sigil-svg is-static" viewBox="0 0 120 120" width="84" height="84" aria-hidden="true">' +
            '<circle cx="60" cy="60" r="50" fill="none" stroke="currentColor" stroke-width="1.1" stroke-opacity="0.45"/>' +
            schoolInnerGeometrySvg(key) +
            '<circle cx="60" cy="60" r="3.5" fill="currentColor" fill-opacity="0.8"/>' +
          '</svg>';
      }
      return _staticCardSigilCache[key];
    }
    return '<svg class="sc-school-sigil-svg is-large" viewBox="0 0 120 120" width="290" height="290" aria-hidden="true">' +
      '<g class="sc-sigil-ring-outer">' +
        '<circle cx="60" cy="60" r="54" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="6 4"/>' +
        '<circle cx="60" cy="60" r="48" fill="none" stroke="currentColor" stroke-width="0.9" stroke-opacity="0.65"/>' +
      '</g>' +
      '<g class="sc-sigil-ring-mid">' +
        schoolInnerGeometrySvg(key) +
      '</g>' +
      '<g class="sc-sigil-ring-inner">' +
        '<circle cx="60" cy="60" r="22" fill="none" stroke="currentColor" stroke-width="0.9" stroke-dasharray="2 3"/>' +
        '<circle cx="60" cy="60" r="4" fill="currentColor" fill-opacity="0.85"/>' +
      '</g>' +
    '</svg>';
  }

  /* Ridimensionamento immagine locale -> base64 WebP/JPEG leggero */
  function scResizeSpellImage(file, cb) {
    if (!file) { cb(''); return; }
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var maxW = 560, maxH = 340;
        var w = img.naturalWidth || img.width || maxW;
        var h0 = img.naturalHeight || img.height || maxH;
        var scale = Math.min(1, maxW / w, maxH / h0);
        var cw = Math.max(1, Math.round(w * scale));
        var ch = Math.max(1, Math.round(h0 * scale));
        var cv = document.createElement('canvas');
        cv.width = cw;
        cv.height = ch;
        var ctx = cv.getContext('2d');
        if (!ctx) { cb(''); return; }
        ctx.fillStyle = '#121215';
        ctx.fillRect(0, 0, cw, ch);
        ctx.drawImage(img, 0, 0, cw, ch);
        var out = '';
        try { out = cv.toDataURL('image/webp', 0.82); } catch (e) { out = ''; }
        if (!out || out.indexOf('data:image/webp') !== 0) {
          try { out = cv.toDataURL('image/jpeg', 0.82); } catch (e2) { out = cv.toDataURL('image/png'); }
        }
        cb(out);
      };
      img.onerror = function () { cb(''); };
      img.src = fr.result;
    };
    fr.onerror = function () { cb(''); };
    fr.readAsDataURL(file);
  }

  /* Banner immagine incantesimo con fallback automatico sigillo scuola */
  function scBuildSpellBanner(spell, mode) {
    var s = spell || {};
    var theme = getSchoolTheme(s.scuola);
    var isDetail = mode === 'detail';
    var wrap = h('div', {
      class: 'sc-spell-banner' + (isDetail ? ' is-detail' : ' is-card'),
      style: '--sc-primary:' + theme.primary + ';--sc-secondary:' + theme.secondary + ';--sc-bg1:' + theme.bg1 + ';--sc-bg2:' + theme.bg2 + ';--sc-glow:' + theme.glow + ';'
    });

    function mountFallback() {
      wrap.innerHTML = '';
      wrap.classList.remove('has-img');
      wrap.classList.add('is-fallback');
      var fb = h('div', { class: 'sc-spell-banner-fallback', html: buildSchoolSigilMarkup(s.scuola, false) });
      var tag = h('span', { class: 'sc-spell-banner-school', text: s.scuola || 'Arcano' });
      wrap.appendChild(fb);
      wrap.appendChild(tag);
    }

    var imgSrc = s.img ? String(s.img).trim() : '';
    if (imgSrc && validImgSrc(imgSrc)) {
      wrap.classList.add('has-img');
      var im = h('img', { class: 'sc-spell-banner-img', src: imgSrc, alt: s.nome || 'Incantesimo', loading: 'lazy' });
      im.addEventListener('error', mountFallback);
      wrap.appendChild(im);
      wrap.appendChild(h('div', { class: 'sc-spell-banner-shade' }));
      if (s.scuola) wrap.appendChild(h('span', { class: 'sc-spell-banner-school', text: s.scuola }));
    } else {
      mountFallback();
    }
    return wrap;
  }

  /* Widget riusabile per impostare URL o upload immagine incantesimo */
  function scBuildImagePicker(initialImg, getSchoolFn, onChangeFn) {
    var curImg = (initialImg && validImgSrc(initialImg)) ? String(initialImg).trim() : '';
    var root = h('div', { class: 'sc-img-picker' });
    var lbl = h('label', { class: 'field-label', text: 'Immagine Incantesimo (URL o Upload locale)' });
    root.appendChild(lbl);

    var row = h('div', { class: 'sc-img-picker-row' });
    var prevBox = h('div', { class: 'sc-img-picker-preview' });

    function refreshPreview() {
      prevBox.innerHTML = '';
      var scName = typeof getSchoolFn === 'function' ? getSchoolFn() : '';
      prevBox.appendChild(scBuildSpellBanner({ img: curImg, scuola: scName, nome: 'Anteprima' }, 'card'));
    }

    var controls = h('div', { class: 'sc-img-picker-controls' });
    var urlIn = h('input', {
      type: 'text',
      class: 'field',
      placeholder: 'https://... URL diretto immagine',
      value: /^https?:\/\//i.test(curImg) ? curImg : ''
    });

    var btnRow = h('div', { class: 'sc-img-picker-btns' });
    var fileLabel = h('label', { class: 'btn-dark sc-file-upload-btn' }, [
      h('span', { text: '📁 Carica file' })
    ]);
    var fileIn = h('input', { type: 'file', accept: 'image/*', style: 'display:none;' });
    fileLabel.appendChild(fileIn);

    var clearBtn = h('button', {
      type: 'button',
      class: 'btn-dark',
      style: 'padding:0.35rem 0.7rem;font-size:12px;',
      text: '✕ Rimuovi'
    });
    var statusHint = h('div', {
      class: 'sc-img-picker-hint',
      text: /^data:image\//i.test(curImg)
        ? 'Immagine locale caricata (ridimensionata WebP/JPEG). Senza immagine viene mostrato il sigillo della scuola.'
        : 'Incolla un URL https:// o carica un file (ridimensionato automaticamente). Fallback: sigillo della scuola.'
    });

    urlIn.addEventListener('input', function () {
      var v = urlIn.value.trim();
      if (!v) {
        curImg = '';
        statusHint.style.color = '';
        statusHint.textContent = 'Nessuna immagine impostata: attivo il sigillo della scuola di magia.';
      } else if (validImgSrc(v)) {
        curImg = v;
        statusHint.style.color = '';
        statusHint.textContent = 'URL immagine attivo.';
      } else {
        statusHint.style.color = '#ff9d92';
        statusHint.textContent = 'Inserisci un URL valido che inizi con https://';
        return;
      }
      refreshPreview();
      if (onChangeFn) onChangeFn(curImg);
    });

    fileIn.addEventListener('change', function () {
      var f = fileIn.files && fileIn.files[0];
      if (!f) return;
      statusHint.style.color = 'var(--gold)';
      statusHint.textContent = 'Elaborazione e compressione immagine…';
      scResizeSpellImage(f, function (dataUrl) {
        if (!dataUrl) {
          statusHint.style.color = '#ff9d92';
          statusHint.textContent = 'Impossibile leggere il file selezionato.';
          return;
        }
        curImg = dataUrl;
        urlIn.value = '';
        statusHint.style.color = '#81c784';
        statusHint.textContent = '✓ Immagine caricata e ottimizzata (' + Math.round(dataUrl.length / 1024) + ' KB).';
        refreshPreview();
        if (onChangeFn) onChangeFn(curImg);
      });
    });

    clearBtn.addEventListener('click', function () {
      curImg = '';
      urlIn.value = '';
      fileIn.value = '';
      statusHint.style.color = '';
      statusHint.textContent = 'Immagine rimossa: verrà mostrato il sigillo della scuola di magia.';
      refreshPreview();
      if (onChangeFn) onChangeFn('');
    });

    btnRow.appendChild(fileLabel);
    btnRow.appendChild(clearBtn);
    controls.appendChild(urlIn);
    controls.appendChild(btnRow);
    controls.appendChild(statusHint);

    row.appendChild(prevBox);
    row.appendChild(controls);
    root.appendChild(row);
    refreshPreview();

    return {
      el: root,
      refreshFallback: refreshPreview,
      setValue: function (v) {
        curImg = (v && validImgSrc(v)) ? v : '';
        urlIn.value = /^https?:\/\//i.test(curImg) ? curImg : '';
        refreshPreview();
      }
    };
  }

  /* ============================================================
     CERCHIO MAGICO SVG + PORTALE ARCANO D'INGRESSO (~1.4s)
     ============================================================ */
  function buildMagicCircleSvgMarkup(extraClass) {
    return '<svg class="sc-circle-svg ' + (extraClass || '') + '" viewBox="0 0 140 140" aria-hidden="true">' +
      /* Anello 1 esterno: rune e tacche cardinali (senso orario) */
      '<g class="sc-ring-1">' +
        '<circle cx="70" cy="70" r="64" fill="none" stroke="currentColor" stroke-width="1.35"/>' +
        '<circle cx="70" cy="70" r="57" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="5 3.5"/>' +
        '<text x="70" y="12" text-anchor="middle" font-size="7" fill="currentColor">ᚠ</text>' +
        '<text x="111" y="29" text-anchor="middle" font-size="7" fill="currentColor">ᚢ</text>' +
        '<text x="129" y="72" text-anchor="middle" font-size="7" fill="currentColor">ᚦ</text>' +
        '<text x="111" y="114" text-anchor="middle" font-size="7" fill="currentColor">ᚨ</text>' +
        '<text x="70" y="132" text-anchor="middle" font-size="7" fill="currentColor">ᚱ</text>' +
        '<text x="29" y="114" text-anchor="middle" font-size="7" fill="currentColor">ᚲ</text>' +
        '<text x="11" y="72" text-anchor="middle" font-size="7" fill="currentColor">ᚷ</text>' +
        '<text x="29" y="29" text-anchor="middle" font-size="7" fill="currentColor">ᚹ</text>' +
      '</g>' +
      /* Anello 2 medio: stella a 8 punte inscritta (senso antiorario) */
      '<g class="sc-ring-2">' +
        '<circle cx="70" cy="70" r="46" fill="none" stroke="currentColor" stroke-width="1.2"/>' +
        '<rect x="37.5" y="37.5" width="65" height="65" fill="none" stroke="currentColor" stroke-width="1.15"/>' +
        '<rect x="37.5" y="37.5" width="65" height="65" transform="rotate(45 70 70)" fill="none" stroke="currentColor" stroke-width="1.15"/>' +
      '</g>' +
      /* Anello 3 interno: glifi arcani e nucleo divino (senso orario rapido) */
      '<g class="sc-ring-3">' +
        '<circle cx="70" cy="70" r="27" fill="none" stroke="currentColor" stroke-width="1.1" stroke-dasharray="3 2.5"/>' +
        '<polygon points="70,46 77,63 94,70 77,77 70,94 63,77 46,70 63,63" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.1"/>' +
        '<circle cx="70" cy="70" r="6" fill="currentColor" fill-opacity="0.9"/>' +
      '</g>' +
    '</svg>';
  }

  function scBuildMagicCircleBtn() {
    scEnsureListeners();
    var D = isDmUser();
    var uses = D ? '∞' : String(getUserUses());
    var disabled = !D && getUserUses() <= 0;

    var slot = h('div', { class: 'sc-circle-slot' });
    var btn = h('button', {
      type: 'button',
      class: 'sc-magic-circle-btn' + (disabled ? ' is-disabled' : ''),
      'aria-disabled': disabled ? 'true' : 'false',
      title: disabled
        ? 'Richiedi al Master'
        : (D ? 'Apri la Forgia degli Incantesimi (Accesso Master)' : 'Apri la Forgia degli Incantesimi (' + uses + ' utilizzi rimasti)')
    });

    var glow = h('span', { class: 'sc-circle-halo' });
    var svgHold = h('span', { class: 'sc-circle-art', html: buildMagicCircleSvgMarkup('') });
    var labelCol = h('span', { class: 'sc-circle-meta' }, [
      h('span', { class: 'sc-circle-eyebrow', text: 'Privilegio Divino' }),
      h('span', { class: 'sc-circle-title', text: 'Forgia Arcana' })
    ]);
    var badge = h('span', {
      class: 'sc-circle-badge',
      'data-sc-uses-badge': '1',
      text: uses
    });
    var tooltip = h('span', {
      class: 'sc-circle-tooltip',
      text: disabled ? 'Richiedi al Master' : (D ? 'Forgia degli Incantesimi' : 'Forgia (' + uses + ' rimasti)')
    });

    btn.appendChild(glow);
    btn.appendChild(svgHold);
    btn.appendChild(labelCol);
    btn.appendChild(badge);
    btn.appendChild(tooltip);

    btn.addEventListener('click', function () {
      var curD = isDmUser();
      var curUses = getUserUses();
      if (!curD && curUses <= 0) {
        toast('Nessun utilizzo disponibile per la Forgia — Richiedi al Master.', 'err');
        return;
      }
      openForgeWithPortal(null);
    });

    slot.appendChild(btn);
    return slot;
  }

  function openForgeWithPortal(editSpellObj) {
    _sc.editingCustomId = (editSpellObj && editSpellObj.id) ? editSpellObj.id : null;
    if (editSpellObj && editSpellObj.config) {
      _sc.forgeDraft = cloneConfig(editSpellObj.config);
      _sc.forgeDraft.nome = editSpellObj.nome || _sc.forgeDraft.nome || '';
      _sc.forgeDraft.scuola = editSpellObj.scuola || _sc.forgeDraft.scuola || 'Invocazione';
      _sc.forgeDraft.img = editSpellObj.img || _sc.forgeDraft.img || '';
      _sc.forgeDraft.descrizione = editSpellObj.descrizione || _sc.forgeDraft.descrizione || '';
      _sc.forgeDraft.altiLivelli = editSpellObj.altiLivelli || _sc.forgeDraft.altiLivelli || '';
      _sc.forgeDraft.classi = Array.isArray(editSpellObj.classi) ? editSpellObj.classi.slice() : (_sc.forgeDraft.classi || []);
    } else if (editSpellObj) {
      _sc.forgeDraft = defaultForgeConfig();
      _sc.forgeDraft.nome = editSpellObj.nome || '';
      _sc.forgeDraft.livello = Number(editSpellObj.livello) || 0;
      _sc.forgeDraft.scuola = editSpellObj.scuola || 'Invocazione';
      _sc.forgeDraft.img = editSpellObj.img || '';
      _sc.forgeDraft.descrizione = editSpellObj.descrizione || '';
      _sc.forgeDraft.altiLivelli = editSpellObj.altiLivelli || '';
      _sc.forgeDraft.classi = Array.isArray(editSpellObj.classi) ? editSpellObj.classi.slice() : [];
    } else if (!_sc.forgeDraft) {
      var saved = safeLsGet(LS_DRAFT_KEY);
      if (saved) {
        try { _sc.forgeDraft = normalizeForgeConfig(JSON.parse(saved)); } catch (e) { _sc.forgeDraft = defaultForgeConfig(); }
      } else {
        _sc.forgeDraft = defaultForgeConfig();
      }
    }

    function activateForgeView() {
      state.section = 'incantesimi';
      state.scForgeOpen = true;
      if (typeof renderMain === 'function') renderMain();
      try { window.scrollTo(0, 0); } catch (e) {}
    }

    if (prefersReducedMotion()) {
      activateForgeView();
      return;
    }

    var oldP = document.getElementById('sc-arcane-portal');
    if (oldP) oldP.remove();

    var portal = h('div', { id: 'sc-arcane-portal', class: 'sc-portal-overlay' }, [
      h('div', { class: 'sc-portal-flash' }),
      h('div', { class: 'sc-portal-core', html: buildMagicCircleSvgMarkup('is-portal') }),
      h('div', { class: 'sc-portal-caption', text: 'Apertura della Forgia degli Incantesimi…' })
    ]);
    document.body.appendChild(portal);

    setTimeout(function () {
      portal.classList.add('is-aligning');
    }, 860);

    setTimeout(function () {
      activateForgeView();
      portal.classList.add('is-dissolving');
    }, 1120);

    setTimeout(function () {
      if (portal.parentNode) portal.remove();
    }, 1420);
  }

  /* ============================================================
     TABELLE E MOTORE POINT-BUY AUTOMATICO
     ============================================================ */
  var COSTO_MATERIALI_OPTS = [
    { key: 'none', label: 'Trascurabile / Nessun costo specifico', cost: 0, costConsumed: 0 },
    { key: '1_99', label: '1 – 99 mo', cost: -0.5, costConsumed: -1 },
    { key: '100_999', label: '100 – 999 mo', cost: -1, costConsumed: -2 },
    { key: '1000_9999', label: '1.000 – 9.999 mo', cost: -1.5, costConsumed: -3 },
    { key: '10000_plus', label: '10.000+ mo', cost: -2, costConsumed: -4 }
  ];

  var TEMPO_LANCIO_OPTS = [
    { key: 'bonus', label: '1 Azione Bonus', cost: 2 },
    { key: 'reazione', label: '1 Reazione', cost: 1 },
    { key: 'azione', label: '1 Azione', cost: 0 },
    { key: '1min', label: '1 Minuto', cost: -1 },
    { key: '10min', label: '10 Minuti', cost: -2 },
    { key: '1ora', label: '1 Ora', cost: -3 },
    { key: '8_12ore', label: '8 – 12 Ore', cost: -4 },
    { key: '24ore', label: '24 Ore', cost: -5 }
  ];

  var DURATA_OPTS = [
    { key: 'istantanea', label: 'Istantanea', cost: 0 },
    { key: '1round', label: '1 Round', cost: 0.5 },
    { key: '1min', label: '1 Minuto', cost: 1.5 },
    { key: '10min', label: '10 Minuti', cost: 2.5 },
    { key: '1ora', label: '1 Ora', cost: 3.5 },
    { key: '8ore', label: '8 Ore', cost: 4 },
    { key: '24ore', label: '24 Ore', cost: 5 },
    { key: 'dissoluzione', label: 'Fino a dissoluzione', cost: 6 }
  ];

  var BERSAGLI_BASE_OPTS = [
    { key: 'creatura', label: 'Qualsiasi creatura', cost: 0 },
    { key: 'se', label: 'Sé (Incantatore)', cost: 0 },
    { key: 'posizione', label: 'Posizione / Punto nello spazio', cost: 0 },
    { key: 'oggetti', label: 'Creature e/o Oggetti (danneggia o bersaglia oggetti)', cost: 1 }
  ];

  var ESCLUSIONI_OPTS = [
    { key: 'none', label: 'Nessuna esclusione di tipo', cost: 0 },
    { key: 'ex_1_minore', label: 'Escludi 1 tipo minore (es. Celestiali, Folletti, Piante, Melme)', cost: -0.5 },
    { key: 'ex_1_maggiore', label: 'Escludi 1 tipo maggiore (es. Umanoidi, Bestie, Non Morti, Immondi, Costrutti)', cost: -1 },
    { key: 'only_1_maggiore', label: 'Escludi tutti tranne 1 tipo maggiore (solo quel tipo)', cost: -3 },
    { key: 'only_1_minore', label: 'Escludi tutti tranne 1 tipo minore (solo quel tipo)', cost: -4 }
  ];

  var SELETTIVI_OPTS = [
    { key: 'none', label: 'Standard (colpisce tutti i bersagli validi nell\'area)', cost: 0 },
    { key: 'mod', label: 'Bersagli Selettivi (escludi fino a Mod. Incantatore creature)', cost: 0.5 },
    { key: 'full', label: 'Bersagli Selettivi Totali (scegli liberamente chi colpire)', cost: 1 }
  ];

  var GITTATA_OPTS = [
    { key: 'se', label: 'Sé', cost: -2 },
    { key: 'contatto', label: 'Contatto / 5 ft (1,5 m)', cost: -1 },
    { key: '15ft', label: '15 ft (4,5 m)', cost: -0.5 },
    { key: '30ft', label: '30 ft (9 m)', cost: 0 },
    { key: '60ft', label: '60 ft (18 m)', cost: 1 },
    { key: '90ft', label: '90 ft (27 m)', cost: 1.5 },
    { key: '120ft', label: '120 ft (36 m)', cost: 2 },
    { key: '150ft', label: '150 ft (45 m)', cost: 2.5 },
    { key: '300ft', label: '300 ft (90 m)', cost: 3 },
    { key: '1_8mi', label: '1/8 miglio', cost: 4 },
    { key: '1_4mi', label: '1/4 miglio', cost: 5 },
    { key: '1_2mi', label: '1/2 miglio', cost: 6 },
    { key: '1mi', label: '1 miglio', cost: 7 }
  ];

  var AREA_FORME_OPTS = [
    { key: 'none', label: 'Nessuna (Bersaglio Singolo)' },
    { key: 'cubo', label: 'Cubo (lato)' },
    { key: 'cono', label: 'Cono (lunghezza)' },
    { key: 'cilindro', label: 'Cilindro (raggio + altezza)' },
    { key: 'sfera', label: 'Sfera (raggio)' }
  ];

  var AREA_DIM_LIST = [5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100];

  var EVU_THRESHOLDS = [
    { lv: 0, code: 'C', max: 4 },
    { lv: 1, code: '1', max: 10 },
    { lv: 2, code: '2', max: 30 },
    { lv: 3, code: '3', max: 80 },
    { lv: 4, code: '4', max: 200 },
    { lv: 5, code: '5', max: 500 },
    { lv: 6, code: '6', max: 1250 },
    { lv: 7, code: '7', max: 3000 },
    { lv: 8, code: '8', max: 7500 },
    { lv: 9, code: '9', max: 20000 }
  ];

  /* Tabella DMG Danni/Guarigione: media massima Bersaglio Singolo vs Area e costo punti */
  var DMG_TIERS = [
    { lv: 0, code: 'C', singleMax: 5.5, areaMax: 3.5, cost: 1 },
    { lv: 1, code: '1', singleMax: 11, areaMax: 7, cost: 2 },
    { lv: 2, code: '2', singleMax: 16.5, areaMax: 14, cost: 4 },
    { lv: 3, code: '3', singleMax: 27.5, areaMax: 21, cost: 6 },
    { lv: 4, code: '4', singleMax: 33, areaMax: 24.5, cost: 8 },
    { lv: 5, code: '5', singleMax: 44, areaMax: 28, cost: 10 },
    { lv: 6, code: '6', singleMax: 55, areaMax: 38.5, cost: 12 },
    { lv: 7, code: '7', singleMax: 60.5, areaMax: 42, cost: 14 },
    { lv: 8, code: '8', singleMax: 66, areaMax: 45.5, cost: 16 },
    { lv: 9, code: '9', singleMax: 82.5, areaMax: 49, cost: 18 }
  ];

  var EFFETTI_PRESET = [
    { id: 'luce_sens', label: 'Luce fioca / effetto sensoriale minore', cost: 0.5, tier: 'Banale' },
    { id: 'spinta_10', label: 'Spinge o tira di 10 ft (3 m)', cost: 1, tier: 'Minore' },
    { id: 'rallenta_10', label: 'Riduce velocità di 10 ft (3 m)', cost: 1, tier: 'Minore' },
    { id: 'prono', label: 'Butta Prono con TS fallito', cost: 1, tier: 'Minore' },
    { id: 'no_reazioni', label: 'Nega Reazioni per 1 round', cost: 1, tier: 'Minore' },
    { id: 'terreno_diff', label: 'Crea Terreno Difficile nell\'area', cost: 1, tier: 'Minore' },
    { id: 'dot_ripetuto', label: 'Danno/cura ripetibile nei turni successivi', cost: 2, tier: 'Moderato' },
    { id: 'spaventato_aff', label: 'Condizione: Spaventato o Affascinato', cost: 2, tier: 'Moderato' },
    { id: 'avvelenato_ass', label: 'Condizione: Avvelenato o Assordato', cost: 2, tier: 'Moderato' },
    { id: 'vantaggio_sv', label: 'Concede Vantaggio o impone Svantaggio', cost: 2, tier: 'Moderato' },
    { id: 'occultamento', label: 'Oscurità / Occultamento pesante', cost: 2, tier: 'Moderato' },
    { id: 'accecato_intr', label: 'Condizione: Accecato o Intralciato', cost: 4, tier: 'Forte' },
    { id: 'ca_bonus', label: 'Bonus/Penalità +2 CA o Tiri Salvezza', cost: 4, tier: 'Forte' },
    { id: 'mobilita_volo', label: 'Teletrasporto breve o Volo limitato', cost: 4, tier: 'Forte' },
    { id: 'inabilitato', label: 'Condizione: Inabilitato', cost: 4, tier: 'Forte' },
    { id: 'stordito_par', label: 'Condizione: Stordito o Paralizzato', cost: 8, tier: 'Devastante' },
    { id: 'esilio_inv', label: 'Invisibilità Superiore o Esilio planare', cost: 8, tier: 'Devastante' },
    { id: 'dominazione', label: 'Dominazione / Controllo totale', cost: 12, tier: 'Devastante+' }
  ];

  var DIFETTI_PRESET = [
    { id: 'linea_vista', label: 'Richiede linea di vista libera', cost: -0.5 },
    { id: 'rumoroso', label: 'Bagliore/suono udibile fino a 90 m', cost: -0.5 },
    { id: 'meteo_acqua', label: 'Inefficace sott\'acqua o con meteo avverso', cost: -0.5 },
    { id: 'ts_fine_turno', label: 'Nuovo Tiro Salvezza a fine di ogni turno', cost: -1 },
    { id: 'fine_su_danno', label: 'Termina subito se il bersaglio subisce danni', cost: -1 },
    { id: 'ts_nullo', label: 'Nessun effetto parziale se supera il TS (tutto o niente)', cost: -1 },
    { id: 'contraccolpo', label: 'Contraccolpo: 1d6 danni necrotici/forza all\'incantatore', cost: -1.5 },
    { id: 'azione_mantenere', label: 'Richiede 1 Azione ogni turno per mantenerlo attivo', cost: -2 }
  ];

  var CUSTOM_EFFECT_TIERS = [
    { key: 'banale', label: 'Banale (+0.5)', cost: 0.5 },
    { key: 'minore', label: 'Minore (+1)', cost: 1 },
    { key: 'moderato', label: 'Moderato (+2)', cost: 2 },
    { key: 'forte', label: 'Forte (+4)', cost: 4 },
    { key: 'devastante8', label: 'Devastante (+8)', cost: 8 },
    { key: 'devastante12', label: 'Devastante Max (+12)', cost: 12 }
  ];

  var CLASSI_DND = ['Artificere', 'Bardo', 'Chierico', 'Druido', 'Mago', 'Paladino', 'Ranger', 'Stregone', 'Warlock'];
  var TIPI_DANNO = ['Fuoco', 'Freddo', 'Fulmine', 'Acido', 'Veleno', 'Tuono', 'Forza', 'Necrotico', 'Radioso', 'Psichico', 'Contundente', 'Perforante', 'Tagliente'];
  var TIRI_SALVEZZA = [
    'Attacco con Incantesimo',
    'TS Destrezza (dimezza)',
    'TS Costituzione (dimezza)',
    'TS Saggezza (nega)',
    'TS Intelligenza (nega)',
    'TS Forza (nega)',
    'TS Carisma (nega)',
    'Automatico / Nessun TS'
  ];

  function defaultForgeConfig() {
    return {
      nome: '',
      livello: 1,
      scuola: 'Invocazione',
      img: '',
      componenti: ['V', 'S'],
      costoMaterialiKey: 'none',
      consumaMateria: false,
      valMateria: '',
      tempoKey: 'azione',
      reazioneTrigger: '',
      rituale: false,
      durataKey: 'istantanea',
      concentrazione: false,
      bersaglioKey: 'creatura',
      esclusioneKey: 'none',
      esclusioneDettaglio: '',
      selettiviKey: 'none',
      gittataKey: '30ft',
      areaForma: 'none',
      areaDim: 15,
      areaAltezza: 20,
      dannoModo: 'damage',
      dadiNum: 2,
      dadiTipo: 8,
      tipoDanno: 'Fuoco',
      tiroSalvezza: 'TS Destrezza (dimezza)',
      effettiPreset: [],
      difettiPreset: [],
      effettiCustom: [],
      classi: ['Mago', 'Stregone'],
      descrizione: '',
      altiLivelli: ''
    };
  }

  function cloneConfig(c) {
    try { return normalizeForgeConfig(JSON.parse(JSON.stringify(c || {}))); }
    catch (e) { return defaultForgeConfig(); }
  }

  function normalizeForgeConfig(raw) {
    var d = defaultForgeConfig();
    var c = raw && typeof raw === 'object' ? raw : {};
    Object.keys(d).forEach(function (k) {
      if (c[k] !== undefined) d[k] = c[k];
    });
    d.livello = Math.max(0, Math.min(9, parseInt(d.livello, 10) || 0));
    if (!Array.isArray(d.componenti) || d.componenti.length === 0) d.componenti = ['V'];
    d.componenti = ['V', 'S', 'M'].filter(function (x) { return d.componenti.indexOf(x) !== -1; });
    if (!d.componenti.length) d.componenti = ['V'];
    if (d.durataKey === 'istantanea') d.concentrazione = false;
    d.dadiNum = Math.max(0, Math.min(40, parseInt(d.dadiNum, 10) || 0));
    d.dadiTipo = [4, 6, 8, 10, 12].indexOf(Number(d.dadiTipo)) !== -1 ? Number(d.dadiTipo) : 8;
    d.areaDim = AREA_DIM_LIST.indexOf(Number(d.areaDim)) !== -1 ? Number(d.areaDim) : 15;
    d.areaAltezza = AREA_DIM_LIST.indexOf(Number(d.areaAltezza)) !== -1 ? Number(d.areaAltezza) : 20;
    if (!Array.isArray(d.effettiPreset)) d.effettiPreset = [];
    if (!Array.isArray(d.difettiPreset)) d.difettiPreset = [];
    if (!Array.isArray(d.effettiCustom)) d.effettiCustom = [];
    if (!Array.isArray(d.classi)) d.classi = [];
    return d;
  }

  function findOpt(arr, key) {
    for (var i = 0; i < arr.length; i++) if (arr[i].key === key) return arr[i];
    return arr[0];
  }

  function fmtPt(n) {
    var r = Math.round(n * 100) / 100;
    return (r > 0 ? '+' + r : String(r));
  }

  function calculateEvu(forma, dimFt, heightFt) {
    if (!forma || forma === 'none') return { evu: 0, evuLevel: null, evuCode: '—' };
    var u = Math.max(1, (Number(dimFt) || 5) / 5);
    var hU = Math.max(1, (Number(heightFt) || 20) / 5);
    var raw = 1;
    if (forma === 'cubo') raw = Math.pow(u, 3);
    else if (forma === 'cono') raw = (Math.PI / 12) * Math.pow(u, 3);
    else if (forma === 'cilindro') raw = Math.PI * Math.pow(u, 2) * hU;
    else if (forma === 'sfera') raw = (4 / 3) * Math.PI * Math.pow(u, 3);
    var evu = Math.max(1, Math.round(raw));
    for (var i = 0; i < EVU_THRESHOLDS.length; i++) {
      if (evu <= EVU_THRESHOLDS[i].max) {
        return { evu: evu, evuLevel: EVU_THRESHOLDS[i].lv, evuCode: EVU_THRESHOLDS[i].code, maxCap: EVU_THRESHOLDS[i].max };
      }
    }
    return { evu: evu, evuLevel: 10, evuCode: '9+', maxCap: 20000 };
  }

  function calculateDamageCost(modo, numDice, dieSides, isArea) {
    if (!modo || modo === 'none' || !numDice || numDice <= 0) {
      return { avg: 0, cost: 0, tierCode: '—', cap: 0 };
    }
    var avg = Math.round(numDice * ((dieSides + 1) / 2) * 10) / 10;
    for (var i = 0; i < DMG_TIERS.length; i++) {
      var cap = isArea ? DMG_TIERS[i].areaMax : DMG_TIERS[i].singleMax;
      if (avg <= cap) {
        return { avg: avg, cost: DMG_TIERS[i].cost, tierCode: DMG_TIERS[i].code, cap: cap };
      }
    }
    var last = DMG_TIERS[DMG_TIERS.length - 1];
    var topCap = isArea ? last.areaMax : last.singleMax;
    var step = isArea ? 7 : 11;
    var extra = Math.ceil((avg - topCap) / step) * 2;
    return { avg: avg, cost: last.cost + extra, tierCode: '9+', cap: topCap };
  }

  function computePointBuy(rawCfg) {
    var cfg = normalizeForgeConfig(rawCfg);
    var lv = cfg.livello;
    var compCount = cfg.componenti.length;
    /* Formula Budget: 1 + (2 * livello) + numero_componenti (per Lv 0: 1 + numero_componenti) */
    var budget = (lv === 0) ? (1 + compCount) : (1 + (2 * lv) + compCount);

    var items = [];
    var negCount = 0;

    function pushCost(label, val) {
      if (!val) return;
      items.push({ label: label, cost: val });
      if (val < 0) negCount++;
    }

    /* 1. Costo Materiali (solo se M attiva) */
    var hasM = cfg.componenti.indexOf('M') !== -1;
    var matOpt = findOpt(COSTO_MATERIALI_OPTS, hasM ? cfg.costoMaterialiKey : 'none');
    var matCost = hasM ? (cfg.consumaMateria ? matOpt.costConsumed : matOpt.cost) : 0;
    pushCost('Materiali (' + matOpt.label + (cfg.consumaMateria && matCost < 0 ? ', consumati' : '') + ')', matCost);

    /* 2. Tempo di Lancio + Rituale */
    var tempoOpt = findOpt(TEMPO_LANCIO_OPTS, cfg.tempoKey);
    pushCost('Tempo: ' + tempoOpt.label, tempoOpt.cost);
    if (cfg.rituale) pushCost('Rituale', 1.5);

    /* 3. Durata + Concentrazione */
    var durOpt = findOpt(DURATA_OPTS, cfg.durataKey);
    pushCost('Durata: ' + durOpt.label, durOpt.cost);
    if (cfg.concentrazione && cfg.durataKey !== 'istantanea') {
      pushCost('Concentrazione', -2);
    }

    /* 4. Bersagli, Esclusioni e Selettivi */
    var bersOpt = findOpt(BERSAGLI_BASE_OPTS, cfg.bersaglioKey);
    pushCost('Bersaglio: ' + bersOpt.label, bersOpt.cost);
    var exclOpt = findOpt(ESCLUSIONI_OPTS, cfg.esclusioneKey);
    pushCost(exclOpt.label.split(' (')[0], exclOpt.cost);
    var selOpt = findOpt(SELETTIVI_OPTS, cfg.selettiviKey);
    pushCost('Bersagli Selettivi', selOpt.cost);

    /* 5. Gittata */
    var gitOpt = findOpt(GITTATA_OPTS, cfg.gittataKey);
    pushCost('Gittata: ' + gitOpt.label, gitOpt.cost);

    /* 6. Area d'Effetto (EVU automatico) */
    var isArea = cfg.areaForma !== 'none';
    var evuInfo = calculateEvu(cfg.areaForma, cfg.areaDim, cfg.areaAltezza);
    var evuCost = 0;
    if (isArea && evuInfo.evuLevel != null) {
      var diff = evuInfo.evuLevel - lv;
      evuCost = diff > 0 ? (diff * 1) : (diff < 0 ? (diff * 0.5) : 0);
      pushCost('Area (' + evuInfo.evu + ' EVU · Lv ' + evuInfo.evuCode + ')', evuCost);
    }

    /* 7. Danni / Guarigione */
    var dmgInfo = calculateDamageCost(cfg.dannoModo, cfg.dadiNum, cfg.dadiTipo, isArea);
    if (dmgInfo.cost > 0) {
      var dmgLabel = (cfg.dannoModo === 'heal' ? 'Guarigione ' : 'Danni ') +
        cfg.dadiNum + 'd' + cfg.dadiTipo + ' (media ' + dmgInfo.avg + ')';
      pushCost(dmgLabel, dmgInfo.cost);
    }

    /* 8. Effetti Preset, Difetti Preset ed Effetti Liberi */
    EFFETTI_PRESET.forEach(function (ep) {
      if (cfg.effettiPreset.indexOf(ep.id) !== -1) pushCost(ep.label, ep.cost);
    });
    DIFETTI_PRESET.forEach(function (dp) {
      if (cfg.difettiPreset.indexOf(dp.id) !== -1) pushCost('Difetto: ' + dp.label, dp.cost);
    });
    cfg.effettiCustom.forEach(function (ce) {
      if (!ce || !ce.text) return;
      var tOpt = findOpt(CUSTOM_EFFECT_TIERS, ce.tierKey || 'minore');
      pushCost('Custom: ' + ce.text.slice(0, 34), tOpt.cost);
    });

    var pointsUsed = 0;
    items.forEach(function (it) { pointsUsed += it.cost; });
    pointsUsed = Math.round(pointsUsed * 100) / 100;

    /* 9. Avvisi automatici */
    var warnings = [];
    if (pointsUsed > budget) {
      var over = Math.round((pointsUsed - budget) * 100) / 100;
      warnings.push({
        level: 'danger',
        text: 'Budget superato di +' + over + ' pt (' + pointsUsed + ' / ' + budget + ' pt). Riduci potenza/effetti o aumenta livello/componenti.'
      });
    }
    if (negCount >= 3) {
      warnings.push({
        level: negCount >= 4 ? 'danger' : 'warn',
        text: 'Hai applicato ' + negCount + ' modificatori negativi (soglia consigliata: max 3). Richiederà verifica attenta del Master.'
      });
    }
    if (lv === 0) {
      var badCantripReasons = [];
      if (cfg.tempoKey === 'bonus') badCantripReasons.push('Azione Bonus');
      if (cfg.tempoKey === 'reazione') badCantripReasons.push('Reazione');
      if (cfg.dannoModo === 'heal' && cfg.dadiNum > 0) badCantripReasons.push('Guarigione');
      if (badCantripReasons.length) {
        warnings.push({
          level: 'danger',
          text: 'Trucchetto (Livello 0) con ' + badCantripReasons.join(', ') + ': sconsigliato dalle regole di bilanciamento (risorse infinite / action economy).'
        });
      }
    }

    return {
      cfg: cfg,
      budget: budget,
      pointsUsed: pointsUsed,
      remaining: Math.round((budget - pointsUsed) * 100) / 100,
      overBudget: pointsUsed > budget,
      negCount: negCount,
      evuInfo: evuInfo,
      dmgInfo: dmgInfo,
      isArea: isArea,
      items: items,
      warnings: warnings,
      matCost: matCost
    };
  }

  function buildMechanicalSummary(calc) {
    var c = calc.cfg;
    var lines = [];
    var areaNames = { cubo: 'un cubo di lato ', cono: 'un cono di ', cilindro: 'un cilindro di raggio ', sfera: 'una sfera di raggio ' };
    if (c.areaForma !== 'none') {
      var aTxt = 'Area d\'effetto: ' + (areaNames[c.areaForma] || '') + c.areaDim + ' ft';
      if (c.areaForma === 'cilindro') aTxt += ' e altezza ' + c.areaAltezza + ' ft';
      aTxt += ' (' + calc.evuInfo.evu + ' EVU).';
      lines.push(aTxt);
    }
    var bersOpt = findOpt(BERSAGLI_BASE_OPTS, c.bersaglioKey);
    var bLine = 'Bersaglio: ' + bersOpt.label;
    if (c.esclusioneKey !== 'none') {
      var exOpt = findOpt(ESCLUSIONI_OPTS, c.esclusioneKey);
      bLine += ' — ' + exOpt.label.split(' (')[0] + (c.esclusioneDettaglio ? ' (' + c.esclusioneDettaglio + ')' : '');
    }
    if (c.selettiviKey !== 'none') {
      bLine += ' · ' + findOpt(SELETTIVI_OPTS, c.selettiviKey).label.split(' (')[0];
    }
    lines.push(bLine + '.');

    if (c.dannoModo === 'damage' && c.dadiNum > 0) {
      lines.push('Effetto principale: ' + c.dadiNum + 'd' + c.dadiTipo + ' danni da ' + (c.tipoDanno || 'Forza').toLowerCase() +
        ' (media ' + calc.dmgInfo.avg + ') — ' + (c.tiroSalvezza || 'TS Destrezza') + '.');
    } else if (c.dannoModo === 'heal' && c.dadiNum > 0) {
      lines.push('Guarigione: ripristina ' + c.dadiNum + 'd' + c.dadiTipo + ' punti ferita (media ' + calc.dmgInfo.avg + ').');
    }

    var fx = [];
    EFFETTI_PRESET.forEach(function (ep) { if (c.effettiPreset.indexOf(ep.id) !== -1) fx.push(ep.label); });
    c.effettiCustom.forEach(function (ce) { if (ce && ce.text) fx.push(ce.text); });
    if (fx.length) lines.push('Effetti aggiuntivi: ' + fx.join('; ') + '.');

    var fl = [];
    DIFETTI_PRESET.forEach(function (dp) { if (c.difettiPreset.indexOf(dp.id) !== -1) fl.push(dp.label); });
    if (fl.length) lines.push('Vincoli / Difetti: ' + fl.join('; ') + '.');

    return lines.join('\n');
  }

  /* ---------- Metadati strutturati espliciti della Forgia (salvati in customSpells/<id>/forgia) ---------- */
  function ftToMetersStr(ft) {
    var m = Math.round((Number(ft) || 0) * 0.3 * 10) / 10;
    return String(m).replace('.', ',');
  }
  function fmtFtM(ft) {
    return ft + ' ft (' + ftToMetersStr(ft) + ' m)';
  }

  function buildForgeMeta(calc) {
    var c = calc.cfg;
    var hasM = c.componenti.indexOf('M') !== -1;
    var hasDmg = c.dannoModo !== 'none' && c.dadiNum > 0;
    var isDamage = hasDmg && c.dannoModo === 'damage';
    var isArea = !!calc.isArea;
    var matOpt = findOpt(COSTO_MATERIALI_OPTS, hasM ? c.costoMaterialiKey : 'none');
    var formaOpt = findOpt(AREA_FORME_OPTS, c.areaForma);
    var bersOpt = findOpt(BERSAGLI_BASE_OPTS, c.bersaglioKey);
    var exclOpt = findOpt(ESCLUSIONI_OPTS, c.esclusioneKey);
    var selOpt = findOpt(SELETTIVI_OPTS, c.selettiviKey);

    var effetti = [];
    EFFETTI_PRESET.forEach(function (ep) {
      if (c.effettiPreset.indexOf(ep.id) !== -1) effetti.push({ id: ep.id, label: ep.label, costo: ep.cost, tier: ep.tier });
    });
    var effettiCustom = [];
    c.effettiCustom.forEach(function (ce) {
      if (!ce || !ce.text) return;
      var tOpt = findOpt(CUSTOM_EFFECT_TIERS, ce.tierKey || 'minore');
      effettiCustom.push({ testo: String(ce.text).trim(), tierKey: tOpt.key, tierLabel: tOpt.label, costo: tOpt.cost });
    });
    var difetti = [];
    DIFETTI_PRESET.forEach(function (dp) {
      if (c.difettiPreset.indexOf(dp.id) !== -1) difetti.push({ id: dp.id, label: dp.label, costo: dp.cost });
    });

    return {
      versione: 1,
      danni: {
        modo: hasDmg ? c.dannoModo : 'none',
        tipo: hasDmg ? (c.dannoModo === 'heal' ? 'Guarigione' : 'Danno') : 'Nessuno',
        dadiNum: hasDmg ? c.dadiNum : 0,
        dadiTipo: c.dadiTipo,
        formula: hasDmg ? (c.dadiNum + 'd' + c.dadiTipo) : '',
        media: hasDmg ? (calc.dmgInfo.avg || 0) : 0,
        tipoDanno: isDamage ? (c.tipoDanno || '') : '',
        tiroSalvezza: isDamage ? (c.tiroSalvezza || '') : '',
        modalita: isArea ? 'Area' : 'Bersaglio singolo',
        fascia: hasDmg ? String(calc.dmgInfo.tierCode || '') : '',
        costo: hasDmg ? (calc.dmgInfo.cost || 0) : 0
      },
      area: {
        forma: isArea ? c.areaForma : 'none',
        formaLabel: isArea ? formaOpt.label.split(' (')[0] : '',
        dimFt: isArea ? c.areaDim : 0,
        dimM: isArea ? ftToMetersStr(c.areaDim) : '',
        altezzaFt: (isArea && c.areaForma === 'cilindro') ? c.areaAltezza : 0,
        evu: isArea ? (calc.evuInfo.evu || 0) : 0,
        evuLivello: (isArea && calc.evuInfo.evuLevel != null) ? calc.evuInfo.evuLevel : -1,
        evuCode: isArea ? String(calc.evuInfo.evuCode || '') : ''
      },
      bersagli: {
        key: c.bersaglioKey,
        label: bersOpt.label,
        esclusioneKey: c.esclusioneKey,
        esclusioneLabel: c.esclusioneKey !== 'none' ? exclOpt.label.split(' (')[0] : '',
        esclusioneDettaglio: c.esclusioneKey !== 'none' ? String(c.esclusioneDettaglio || '').trim() : '',
        selettiviKey: c.selettiviKey,
        selettiviLabel: c.selettiviKey !== 'none' ? selOpt.label.split(' (')[0] : ''
      },
      materiali: {
        presente: hasM,
        costoKey: hasM ? c.costoMaterialiKey : 'none',
        costoLabel: hasM ? matOpt.label : '',
        consumato: !!(hasM && c.consumaMateria),
        descrizione: hasM ? String(c.valMateria || '').trim() : ''
      },
      rituale: !!c.rituale,
      concentrazione: !!(c.concentrazione && c.durataKey !== 'istantanea'),
      effetti: effetti,
      effettiCustom: effettiCustom,
      difetti: difetti,
      pointBuy: {
        budget: calc.budget,
        puntiUsati: calc.pointsUsed,
        rimanenti: calc.remaining,
        sforaBudget: !!calc.overBudget,
        modificatoriNegativi: calc.negCount
      }
    };
  }

  function forgeConfigToSpellRecord(calc, existing) {
    var c = calc.cfg;
    var tempoOpt = findOpt(TEMPO_LANCIO_OPTS, c.tempoKey);
    var durOpt = findOpt(DURATA_OPTS, c.durataKey);
    var gitOpt = findOpt(GITTATA_OPTS, c.gittataKey);
    var matOpt = findOpt(COSTO_MATERIALI_OPTS, c.costoMaterialiKey);
    var hasM = c.componenti.indexOf('M') !== -1;

    var tempoStr = tempoOpt.label + (c.tempoKey === 'reazione' && c.reazioneTrigger ? ' (' + c.reazioneTrigger.trim() + ')' : '');
    var gittataStr = gitOpt.label;
    if (c.areaForma !== 'none') {
      var shapeCap = c.areaForma.charAt(0).toUpperCase() + c.areaForma.slice(1);
      gittataStr += ' (' + shapeCap + ' ' + c.areaDim + ' ft' + (c.areaForma === 'cilindro' ? ' × ' + c.areaAltezza + ' ft' : '') + ')';
    }
    var matText = '';
    if (hasM) {
      matText = c.valMateria ? c.valMateria.trim() : (c.costoMaterialiKey !== 'none' ? ('Materiale da ' + matOpt.label) : 'Componente materiale');
    }
    var descFinal = (c.descrizione || '').trim();
    if (!descFinal) descFinal = buildMechanicalSummary(calc);

    var uname = existing && existing.creatoDa ? existing.creatoDa : (curUsername() || 'Giocatore');
    var ukey = existing && existing.creatoDaKey ? existing.creatoDaKey : baseUserKey(uname);

    return {
      id: (existing && existing.id) ? existing.id : ('csp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)),
      nome: (c.nome || '').trim() || 'Incantesimo Senza Nome',
      livello: c.livello,
      scuola: c.scuola || 'Invocazione',
      img: (c.img && validImgSrc(c.img)) ? c.img.trim() : '',
      componenti: c.componenti.slice(),
      valMateria: matText,
      consumaMateria: !!(hasM && c.consumaMateria),
      tempoDiLancio: tempoStr,
      rituale: !!c.rituale,
      durata: (c.concentrazione && c.durataKey !== 'istantanea' ? 'Concentrazione, fino a ' : '') + durOpt.label,
      concentrazione: !!(c.concentrazione && c.durataKey !== 'istantanea'),
      gittata: gittataStr,
      classi: c.classi.slice(),
      descrizione: descFinal,
      altiLivelli: (c.altiLivelli || '').trim(),
      budgetTotale: calc.budget,
      puntiUsati: calc.pointsUsed,
      sforaBudget: !!calc.overBudget,
      negModifiersCount: calc.negCount,
      evu: calc.evuInfo.evu || 0,
      evuCode: calc.evuInfo.evuCode || '—',
      dannoMedia: calc.dmgInfo.avg || 0,
      dannoModo: (c.dannoModo !== 'none' && c.dadiNum > 0) ? c.dannoModo : 'none',
      dannoFormula: (c.dannoModo !== 'none' && c.dadiNum > 0) ? (c.dadiNum + 'd' + c.dadiTipo) : '',
      tipoDanno: (c.dannoModo === 'damage' && c.dadiNum > 0) ? (c.tipoDanno || '') : '',
      forgia: buildForgeMeta(calc),
      warnings: calc.warnings.map(function (w) { return w.text; }),
      breakdown: calc.items.slice(),
      config: cloneConfig(c),
      creatoDa: uname,
      creatoDaKey: ukey,
      stato: (existing && existing.stato) ? existing.stato : 'In attesa',
      notaMaster: (existing && existing.notaMaster) ? existing.notaMaster : '',
      createdAt: (existing && existing.createdAt) ? existing.createdAt : Date.now(),
      updatedAt: Date.now()
    };
  }

  /* ============================================================
     SCHERMATA FORGIA DEGLI INCANTESIMI (2 COLONNE + SFONDO VIVO)
     ============================================================ */
  function renderForgeScreen() {
    scEnsureListeners();
    var D = isDmUser();
    var editingExisting = _sc.editingCustomId ? (_sc.customSpells[_sc.editingCustomId] || null) : null;
    if (!_sc.forgeDraft) _sc.forgeDraft = defaultForgeConfig();
    var cfg = normalizeForgeConfig(_sc.forgeDraft);
    _sc.forgeDraft = cfg;

    function persistDraft() {
      if (!_sc.editingCustomId) safeLsSet(LS_DRAFT_KEY, JSON.stringify(cfg));
    }

    var page = h('div', { class: 'sc-forge-wrap' });

    /* Sfondo vivente: grandi cerchi magici in rotazione lentissima + pulviscolo dorato */
    var bgLayer = h('div', { class: 'sc-forge-ambient', 'aria-hidden': 'true' });
    bgLayer.appendChild(h('div', { class: 'sc-ambient-circle sc-ambient-c1', html: buildMagicCircleSvgMarkup('') }));
    bgLayer.appendChild(h('div', { class: 'sc-ambient-circle sc-ambient-c2', html: buildMagicCircleSvgMarkup('') }));
    var motes = h('div', { class: 'sc-ambient-motes' });
    for (var mi = 0; mi < 16; mi++) {
      var leftPct = (mi * 6.3 + 4) % 96;
      var durS = 11 + (mi % 5) * 3;
      var delS = (mi * 1.1) % 10;
      var szPx = 2 + (mi % 3);
      motes.appendChild(h('span', {
        class: 'sc-mote',
        style: 'left:' + leftPct.toFixed(1) + '%;--mote-dur:' + durS + 's;--mote-delay:-' + delS.toFixed(1) + 's;width:' + szPx + 'px;height:' + szPx + 'px;'
      }));
    }
    bgLayer.appendChild(motes);
    page.appendChild(bgLayer);

    /* Topbar della Forgia */
    var topBar = h('div', { class: 'sc-forge-topbar' });
    var backBtn = h('button', {
      type: 'button',
      class: 'btn-dark',
      text: '← Torna al Compendio',
      onclick: function () {
        state.scForgeOpen = false;
        _sc.editingCustomId = null;
        if (typeof renderMain === 'function') renderMain();
      }
    });
    var titleWrap = h('div', { class: 'sc-forge-heading' }, [
      h('div', { class: 'sc-forge-eyebrow', text: editingExisting ? 'Revisione Arcana' : 'Privilegio Divino · Configuratore Point-Buy' }),
      h('h1', { class: 'sc-forge-title', text: editingExisting ? ('Modifica: ' + (editingExisting.nome || 'Incantesimo')) : 'Forgia degli Incantesimi' })
    ]);
    var rightTools = h('div', { class: 'sc-forge-top-actions' });
    var usesPill = h('div', { class: 'sc-uses-pill' }, [
      h('span', { text: '⚜ Utilizzi: ' }),
      h('b', { 'data-sc-uses-badge': '1', text: D ? '∞' : String(getUserUses()) })
    ]);
    var resetBtn = h('button', {
      type: 'button',
      class: 'btn-dark',
      style: 'font-size:12px;padding:0.4rem 0.8rem;',
      text: '↺ Azzera Forgia',
      onclick: function () {
        if (!confirm('Azzerare tutti i parametri correnti della Forgia?')) return;
        _sc.forgeDraft = defaultForgeConfig();
        safeLsRemove(LS_DRAFT_KEY);
        renderMain();
      }
    });
    rightTools.appendChild(usesPill);
    rightTools.appendChild(resetBtn);
    topBar.appendChild(backBtn);
    topBar.appendChild(titleWrap);
    topBar.appendChild(rightTools);
    page.appendChild(topBar);

    /* Layout 2 colonne: controlli a sinistra, budget live + anteprima fissa a destra */
    var cols = h('div', { class: 'sc-forge-grid' });
    var leftCol = h('div', { class: 'sc-forge-col-left' });
    var rightCol = h('div', { class: 'sc-forge-col-right' });
    var stickyRight = h('div', { class: 'sc-forge-sticky' });
    rightCol.appendChild(stickyRight);

    /* Elementi reattivi colonna destra */
    var budgetBox = h('div', { class: 'sc-budget-card' });
    var budgetHeader = h('div', { class: 'sc-budget-head' });
    var budgetTitle = h('span', { class: 'sc-budget-lbl', text: 'Budget Punti Arcani' });
    var budgetNums = h('span', { class: 'sc-budget-nums' });
    budgetHeader.appendChild(budgetTitle);
    budgetHeader.appendChild(budgetNums);
    var budgetTrack = h('div', { class: 'sc-budget-track' });
    var budgetFill = h('div', { class: 'sc-budget-fill' });
    budgetTrack.appendChild(budgetFill);
    var budgetFormulaNote = h('div', { class: 'sc-budget-sub' });
    var breakdownWrap = h('div', { class: 'sc-breakdown-pills' });
    var warningsHost = h('div', { class: 'sc-warnings-host' });
    budgetBox.appendChild(budgetHeader);
    budgetBox.appendChild(budgetTrack);
    budgetBox.appendChild(budgetFormulaNote);
    budgetBox.appendChild(breakdownWrap);
    budgetBox.appendChild(warningsHost);
    stickyRight.appendChild(budgetBox);

    /* Stage anteprima con sigillo reattivo dietro la card */
    var previewStage = h('div', { class: 'sc-preview-stage' });
    var reactiveSigil = h('div', { class: 'sc-preview-sigil', 'aria-hidden': 'true' });
    var consecrationRings = h('div', { class: 'sc-consecration-rings', 'aria-hidden': 'true', html: buildMagicCircleSvgMarkup('') });
    var consecrationFlash = h('div', { class: 'sc-consecration-flash', 'aria-hidden': 'true' });
    var previewCardHost = h('div', { class: 'sc-preview-card-host' });
    var consecratedSeal = h('div', { class: 'sc-consecrated-seal' }, [
      h('span', { class: 'sc-seal-icon', text: '⚜' }),
      h('div', null, [
        h('div', { class: 'sc-seal-title', text: 'Incantesimo Consacrato' }),
        h('div', { class: 'sc-seal-sub', text: 'In attesa del Master' })
      ])
    ]);
    previewStage.appendChild(reactiveSigil);
    previewStage.appendChild(consecrationRings);
    previewStage.appendChild(consecrationFlash);
    previewStage.appendChild(previewCardHost);
    previewStage.appendChild(consecratedSeal);
    stickyRight.appendChild(previewStage);

    /* Pulsante rituale di salvataggio */
    var submitActions = h('div', { class: 'sc-submit-box' });
    var forgeBtn = h('button', {
      type: 'button',
      class: 'sc-forge-submit-btn',
      html: '⚜ ' + (editingExisting ? 'Salva Revisione Incantesimo' : 'Forgia e Invia al Master')
    });
    submitActions.appendChild(forgeBtn);
    stickyRight.appendChild(submitActions);

    /* Riferimenti UI sinistra che si aggiornano dinamicamente */
    var evuReadoutEl = h('div', { class: 'sc-calc-readout' });
    var dmgReadoutEl = h('div', { class: 'sc-calc-readout' });
    var concChkRef = null;
    var concHintRef = null;
    var matGroupWrap = null;
    var cylHeightWrap = null;
    var reacTrigWrap = null;
    var exclDetailWrap = null;
    var imgPickerObj = null;

    var firstPaint = true;
    function updateLivePreview(pulse) {
      persistDraft();
      var calc = computePointBuy(cfg);
      var ratio = calc.budget > 0 ? (calc.pointsUsed / calc.budget) : 0;

      budgetNums.textContent = calc.pointsUsed + ' / ' + calc.budget + ' pt';
      var pct = Math.max(0, Math.min(100, Math.round(ratio * 100)));
      budgetFill.style.width = (calc.overBudget ? 100 : pct) + '%';

      budgetBox.classList.remove('state-ok', 'state-amber', 'state-over');
      if (calc.overBudget) budgetBox.classList.add('state-over');
      else if (ratio >= 0.78) budgetBox.classList.add('state-amber');
      else budgetBox.classList.add('state-ok');

      if (pulse && !firstPaint && !prefersReducedMotion()) {
        budgetBox.classList.remove('is-pulsing');
        void budgetBox.offsetWidth;
        budgetBox.classList.add('is-pulsing');
      }

      budgetFormulaNote.textContent = (cfg.livello === 0
        ? 'Formula Trucchetto: 1 + ' + cfg.componenti.length + ' comp. = ' + calc.budget + ' pt'
        : 'Formula Lv ' + cfg.livello + ': 1 + (2 × ' + cfg.livello + ') + ' + cfg.componenti.length + ' comp. = ' + calc.budget + ' pt') +
        ' · Rimasti: ' + calc.remaining + ' pt';

      /* Breakdown pills */
      breakdownWrap.innerHTML = '';
      if (!calc.items.length) {
        breakdownWrap.appendChild(h('span', { class: 'sc-bd-empty', text: 'Tutti i parametri sono sul costo base (0 pt).' }));
      } else {
        calc.items.forEach(function (it) {
          breakdownWrap.appendChild(h('span', {
            class: 'sc-bd-pill ' + (it.cost > 0 ? 'is-pos' : 'is-neg'),
            text: it.label + ' (' + fmtPt(it.cost) + ')'
          }));
        });
      }

      /* Warnings */
      warningsHost.innerHTML = '';
      calc.warnings.forEach(function (w) {
        warningsHost.appendChild(h('div', {
          class: 'sc-warning-banner is-' + w.level,
          text: (w.level === 'danger' ? '⛔ ' : '⚠ ') + w.text
        }));
      });

      /* EVU & Danni readouts */
      if (cfg.areaForma === 'none') {
        evuReadoutEl.textContent = 'Modalità Bersaglio Singolo (nessun costo Area EVU; usa tabella danni bersaglio singolo).';
      } else {
        var diffEvu = calc.evuInfo.evuLevel - cfg.livello;
        var evuCostVal = diffEvu > 0 ? diffEvu : (diffEvu < 0 ? diffEvu * 0.5 : 0);
        evuReadoutEl.innerHTML = 'Volume calcolato: <b>' + calc.evuInfo.evu + ' EVU</b> → Livello EVU <b>' + calc.evuInfo.evuCode +
          '</b> (soglia ≤ ' + calc.evuInfo.maxCap + ') · Costo rispetto a Lv ' + cfg.livello + ': <b>' + fmtPt(evuCostVal) + ' pt</b>';
      }

      if (cfg.dannoModo === 'none' || cfg.dadiNum <= 0) {
        dmgReadoutEl.textContent = 'Nessun tiro di danno o guarigione diretto (0 pt).';
      } else {
        dmgReadoutEl.innerHTML = 'Tabella <b>' + (calc.isArea ? 'Area d\'Effetto' : 'Bersaglio Singolo') + '</b> · Media <b>' +
          calc.dmgInfo.avg + '</b> (fascia Lv ' + calc.dmgInfo.tierCode + ', max ' + calc.dmgInfo.cap + ') → Costo: <b>+' + calc.dmgInfo.cost + ' pt</b>';
      }

      /* Sigillo reattivo scuola di magia */
      var theme = getSchoolTheme(cfg.scuola);
      previewStage.style.setProperty('--sigil-primary', theme.primary);
      previewStage.style.setProperty('--sigil-secondary', theme.secondary);
      previewStage.style.setProperty('--sigil-glow', theme.glow);
      previewStage.style.setProperty('--sigil-speed', theme.spin);
      reactiveSigil.innerHTML = buildSchoolSigilMarkup(cfg.scuola, true);

      /* Card di anteprima live */
      var rec = forgeConfigToSpellRecord(calc, editingExisting);
      previewCardHost.innerHTML = '';
      previewCardHost.appendChild(buildPreviewSpellCard(rec, theme));
      firstPaint = false;
    }

    function buildPreviewSpellCard(rec, theme) {
      var card = h('div', {
        class: 'sc-live-card',
        style: '--sc-primary:' + theme.primary + ';--sc-secondary:' + theme.secondary + ';--sc-glow:' + theme.glow + ';'
      });
      card.appendChild(scBuildSpellBanner(rec, 'card'));
      var head = h('div', { class: 'sc-live-card-head' });
      var top = h('div', { style: 'display:flex;justify-content:space-between;align-items:flex-start;gap:0.5rem;' });
      var left = h('div');
      left.appendChild(h('span', { class: 'sc-live-lvl', text: rec.livello === 0 ? 'Trucchetto' : ('Livello ' + rec.livello) }));
      left.appendChild(h('div', { class: 'sc-live-name', text: rec.nome }));
      left.appendChild(h('div', { class: 'sc-live-school', text: rec.scuola + ' · ' + rec.componenti.join(', ') }));
      top.appendChild(left);

      var tags = h('div', { style: 'display:flex;flex-direction:column;gap:0.25rem;align-items:flex-end;' });
      if (rec.concentrazione) tags.appendChild(h('span', { class: 'sc-tag-conc', text: 'CONC.' }));
      if (rec.rituale) tags.appendChild(h('span', { class: 'sc-tag-rit', text: 'RITUALE' }));
      top.appendChild(tags);
      head.appendChild(top);

      if (rec.classi && rec.classi.length) {
        var clRow = h('div', { style: 'display:flex;flex-wrap:wrap;gap:0.28rem;margin-top:0.45rem;' });
        rec.classi.forEach(function (cl) { clRow.appendChild(h('span', { class: 'sc-class-chip', text: cl })); });
        head.appendChild(clRow);
      }
      card.appendChild(head);

      var body = h('div', { class: 'sc-live-card-body' });
      function line(k, v) {
        if (!v) return;
        body.appendChild(h('div', { class: 'sc-live-stat' }, [
          h('span', { class: 'sc-live-stat-k', text: k }),
          h('span', { class: 'sc-live-stat-v', text: v })
        ]));
      }
      line('Tempo', rec.tempoDiLancio);
      line('Gittata', rec.gittata);
      line('Durata', rec.durata);
      var pvDmg = scDamageShortText(rec);
      if (pvDmg) {
        body.appendChild(h('div', { class: 'sc-live-stat sc-dmg-line' + (pvDmg.isHeal ? ' is-heal' : '') }, [
          h('span', { class: 'sc-live-stat-k', text: pvDmg.label }),
          h('span', { class: 'sc-live-stat-v', text: pvDmg.text })
        ]));
      }
      if (rec.valMateria) line('Materiali', scMaterialsText(rec, scDeriveSpellMeta(rec)));

      if (rec.descrizione) {
        body.appendChild(h('div', { class: 'sc-live-desc', text: rec.descrizione }));
      }
      if (rec.altiLivelli) {
        body.appendChild(h('div', { class: 'sc-live-higher' }, [
          h('b', { text: 'Ai Livelli Superiori: ' }),
          h('span', { text: rec.altiLivelli })
        ]));
      }
      card.appendChild(body);
      return card;
    }

    /* ---------- COSTRUZIONE SEZIONI COLONNA SINISTRA ---------- */
    function makeSec(num, title, sub) {
      var s = h('section', { class: 'sc-cfg-section' });
      s.appendChild(h('div', { class: 'sc-cfg-sec-head' }, [
        h('span', { class: 'sc-cfg-step', text: num }),
        h('div', null, [
          h('h3', { class: 'sc-cfg-title', text: title }),
          sub ? h('div', { class: 'sc-cfg-sub', text: sub }) : null
        ])
      ]));
      return s;
    }

    /* Sezione 1: Identità, Livello, Scuola, Componenti e Immagine */
    var s1 = makeSec('I', 'Essenza, Scuola & Componenti', 'Determina il Budget Punti base e il Sigillo Arcano');
    var nameIn = h('input', {
      type: 'text',
      class: 'field',
      maxlength: '80',
      placeholder: 'Es. Lancia Solare di Aurelio, Velo Cinereo…',
      value: cfg.nome
    });
    nameIn.addEventListener('input', function () { cfg.nome = nameIn.value; updateLivePreview(false); });
    s1.appendChild(h('div', { class: 'sc-field-group' }, [h('label', { class: 'field-label', text: 'Nome dell\'Incantesimo' }), nameIn]));

    var rowLvSc = h('div', { class: 'sc-two-col' });
    var lvSel = h('select', { class: 'field' });
    for (var li = 0; li <= 9; li++) {
      var lop = h('option', { value: String(li), text: li === 0 ? '0 — Trucchetto' : ('Livello ' + li) });
      if (cfg.livello === li) lop.selected = true;
      lvSel.appendChild(lop);
    }
    lvSel.addEventListener('change', function () { cfg.livello = parseInt(lvSel.value, 10) || 0; updateLivePreview(true); });
    rowLvSc.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Livello Incantesimo' }), lvSel]));

    var scSel = h('select', { class: 'field' });
    SCUOLE_LIST.forEach(function (scName) {
      var sop = h('option', { value: scName, text: scName });
      if (cfg.scuola === scName) sop.selected = true;
      scSel.appendChild(sop);
    });
    scSel.addEventListener('change', function () {
      cfg.scuola = scSel.value;
      if (imgPickerObj) imgPickerObj.refreshFallback();
      updateLivePreview(true);
    });
    rowLvSc.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Scuola di Magia' }), scSel]));
    s1.appendChild(rowLvSc);

    /* Componenti V, S, M (almeno 1 obbligatoria) */
    var compWrap = h('div', { class: 'sc-field-group' });
    compWrap.appendChild(h('label', { class: 'field-label', text: 'Componenti (+1 pt budget ciascuna · min 1 obbligatoria)' }));
    var compRow = h('div', { class: 'sc-comp-toggles' });
    var compHint = h('div', { class: 'sc-mini-hint', text: '' });
    var compLabels = { V: 'Verbale (V)', S: 'Somatica (S)', M: 'Materiale (M)' };
    ['V', 'S', 'M'].forEach(function (ck) {
      var btn = h('button', {
        type: 'button',
        class: 'sc-toggle-chip' + (cfg.componenti.indexOf(ck) !== -1 ? ' is-on' : ''),
        text: compLabels[ck]
      });
      btn.addEventListener('click', function () {
        var idx = cfg.componenti.indexOf(ck);
        if (idx !== -1) {
          if (cfg.componenti.length <= 1) {
            compHint.textContent = 'Almeno 1 componente (V, S o M) è obbligatoria.';
            return;
          }
          cfg.componenti.splice(idx, 1);
          btn.classList.remove('is-on');
        } else {
          cfg.componenti.push(ck);
          cfg.componenti = ['V', 'S', 'M'].filter(function (x) { return cfg.componenti.indexOf(x) !== -1; });
          btn.classList.add('is-on');
        }
        compHint.textContent = '';
        if (matGroupWrap) matGroupWrap.style.display = cfg.componenti.indexOf('M') !== -1 ? '' : 'none';
        updateLivePreview(true);
      });
      compRow.appendChild(btn);
    });
    compWrap.appendChild(compRow);
    compWrap.appendChild(compHint);
    s1.appendChild(compWrap);

    /* Costo Materiali */
    matGroupWrap = h('div', {
      class: 'sc-subpanel',
      style: cfg.componenti.indexOf('M') !== -1 ? '' : 'display:none;'
    });
    var matSel = h('select', { class: 'field' });
    COSTO_MATERIALI_OPTS.forEach(function (mo) {
      var txt = mo.label + (mo.cost !== 0 ? (' (' + fmtPt(mo.cost) + ' / ' + fmtPt(mo.costConsumed) + ' cons.)') : ' (0)');
      var op = h('option', { value: mo.key, text: txt });
      if (cfg.costoMaterialiKey === mo.key) op.selected = true;
      matSel.appendChild(op);
    });
    var matConsChk = h('input', { type: 'checkbox' });
    matConsChk.checked = !!cfg.consumaMateria;
    var matDescIn = h('input', {
      type: 'text',
      class: 'field',
      placeholder: 'Descrizione materiale (es. polvere di rubino da 250 mo)',
      value: cfg.valMateria
    });
    matSel.addEventListener('change', function () { cfg.costoMaterialiKey = matSel.value; updateLivePreview(true); });
    matConsChk.addEventListener('change', function () { cfg.consumaMateria = matConsChk.checked; updateLivePreview(true); });
    matDescIn.addEventListener('input', function () { cfg.valMateria = matDescIn.value; updateLivePreview(false); });
    matGroupWrap.appendChild(h('label', { class: 'field-label', text: 'Fascia Costo Materiali' }));
    matGroupWrap.appendChild(matSel);
    matGroupWrap.appendChild(h('label', { class: 'sc-inline-check', style: 'margin:0.55rem 0;' }, [
      matConsChk,
      h('span', { text: 'Il materiale viene consumato dal lancio (raddoppia lo sconto punti)' })
    ]));
    matGroupWrap.appendChild(matDescIn);
    s1.appendChild(matGroupWrap);

    /* Immagine incantesimo */
    imgPickerObj = scBuildImagePicker(cfg.img, function () { return cfg.scuola; }, function (val) {
      cfg.img = val || '';
      updateLivePreview(false);
    });
    s1.appendChild(imgPickerObj.el);
    leftCol.appendChild(s1);

    /* Sezione 2: Tempo di Lancio & Durata */
    var s2 = makeSec('II', 'Tempo di Lancio & Durata', 'Economia d\'azione, Rituale e Concentrazione');
    var rowTD = h('div', { class: 'sc-two-col' });

    var tempoCol = h('div');
    tempoCol.appendChild(h('label', { class: 'field-label', text: 'Tempo di Lancio' }));
    var tempoSel = h('select', { class: 'field' });
    TEMPO_LANCIO_OPTS.forEach(function (to) {
      var op = h('option', { value: to.key, text: to.label + ' (' + fmtPt(to.cost) + ')' });
      if (cfg.tempoKey === to.key) op.selected = true;
      tempoSel.appendChild(op);
    });
    reacTrigWrap = h('div', { style: cfg.tempoKey === 'reazione' ? 'margin-top:0.5rem;' : 'display:none;margin-top:0.5rem;' });
    var reacIn = h('input', { type: 'text', class: 'field', placeholder: 'Innesco reazione (es. quando subisci un attacco)', value: cfg.reazioneTrigger });
    reacIn.addEventListener('input', function () { cfg.reazioneTrigger = reacIn.value; updateLivePreview(false); });
    reacTrigWrap.appendChild(reacIn);

    var ritChk = h('input', { type: 'checkbox' });
    ritChk.checked = !!cfg.rituale;
    ritChk.addEventListener('change', function () { cfg.rituale = ritChk.checked; updateLivePreview(true); });
    tempoSel.addEventListener('change', function () {
      cfg.tempoKey = tempoSel.value;
      reacTrigWrap.style.display = cfg.tempoKey === 'reazione' ? '' : 'none';
      updateLivePreview(true);
    });
    tempoCol.appendChild(tempoSel);
    tempoCol.appendChild(reacTrigWrap);
    tempoCol.appendChild(h('label', { class: 'sc-inline-check', style: 'margin-top:0.55rem;' }, [
      ritChk,
      h('span', { text: 'Lanciabile come Rituale (+1.5 pt)' })
    ]));
    rowTD.appendChild(tempoCol);

    var durCol = h('div');
    durCol.appendChild(h('label', { class: 'field-label', text: 'Durata' }));
    var durSel = h('select', { class: 'field' });
    DURATA_OPTS.forEach(function (doOpt) {
      var op = h('option', { value: doOpt.key, text: doOpt.label + ' (' + fmtPt(doOpt.cost) + ')' });
      if (cfg.durataKey === doOpt.key) op.selected = true;
      durSel.appendChild(op);
    });
    concChkRef = h('input', { type: 'checkbox' });
    concChkRef.checked = !!cfg.concentrazione && cfg.durataKey !== 'istantanea';
    concChkRef.disabled = cfg.durataKey === 'istantanea';
    concHintRef = h('span', {
      text: cfg.durataKey === 'istantanea' ? 'Concentrazione (-2 pt · richiede durata non istantanea)' : 'Richiede Concentrazione (-2 pt)'
    });
    concChkRef.addEventListener('change', function () {
      cfg.concentrazione = concChkRef.checked;
      updateLivePreview(true);
    });
    durSel.addEventListener('change', function () {
      cfg.durataKey = durSel.value;
      if (cfg.durataKey === 'istantanea') {
        cfg.concentrazione = false;
        concChkRef.checked = false;
        concChkRef.disabled = true;
        concHintRef.textContent = 'Concentrazione (-2 pt · richiede durata non istantanea)';
      } else {
        concChkRef.disabled = false;
        concHintRef.textContent = 'Richiede Concentrazione (-2 pt)';
      }
      updateLivePreview(true);
    });
    durCol.appendChild(durSel);
    durCol.appendChild(h('label', { class: 'sc-inline-check', style: 'margin-top:0.55rem;' }, [concChkRef, concHintRef]));
    rowTD.appendChild(durCol);
    s2.appendChild(rowTD);
    leftCol.appendChild(s2);

    /* Sezione 3: Gittata, Bersagli & Area d'Effetto (EVU automatico) */
    var s3 = makeSec('III', 'Gittata, Bersagli & Area (EVU)', 'Calcolo volumetrico automatico in Effective Volume Units');
    var rowGB = h('div', { class: 'sc-two-col' });

    var gitSel = h('select', { class: 'field' });
    GITTATA_OPTS.forEach(function (go) {
      var op = h('option', { value: go.key, text: go.label + ' (' + fmtPt(go.cost) + ')' });
      if (cfg.gittataKey === go.key) op.selected = true;
      gitSel.appendChild(op);
    });
    gitSel.addEventListener('change', function () { cfg.gittataKey = gitSel.value; updateLivePreview(true); });
    rowGB.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Gittata' }), gitSel]));

    var bersSel = h('select', { class: 'field' });
    BERSAGLI_BASE_OPTS.forEach(function (bo) {
      var op = h('option', { value: bo.key, text: bo.label + ' (' + fmtPt(bo.cost) + ')' });
      if (cfg.bersaglioKey === bo.key) op.selected = true;
      bersSel.appendChild(op);
    });
    bersSel.addEventListener('change', function () { cfg.bersaglioKey = bersSel.value; updateLivePreview(true); });
    rowGB.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Tipo Bersaglio' }), bersSel]));
    s3.appendChild(rowGB);

    var rowExSel = h('div', { class: 'sc-two-col', style: 'margin-top:0.75rem;' });
    var exclSel = h('select', { class: 'field' });
    ESCLUSIONI_OPTS.forEach(function (eo) {
      var op = h('option', { value: eo.key, text: eo.label + ' (' + fmtPt(eo.cost) + ')' });
      if (cfg.esclusioneKey === eo.key) op.selected = true;
      exclSel.appendChild(op);
    });
    exclDetailWrap = h('div', { style: cfg.esclusioneKey !== 'none' ? 'margin-top:0.45rem;' : 'display:none;margin-top:0.45rem;' });
    var exclDetIn = h('input', { type: 'text', class: 'field', placeholder: 'Specifica tipo (es. Non Morti, Costrutti, Piante…)', value: cfg.esclusioneDettaglio });
    exclDetIn.addEventListener('input', function () { cfg.esclusioneDettaglio = exclDetIn.value; updateLivePreview(false); });
    exclDetailWrap.appendChild(exclDetIn);
    exclSel.addEventListener('change', function () {
      cfg.esclusioneKey = exclSel.value;
      exclDetailWrap.style.display = cfg.esclusioneKey !== 'none' ? '' : 'none';
      updateLivePreview(true);
    });
    rowExSel.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Esclusioni Tipo Creatura' }), exclSel, exclDetailWrap]));

    var selTargetSel = h('select', { class: 'field' });
    SELETTIVI_OPTS.forEach(function (so) {
      var op = h('option', { value: so.key, text: so.label + ' (' + fmtPt(so.cost) + ')' });
      if (cfg.selettiviKey === so.key) op.selected = true;
      selTargetSel.appendChild(op);
    });
    selTargetSel.addEventListener('change', function () { cfg.selettiviKey = selTargetSel.value; updateLivePreview(true); });
    rowExSel.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Bersagli Selettivi' }), selTargetSel]));
    s3.appendChild(rowExSel);

    /* Area d'Effetto (Cubo, Cono, Cilindro, Sfera + 5..100 ft) */
    var areaBox = h('div', { class: 'sc-subpanel', style: 'margin-top:0.85rem;' });
    var areaGrid = h('div', { class: 'sc-three-col' });
    var shapeSel = h('select', { class: 'field' });
    AREA_FORME_OPTS.forEach(function (ao) {
      var op = h('option', { value: ao.key, text: ao.label });
      if (cfg.areaForma === ao.key) op.selected = true;
      shapeSel.appendChild(op);
    });

    var dimWrap = h('div', { style: cfg.areaForma !== 'none' ? '' : 'opacity:0.45;pointer-events:none;' });
    var dimSel = h('select', { class: 'field' });
    AREA_DIM_LIST.forEach(function (ft) {
      var op = h('option', { value: String(ft), text: ft + ' ft (' + (ft * 0.3).toFixed(1).replace('.0', '') + ' m)' });
      if (cfg.areaDim === ft) op.selected = true;
      dimSel.appendChild(op);
    });
    dimWrap.appendChild(h('label', { class: 'field-label', text: 'Dimensione (5–100 ft)' }));
    dimWrap.appendChild(dimSel);

    cylHeightWrap = h('div', { style: cfg.areaForma === 'cilindro' ? '' : 'display:none;' });
    var cylSel = h('select', { class: 'field' });
    AREA_DIM_LIST.forEach(function (ft) {
      var op = h('option', { value: String(ft), text: ft + ' ft altezza' });
      if (cfg.areaAltezza === ft) op.selected = true;
      cylSel.appendChild(op);
    });
    cylHeightWrap.appendChild(h('label', { class: 'field-label', text: 'Altezza Cilindro' }));
    cylHeightWrap.appendChild(cylSel);

    shapeSel.addEventListener('change', function () {
      cfg.areaForma = shapeSel.value;
      dimWrap.style.cssText = cfg.areaForma !== 'none' ? '' : 'opacity:0.45;pointer-events:none;';
      cylHeightWrap.style.display = cfg.areaForma === 'cilindro' ? '' : 'none';
      updateLivePreview(true);
    });
    dimSel.addEventListener('change', function () { cfg.areaDim = parseInt(dimSel.value, 10) || 15; updateLivePreview(true); });
    cylSel.addEventListener('change', function () { cfg.areaAltezza = parseInt(cylSel.value, 10) || 20; updateLivePreview(true); });

    areaGrid.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Forma Area d\'Effetto' }), shapeSel]));
    areaGrid.appendChild(dimWrap);
    areaGrid.appendChild(cylHeightWrap);
    areaBox.appendChild(areaGrid);
    areaBox.appendChild(evuReadoutEl);
    s3.appendChild(areaBox);
    leftCol.appendChild(s3);

    /* Sezione 4: Danni / Guarigione */
    var s4 = makeSec('IV', 'Danni o Guarigione', 'Calcolo media automatico (Bersaglio Singolo vs Area: C=1, 1=2 … 9=18)');
    var dmgModeRow = h('div', { class: 'sc-comp-toggles', style: 'margin-bottom:0.75rem;' });
    var dmgDetailsWrap = h('div', { style: cfg.dannoModo !== 'none' ? '' : 'display:none;' });
    var modeBtns = [];
    [
      { k: 'none', l: '✦ Nessun Danno/Cura (Utilità/Controllo)' },
      { k: 'damage', l: '⚔ Danni' },
      { k: 'heal', l: '💚 Guarigione' }
    ].forEach(function (m) {
      var b = h('button', {
        type: 'button',
        class: 'sc-toggle-chip' + (cfg.dannoModo === m.k ? ' is-on' : ''),
        text: m.l
      });
      b.addEventListener('click', function () {
        cfg.dannoModo = m.k;
        modeBtns.forEach(function (x) { x.el.classList.toggle('is-on', x.k === m.k); });
        dmgDetailsWrap.style.display = cfg.dannoModo !== 'none' ? '' : 'none';
        dmgTypeWrap.style.display = cfg.dannoModo === 'damage' ? '' : 'none';
        updateLivePreview(true);
      });
      modeBtns.push({ k: m.k, el: b });
      dmgModeRow.appendChild(b);
    });
    s4.appendChild(dmgModeRow);

    var diceGrid = h('div', { class: 'sc-four-col' });
    var numDiceIn = h('input', { type: 'number', class: 'field', min: '0', max: '40', step: '1', value: String(cfg.dadiNum) });
    numDiceIn.addEventListener('input', function () {
      cfg.dadiNum = Math.max(0, Math.min(40, parseInt(numDiceIn.value, 10) || 0));
      updateLivePreview(true);
    });
    var dieTypeSel = h('select', { class: 'field' });
    [4, 6, 8, 10, 12].forEach(function (ds) {
      var op = h('option', { value: String(ds), text: 'd' + ds + ' (media ' + ((ds + 1) / 2) + ')' });
      if (cfg.dadiTipo === ds) op.selected = true;
      dieTypeSel.appendChild(op);
    });
    dieTypeSel.addEventListener('change', function () { cfg.dadiTipo = parseInt(dieTypeSel.value, 10) || 8; updateLivePreview(true); });

    var dmgTypeWrap = h('div', { style: cfg.dannoModo === 'damage' ? '' : 'display:none;' });
    var dmgTypeSel = h('select', { class: 'field' });
    TIPI_DANNO.forEach(function (td) {
      var op = h('option', { value: td, text: td });
      if (cfg.tipoDanno === td) op.selected = true;
      dmgTypeSel.appendChild(op);
    });
    dmgTypeSel.addEventListener('change', function () { cfg.tipoDanno = dmgTypeSel.value; updateLivePreview(false); });
    dmgTypeWrap.appendChild(h('label', { class: 'field-label', text: 'Tipo Danno' }));
    dmgTypeWrap.appendChild(dmgTypeSel);

    var tsSel = h('select', { class: 'field' });
    TIRI_SALVEZZA.forEach(function (ts) {
      var op = h('option', { value: ts, text: ts });
      if (cfg.tiroSalvezza === ts) op.selected = true;
      tsSel.appendChild(op);
    });
    tsSel.addEventListener('change', function () { cfg.tiroSalvezza = tsSel.value; updateLivePreview(false); });

    diceGrid.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Numero Dadi' }), numDiceIn]));
    diceGrid.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Dado (d4–d12)' }), dieTypeSel]));
    diceGrid.appendChild(dmgTypeWrap);
    diceGrid.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Attacco / Tiro Salvezza' }), tsSel]));
    dmgDetailsWrap.appendChild(diceGrid);
    dmgDetailsWrap.appendChild(dmgReadoutEl);
    s4.appendChild(dmgDetailsWrap);
    leftCol.appendChild(s4);

    /* Sezione 5: Effetti Custom & Difetti (Flaws) */
    var s5 = makeSec('V', 'Effetti Secondari & Difetti (Flaws)', 'Preset cliccabili e costruttore di effetti liberi');
    s5.appendChild(h('label', { class: 'field-label', text: 'Preset Effetti Positivi (clicca per attivare/disattivare)' }));
    var fxGrid = h('div', { class: 'sc-preset-grid' });
    EFFETTI_PRESET.forEach(function (ep) {
      var on = cfg.effettiPreset.indexOf(ep.id) !== -1;
      var chip = h('button', {
        type: 'button',
        class: 'sc-preset-chip is-pos' + (on ? ' is-on' : '')
      }, [
        h('span', { text: ep.label }),
        h('b', { text: '+' + ep.cost })
      ]);
      chip.addEventListener('click', function () {
        var idx = cfg.effettiPreset.indexOf(ep.id);
        if (idx === -1) { cfg.effettiPreset.push(ep.id); chip.classList.add('is-on'); }
        else { cfg.effettiPreset.splice(idx, 1); chip.classList.remove('is-on'); }
        updateLivePreview(true);
      });
      fxGrid.appendChild(chip);
    });
    s5.appendChild(fxGrid);

    s5.appendChild(h('label', { class: 'field-label', style: 'margin-top:1rem;', text: 'Preset Difetti / Flaws (sconti punti — attenzione oltre 3 modificatori negativi)' }));
    var flawGrid = h('div', { class: 'sc-preset-grid' });
    DIFETTI_PRESET.forEach(function (dp) {
      var on = cfg.difettiPreset.indexOf(dp.id) !== -1;
      var chip = h('button', {
        type: 'button',
        class: 'sc-preset-chip is-neg' + (on ? ' is-on' : '')
      }, [
        h('span', { text: dp.label }),
        h('b', { text: String(dp.cost) })
      ]);
      chip.addEventListener('click', function () {
        var idx = cfg.difettiPreset.indexOf(dp.id);
        if (idx === -1) { cfg.difettiPreset.push(dp.id); chip.classList.add('is-on'); }
        else { cfg.difettiPreset.splice(idx, 1); chip.classList.remove('is-on'); }
        updateLivePreview(true);
      });
      flawGrid.appendChild(chip);
    });
    s5.appendChild(flawGrid);

    /* Effetti liberi custom */
    var customFxBox = h('div', { class: 'sc-subpanel', style: 'margin-top:1rem;' });
    customFxBox.appendChild(h('label', { class: 'field-label', text: 'Effetto Libero Personalizzato' }));
    var customAddRow = h('div', { class: 'sc-custom-fx-add' });
    var customTextIn = h('input', { type: 'text', class: 'field', placeholder: 'Descrivi l\'effetto custom (es. Evoca una barriera di specchi…)' });
    var customTierSel = h('select', { class: 'field' });
    CUSTOM_EFFECT_TIERS.forEach(function (ct) {
      customTierSel.appendChild(h('option', { value: ct.key, text: ct.label }));
    });
    var customAddBtn = h('button', { type: 'button', class: 'btn-gold', style: 'white-space:nowrap;', text: '+ Aggiungi' });
    var customListHost = h('div', { class: 'sc-custom-fx-list' });

    function paintCustomFxList() {
      customListHost.innerHTML = '';
      cfg.effettiCustom.forEach(function (ce, idx) {
        var tOpt = findOpt(CUSTOM_EFFECT_TIERS, ce.tierKey);
        var rowEl = h('div', { class: 'sc-custom-fx-item' }, [
          h('span', { class: 'sc-custom-fx-txt', text: ce.text }),
          h('span', { class: 'sc-custom-fx-cost', text: tOpt.label }),
          h('button', {
            type: 'button',
            class: 'btn-blood',
            style: 'padding:0.15rem 0.5rem;font-size:11px;',
            text: '✕',
            onclick: function () {
              cfg.effettiCustom.splice(idx, 1);
              paintCustomFxList();
              updateLivePreview(true);
            }
          })
        ]);
        customListHost.appendChild(rowEl);
      });
    }

    customAddBtn.addEventListener('click', function () {
      var t = customTextIn.value.trim();
      if (!t) { toast('Scrivi una descrizione per l\'effetto custom.', 'err'); return; }
      cfg.effettiCustom.push({ text: t, tierKey: customTierSel.value });
      customTextIn.value = '';
      paintCustomFxList();
      updateLivePreview(true);
    });
    customTextIn.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); customAddBtn.click(); }
    });
    customAddRow.appendChild(customTextIn);
    customAddRow.appendChild(customTierSel);
    customAddRow.appendChild(customAddBtn);
    customFxBox.appendChild(customAddRow);
    customFxBox.appendChild(customListHost);
    paintCustomFxList();
    s5.appendChild(customFxBox);
    leftCol.appendChild(s5);

    /* Sezione 6: Classi, Descrizione Narrativa & Ai Livelli Superiori */
    var s6 = makeSec('VI', 'Classi & Pergamena Descrittiva', 'Rifinisci il testo narrativo e le classi incantatrici');
    s6.appendChild(h('label', { class: 'field-label', text: 'Classi che possono lanciare l\'incantesimo' }));
    var clGrid = h('div', { class: 'sc-comp-toggles', style: 'margin-bottom:0.85rem;' });
    CLASSI_DND.forEach(function (cl) {
      var on = cfg.classi.indexOf(cl) !== -1;
      var cb = h('button', { type: 'button', class: 'sc-toggle-chip is-sm' + (on ? ' is-on' : ''), text: cl });
      cb.addEventListener('click', function () {
        var idx = cfg.classi.indexOf(cl);
        if (idx === -1) { cfg.classi.push(cl); cb.classList.add('is-on'); }
        else { cfg.classi.splice(idx, 1); cb.classList.remove('is-on'); }
        updateLivePreview(false);
      });
      clGrid.appendChild(cb);
    });
    s6.appendChild(clGrid);

    var descHead = h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:0.5rem;margin-bottom:0.35rem;flex-wrap:wrap;' });
    descHead.appendChild(h('label', { class: 'field-label', style: 'margin:0;', text: 'Descrizione completa (se vuota viene generata dai parametri)' }));
    var genDescBtn = h('button', {
      type: 'button',
      class: 'btn-dark',
      style: 'font-size:11px;padding:0.25rem 0.65rem;',
      text: '✨ Inserisci riepilogo meccanico',
      onclick: function () {
        var summary = buildMechanicalSummary(computePointBuy(cfg));
        cfg.descrizione = cfg.descrizione.trim() ? (cfg.descrizione.trim() + '\n\n' + summary) : summary;
        descTa.value = cfg.descrizione;
        updateLivePreview(false);
      }
    });
    descHead.appendChild(genDescBtn);
    s6.appendChild(descHead);

    var descTa = h('textarea', {
      class: 'field',
      rows: '5',
      style: 'resize:vertical;',
      placeholder: 'Descrivi l\'effetto visivo, narrativo e meccanico dell\'incantesimo…'
    });
    descTa.value = cfg.descrizione;
    descTa.addEventListener('input', function () { cfg.descrizione = descTa.value; updateLivePreview(false); });
    s6.appendChild(descTa);

    var higherTa = h('textarea', {
      class: 'field',
      rows: '2',
      style: 'resize:vertical;',
      placeholder: 'Opzionale: es. Quando lanci questo incantesimo con uno slot di livello superiore, i danni aumentano di 1d8 per ogni slot…'
    });
    higherTa.value = cfg.altiLivelli;
    higherTa.addEventListener('input', function () { cfg.altiLivelli = higherTa.value; updateLivePreview(false); });
    s6.appendChild(h('div', { style: 'margin-top:0.75rem;' }, [
      h('label', { class: 'field-label', text: 'Ai Livelli Superiori (opzionale)' }),
      higherTa
    ]));
    leftCol.appendChild(s6);

    /* ---------- RITUALE DI CONSACRAZIONE E SALVATAGGIO ---------- */
    var savingInFlight = false;
    forgeBtn.addEventListener('click', function () {
      if (savingInFlight) return;
      if (!cfg.nome || !cfg.nome.trim()) {
        toast('Dai un nome al tuo incantesimo prima di consacrarlo.', 'err');
        nameIn.focus();
        return;
      }
      if (!cfg.componenti.length) {
        toast('Seleziona almeno una componente (V, S o M).', 'err');
        return;
      }
      if (!editingExisting && !isDmUser() && getUserUses() <= 0) {
        toast('Non hai utilizzi disponibili — Richiedi al Master.', 'err');
        return;
      }
      var calc = computePointBuy(cfg);
      if (calc.overBudget) {
        var overDiff = Math.round((calc.pointsUsed - calc.budget) * 100) / 100;
        if (!confirm('Attenzione: l\'incantesimo sfora il budget di +' + overDiff + ' punti (' + calc.pointsUsed + '/' + calc.budget + ' pt).\nVuoi inviarlo comunque al Master con segnalazione di sforamento?')) {
          return;
        }
      }

      savingInFlight = true;
      forgeBtn.disabled = true;
      var record = forgeConfigToSpellRecord(calc, editingExisting);
      if (!editingExisting) record.stato = 'In attesa';

      function persistToFirebase(doneCb) {
        _sc.customSpells[record.id] = record;
        safeLsSet(LS_SPELLS_CACHE, JSON.stringify(_sc.customSpells));
        if (!editingExisting) {
          _sc.forgeDraft = defaultForgeConfig();
          safeLsRemove(LS_DRAFT_KEY);
        }
        if (typeof _db !== 'undefined' && _db) {
          try {
            _db.ref('customSpells/' + record.id).set(record, function (err) {
              doneCb(err);
            });
          } catch (e) { doneCb(e); }
        } else {
          doneCb(null);
        }
      }

      function afterSave(err) {
        if (err) {
          savingInFlight = false;
          forgeBtn.disabled = false;
          toast('Errore salvataggio Firebase: ' + (err.message || err), 'err');
          return;
        }
        var delay = prefersReducedMotion() ? 220 : 1450;
        previewStage.classList.add('is-consecrating');
        setTimeout(function () {
          state.scForgeOpen = false;
          _sc.editingCustomId = null;
          _sc.highlightSpellId = record.id;
          state.scSubTab = 'creati';
          toast(editingExisting ? 'Incantesimo aggiornato.' : '⚜ Incantesimo Consacrato — Inviato al Master!');
          if (typeof renderMain === 'function') renderMain();
        }, delay);
      }

      if (!editingExisting && !isDmUser()) {
        consumeOnePlayerUse(function (useErr) {
          if (useErr) {
            savingInFlight = false;
            forgeBtn.disabled = false;
            toast(useErr.message || 'Impossibile scalare utilizzo.', 'err');
            return;
          }
          persistToFirebase(afterSave);
        });
      } else {
        persistToFirebase(afterSave);
      }
    });

    cols.appendChild(leftCol);
    cols.appendChild(rightCol);
    page.appendChild(cols);

    updateLivePreview(false);
    return page;
  }

  /* ============================================================
     PANNELLO MASTER — PERMESSI & UTILIZZI (Schede PG + Inc. Creati)
     Legge dinamicamente in tempo reale tutti gli account da Firebase
     `users/` (incluso Matteo1 e qualsiasi futuro PG), facendo merge
     case-insensitive tramite `_schedaUserKey()` con `schedePG/` e
     `spellcraftPermissions/`.
     ============================================================ */
  function isReservedOrBlockedName(rawName) {
    if (!rawName) return true;
    var s = String(rawName).trim();
    if (!s || s === '_v2' || s === 'chars' || s === 'companions' || s === '_guest') return true;
    try {
      if (typeof _isBlockedUser === 'function' && _isBlockedUser(s)) return true;
    } catch (e) {}
    return false;
  }

  function isAdminAccountName(rawName) {
    var rl = String(rawName || '').trim().toLowerCase();
    if (!rl) return false;
    /* Solo 'Matteo' è l'account Admin (AUTHORIZED_ADMINS); 'Matteo1' è un account PG distinto */
    if (rl === 'matteo') return true;
    try {
      if (typeof AUTHORIZED_ADMINS !== 'undefined' && Array.isArray(AUTHORIZED_ADMINS)) {
        for (var i = 0; i < AUTHORIZED_ADMINS.length; i++) {
          if (String(AUTHORIZED_ADMINS[i] || '').trim().toLowerCase() === rl) return true;
        }
      }
    } catch (e) {}
    return false;
  }

  function collectKnownPlayerAccounts(extraList) {
    var map = {};

    function upsertAccount(rawName, meta) {
      if (isReservedOrBlockedName(rawName)) return;
      var s = String(rawName).trim();
      if (isAdminAccountName(s)) return;
      var canonical = baseUserKey(s);
      if (!canonical) return;
      var normLow = canonical.toLowerCase();
      var info = meta || {};

      if (!map[normLow]) {
        map[normLow] = {
          key: canonical,
          display: (info.fromUsers && s.toLowerCase() === normLow) ? s : canonical,
          aliases: [],
          isCoDm: !!info.isCoDm,
          isPending: !!info.isPending,
          fromUsers: !!info.fromUsers
        };
      } else {
        var cur = map[normLow];
        if (info.fromUsers) {
          cur.fromUsers = true;
          /* Se l'username in users/ coincide (case-insensitive) con la chiave canonica, usa il suo casing reale */
          if (s.toLowerCase() === normLow) cur.display = s;
        }
        if (info.isCoDm) cur.isCoDm = true;
        if (info.isPending) cur.isPending = true;
      }

      var entry = map[normLow];
      if (s.toLowerCase() !== entry.display.toLowerCase() && entry.aliases.indexOf(s) === -1) {
        entry.aliases.push(s);
      }
    }

    /* 1. Sorgente primaria: Firebase `users/` in tempo reale (_sc.users + _remoteUsers) */
    var combinedUsers = {};
    if (typeof _remoteUsers !== 'undefined' && _remoteUsers && typeof _remoteUsers === 'object') {
      Object.keys(_remoteUsers).forEach(function (k) { combinedUsers[k] = _remoteUsers[k]; });
    }
    if (_sc.users && typeof _sc.users === 'object') {
      Object.keys(_sc.users).forEach(function (k) { combinedUsers[k] = _sc.users[k]; });
    }
    Object.keys(combinedUsers).forEach(function (uk) {
      var ru = combinedUsers[uk] || {};
      var uname = String(ru.username || uk).trim();
      if (!uname || isAdminAccountName(uk) || isAdminAccountName(uname)) return;
      var hasCoDm = !!(
        ru.dmPriv ||
        (_sc.authorizedDMs && (_sc.authorizedDMs[uk] || _sc.authorizedDMs[uname])) ||
        (typeof _authorizedDMs !== 'undefined' && _authorizedDMs && (_authorizedDMs[uk] || _authorizedDMs[uname]))
      );
      var isPending = (ru.approved === false || ru.pendingApproval === true);
      upsertAccount(uname, { fromUsers: true, isCoDm: hasCoDm, isPending: isPending });
    });

    /* 2. Merge con le chiavi di `schedePG/` (live, state.schedePGAll, backup locale ed extraList) */
    Object.keys(_sc.schedeKeys || {}).forEach(function (u) { upsertAccount(u); });
    if (typeof state !== 'undefined' && state && state.schedePGAll && typeof state.schedePGAll === 'object') {
      Object.keys(state.schedePGAll).forEach(function (u) { upsertAccount(u); });
    } else {
      var rawBk = safeLsGet('mercante_schedePG_backup');
      if (rawBk) {
        try {
          var parsedBk = JSON.parse(rawBk);
          if (parsedBk && typeof parsedBk === 'object') {
            Object.keys(parsedBk).forEach(function (u) { upsertAccount(u); });
          }
        } catch (e) {}
      }
    }
    (extraList || []).forEach(function (u) { upsertAccount(u); });

    /* 3. Merge con `spellcraftPermissions/` e autori in `customSpells/` */
    Object.keys(_sc.permissions || {}).forEach(function (u) { upsertAccount(u); });
    Object.keys(_sc.customSpells || {}).forEach(function (id) {
      var sp = _sc.customSpells[id];
      if (sp && (sp.creatoDa || sp.creatoDaKey)) upsertAccount(sp.creatoDa || sp.creatoDaKey);
    });

    return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) {
      return a.display.localeCompare(b.display, 'it', { sensitivity: 'base' });
    });
  }

  function scBuildDmPermissionsPanel(extraUsernames) {
    if (!isDmUser()) return null;
    scEnsureListeners();
    var box = h('div', { class: 'sc-dm-perms-panel panel-glass' });

    var head = h('div', { class: 'sc-dm-perms-head' });
    var subEl = h('div', { class: 'sc-dm-perms-sub', text: 'Concedi o revoca utilizzi della Forgia per ciascun giocatore (sincronizzato su Firebase)' });
    var titlePart = h('div', { class: 'sc-dm-perms-title-wrap' }, [
      h('span', { class: 'sc-dm-perms-ico', text: '⚜' }),
      h('div', null, [
        h('div', { class: 'sc-dm-perms-title', text: 'Privilegi Forgia degli Incantesimi — Utilizzi Giocatori' }),
        subEl
      ])
    ]);
    var toggleBtn = h('button', {
      type: 'button',
      class: 'btn-dark',
      style: 'font-size:11px;padding:0.3rem 0.75rem;',
      text: _sc.dmPermsOpen ? 'Comprimi ▴' : 'Gestisci ▾'
    });
    head.appendChild(titlePart);
    head.appendChild(toggleBtn);
    box.appendChild(head);

    var body = h('div', {
      class: 'sc-dm-perms-body',
      style: _sc.dmPermsOpen ? '' : 'display:none;'
    });

    toggleBtn.addEventListener('click', function () {
      _sc.dmPermsOpen = !_sc.dmPermsOpen;
      safeLsSet(LS_DM_PANEL_OPEN, _sc.dmPermsOpen ? '1' : '0');
      body.style.display = _sc.dmPermsOpen ? '' : 'none';
      toggleBtn.textContent = _sc.dmPermsOpen ? 'Comprimi ▴' : 'Gestisci ▾';
    });

    var grid = h('div', { class: 'sc-dm-perms-grid' });

    var lastRosterSig = '';

    function paintPlayers() {
      var players = collectKnownPlayerAccounts(extraUsernames);
      var nextRosterSig = players.map(function (p) {
        return p.key + ':' + p.display + ':' + (p.isCoDm ? 1 : 0) + ':' + (p.isPending ? 1 : 0);
      }).join('|');

      subEl.textContent = players.length + (players.length === 1 ? ' account PG rilevato' : ' account PG rilevati') +
        ' · Concedi o revoca utilizzi della Forgia (sincronizzato in tempo reale su Firebase)';

      /* Se l'elenco account/ruoli non è cambiato, aggiorna solo i valori numerici senza ricreare il DOM */
      if (nextRosterSig === lastRosterSig && grid.children.length > 0) {
        syncLivePermBadges();
        return;
      }
      lastRosterSig = nextRosterSig;

      var activeEl = document.activeElement;
      var focusedUserKey = (activeEl && grid.contains(activeEl) && activeEl.getAttribute)
        ? activeEl.getAttribute('data-sc-perm-user')
        : null;
      var focusedDraftVal = focusedUserKey ? activeEl.value : null;

      grid.innerHTML = '';
      if (!players.length) {
        grid.appendChild(h('div', { class: 'sc-mini-hint', text: 'Caricamento account da Firebase in corso o nessun PG registrato…' }));
        return;
      }

      players.forEach(function (pl) {
        var row = h('div', { class: 'sc-dm-perm-card' + (pl.isCoDm ? ' is-codm' : '') });
        var roleBadge = pl.isCoDm
          ? h('span', {
              class: 'sc-dm-role-tag is-codm',
              title: 'Co-Master attivo (ha già accesso Master illimitato finché dmPriv è attivo)',
              text: '⚔ DM'
            })
          : (pl.isPending
            ? h('span', { class: 'sc-dm-role-tag is-pending', title: 'Account in attesa di approvazione', text: '⏳ Attesa' })
            : h('span', { class: 'sc-dm-role-tag is-pg', text: '🛡 PG' }));

        var info = h('div', { class: 'sc-dm-perm-user' }, [
          h('div', { class: 'sc-dm-perm-name-row' }, [
            h('span', { class: 'sc-dm-perm-name', text: pl.display }),
            roleBadge
          ]),
          pl.key !== pl.display ? h('small', { text: 'chiave: ' + pl.key }) : null
        ]);

        var ctrls = h('div', { class: 'sc-dm-perm-ctrls' });
        var curVal = (focusedUserKey && focusedUserKey === pl.key && focusedDraftVal != null)
          ? focusedDraftVal
          : String(getUserUses(pl.key));
        var numIn = h('input', {
          type: 'number',
          min: '0',
          max: '999',
          class: 'field sc-dm-perm-input',
          'data-sc-perm-user': pl.key,
          value: curVal
        });
        var minusB = h('button', {
          type: 'button',
          class: 'btn-dark sc-dm-step-btn',
          text: '−1',
          title: 'Riduci di 1 utilizzo per ' + pl.display,
          onclick: function () {
            var next = Math.max(0, getUserUses(pl.key) - 1);
            numIn.value = String(next);
            setUserUses(pl.key, next);
          }
        });
        var plusB = h('button', {
          type: 'button',
          class: 'btn-gold sc-dm-step-btn',
          text: '+1',
          title: 'Aggiungi 1 utilizzo per ' + pl.display,
          onclick: function () {
            var next = Math.min(999, getUserUses(pl.key) + 1);
            numIn.value = String(next);
            setUserUses(pl.key, next);
          }
        });
        numIn.addEventListener('change', function () {
          var next = Math.max(0, Math.min(999, parseInt(numIn.value, 10) || 0));
          numIn.value = String(next);
          setUserUses(pl.key, next);
        });
        ctrls.appendChild(minusB);
        ctrls.appendChild(numIn);
        ctrls.appendChild(plusB);
        row.appendChild(info);
        row.appendChild(ctrls);
        grid.appendChild(row);

        if (focusedUserKey && focusedUserKey === pl.key) {
          try { numIn.focus(); } catch (e) {}
        }
      });
    }

    box._scRepaintPlayers = paintPlayers;
    paintPlayers();
    body.appendChild(grid);

    /* Riga rapida per aggiungere utilizzi a un username non ancora in elenco */
    var quickAdd = h('div', { class: 'sc-dm-quick-add' });
    var qUserIn = h('input', { type: 'text', class: 'field', placeholder: 'Altro username giocatore…', style: 'max-width:220px;' });
    var qAddBtn = h('button', {
      type: 'button',
      class: 'btn-dark',
      style: 'font-size:12px;padding:0.38rem 0.8rem;',
      text: '+ Concedi 1 utilizzo',
      onclick: function () {
        var u = qUserIn.value.trim();
        if (!u) return;
        var k = baseUserKey(u);
        setUserUses(k, getUserUses(k) + 1);
        qUserIn.value = '';
        paintPlayers();
      }
    });
    quickAdd.appendChild(qUserIn);
    quickAdd.appendChild(qAddBtn);
    body.appendChild(quickAdd);
    box.appendChild(body);
    return box;
  }

  /* ============================================================
     ELENCO "INCANTESIMI CREATI" (Firebase customSpells/)
     Stati: In attesa / Approvato / Rifiutato
     ============================================================ */
  function normStatus(st) {
    var low = String(st || '').trim().toLowerCase();
    if (low === 'approvato' || low === 'approved') return 'Approvato';
    if (low === 'rifiutato' || low === 'rejected') return 'Rifiutato';
    return 'In attesa';
  }

  function allCustomSpellsList() {
    loadLocalCacheOnce();
    var out = [];
    Object.keys(_sc.customSpells || {}).forEach(function (id) {
      var raw = _sc.customSpells[id];
      if (!raw || typeof raw !== 'object') return;
      var copy = Object.assign({}, raw, { id: id, stato: normStatus(raw.stato) });
      out.push(copy);
    });
    out.sort(function (a, b) {
      return (Number(b.updatedAt || b.createdAt || 0) - Number(a.updatedAt || a.createdAt || 0));
    });
    return out;
  }

  function visibleCustomSpellsForCurrentUser() {
    var D = isDmUser();
    var myKey = baseUserKey().toLowerCase();
    return allCustomSpellsList().filter(function (sp) {
      if (D) return true;
      var ownerKey = baseUserKey(sp.creatoDaKey || sp.creatoDa || '').toLowerCase();
      if (myKey && ownerKey === myKey) return true;
      return sp.stato === 'Approvato';
    });
  }

  function scGetApprovedCatalogSpells() {
    scEnsureListeners();
    var D = isDmUser();
    var myKey = baseUserKey().toLowerCase();
    return allCustomSpellsList().filter(function (sp) {
      if (sp.stato !== 'Approvato') return false;
      if (D) return true;
      /* Gli incantesimi approvati diventano visibili e utilizzabili dal giocatore */
      var ownerKey = baseUserKey(sp.creatoDaKey || sp.creatoDa || '').toLowerCase();
      return !sp.privatoGiocatore || (myKey && ownerKey === myKey);
    }).map(function (sp) {
      return Object.assign({}, sp, { _isCustomApproved: true, _customId: sp.id });
    });
  }

  function pendingSpellsCount() {
    var D = isDmUser();
    var myKey = baseUserKey().toLowerCase();
    return allCustomSpellsList().filter(function (sp) {
      if (sp.stato !== 'In attesa') return false;
      if (D) return true;
      return myKey && baseUserKey(sp.creatoDaKey || sp.creatoDa || '').toLowerCase() === myKey;
    }).length;
  }

  /* Barra superiore dentro Compendio -> Incantesimi per commutare Catalogo / Incantesimi Creati */
  function scBuildIncantesimiTopBar() {
    scEnsureListeners();
    var pend = pendingSpellsCount();
    var createdCount = visibleCustomSpellsForCurrentUser().length;
    var curTab = (typeof state !== 'undefined' && state && state.scSubTab === 'creati') ? 'creati' : 'catalogo';

    var wrap = h('div', { class: 'container-main sc-subnav-bar' });
    var tabs = h('div', { class: 'sc-subnav-tabs' });

    var btnCat = h('button', {
      type: 'button',
      class: 'sc-subnav-tab' + (curTab === 'catalogo' ? ' is-active' : ''),
      onclick: function () {
        if (state.scSubTab !== 'creati' && !state.scForgeOpen) return;
        state.scSubTab = 'catalogo';
        state.scForgeOpen = false;
        if (typeof renderMain === 'function') renderMain();
      }
    }, [h('span', { text: '✨ Catalogo Incantesimi' })]);

    var pendHost = h('span', { 'data-sc-pending-host': '1' }, [
      pend > 0 ? h('span', { class: 'sc-subnav-pending', text: pend + ' in attesa' }) : null
    ]);
    var btnCreated = h('button', {
      type: 'button',
      class: 'sc-subnav-tab' + (curTab === 'creati' ? ' is-active' : ''),
      onclick: function () {
        if (state.scSubTab === 'creati' && !state.scForgeOpen) return;
        state.scSubTab = 'creati';
        state.scForgeOpen = false;
        if (typeof renderMain === 'function') renderMain();
      }
    }, [
      h('span', { text: '🔮 Incantesimi Creati' }),
      h('span', { class: 'sc-subnav-count', 'data-sc-created-count': '1', text: String(createdCount) }),
      pendHost
    ]);

    tabs.appendChild(btnCat);
    tabs.appendChild(btnCreated);
    wrap.appendChild(tabs);
    return wrap;
  }

  function scShouldOverrideIncantesimi() {
    if (typeof state === 'undefined' || !state) return false;
    return !!(state.scForgeOpen || state.scSubTab === 'creati');
  }

  function scRenderIncantesimiOverride() {
    if (state.scForgeOpen) return renderForgeScreen();
    var frag = h('div');
    frag.appendChild(scBuildIncantesimiTopBar());
    frag.appendChild(buildCreatedSpellsContent(false));
    return frag;
  }

  function scRenderCreatedSpellsPage() {
    scEnsureListeners();
    if (typeof state !== 'undefined' && state && state.scForgeOpen) return renderForgeScreen();
    var page = h('div');
    var hdr = h('div', { class: 'container-main', style: 'padding-top:1.5rem;' });
    hdr.appendChild(h('div', {
      class: 'rs-back',
      text: '← Compendio',
      onclick: function () {
        if (typeof window.rsGo === 'function') window.rsGo('cat_compendio');
        else { state.section = 'incantesimi'; state.scSubTab = 'catalogo'; renderMain(); }
      }
    }));
    page.appendChild(hdr);
    page.appendChild(buildCreatedSpellsContent(true));
    return page;
  }

  function updateCustomSpellFields(spellId, patch, cb) {
    var cur = _sc.customSpells[spellId];
    if (!cur) return;
    var updated = Object.assign({}, cur, patch, { updatedAt: Date.now() });
    _sc.customSpells[spellId] = updated;
    _sc.lastSpellsSig = computeCustomSpellsSig(_sc.customSpells);
    safeLsSet(LS_SPELLS_CACHE, JSON.stringify(_sc.customSpells));
    syncSubnavBadges();
    if (typeof _db !== 'undefined' && _db) {
      try {
        _db.ref('customSpells/' + spellId).update(Object.assign({}, patch, { updatedAt: updated.updatedAt }), function (err) {
          if (cb) cb(err);
        });
      } catch (e) { if (cb) cb(e); }
    } else if (cb) {
      cb(null);
    }
  }

  function deleteCustomSpell(spellId) {
    if (!spellId) return;
    delete _sc.customSpells[spellId];
    _sc.lastSpellsSig = computeCustomSpellsSig(_sc.customSpells);
    safeLsSet(LS_SPELLS_CACHE, JSON.stringify(_sc.customSpells));
    syncSubnavBadges();
    if (typeof _db !== 'undefined' && _db) {
      try { _db.ref('customSpells/' + spellId).remove(); } catch (e) {}
    }
    var createdHost = document.getElementById('sc-created-results-host');
    if (createdHost && typeof createdHost._scRepaint === 'function') createdHost._scRepaint();
    else if (typeof renderMain === 'function') renderMain();
  }

  /* Modale Master per rifiutare (con nota opzionale e rimborso utilizzo) o modificare rapido */
  function openRejectModal(sp) {
    if (!isDmUser() || !sp) return;
    var bg = h('div', { class: 'sc-modal-backdrop' });
    bg.addEventListener('mousedown', function (e) { if (e.target === bg) bg.remove(); });
    var m = h('div', { class: 'sc-modal-panel' });
    m.appendChild(h('h3', { class: 'sc-modal-title', text: 'Rifiuta "' + (sp.nome || 'Incantesimo') + '"' }));
    var noteTa = h('textarea', { class: 'field', rows: '3', placeholder: 'Motivazione o indicazioni per il giocatore (opzionale)…' });
    noteTa.value = sp.notaMaster || '';
    var refundChk = h('input', { type: 'checkbox' });
    refundChk.checked = true;
    m.appendChild(h('label', { class: 'field-label', text: 'Nota del Master' }));
    m.appendChild(noteTa);
    if (sp.creatoDaKey || sp.creatoDa) {
      m.appendChild(h('label', { class: 'sc-inline-check', style: 'margin-top:0.75rem;' }, [
        refundChk,
        h('span', { text: 'Rimborsa +1 utilizzo della Forgia a ' + (sp.creatoDa || sp.creatoDaKey) })
      ]));
    }
    var btns = h('div', { class: 'sc-modal-btns' });
    btns.appendChild(h('button', { type: 'button', class: 'btn-dark', text: 'Annulla', onclick: function () { bg.remove(); } }));
    btns.appendChild(h('button', {
      type: 'button',
      class: 'btn-blood',
      text: '✕ Conferma Rifiuto',
      onclick: function () {
        updateCustomSpellFields(sp.id, { stato: 'Rifiutato', notaMaster: noteTa.value.trim() }, function () {
          if (refundChk.checked && (sp.creatoDaKey || sp.creatoDa)) {
            var uk = baseUserKey(sp.creatoDaKey || sp.creatoDa);
            setUserUses(uk, getUserUses(uk) + 1);
          }
          bg.remove();
          toast('Incantesimo rifiutato' + (refundChk.checked ? ' (utilizzo rimborsato).' : '.'));
          var createdHost = document.getElementById('sc-created-results-host');
          if (createdHost && typeof createdHost._scRepaint === 'function') createdHost._scRepaint();
          else if (typeof renderMain === 'function') renderMain();
        });
      }
    }));
    m.appendChild(btns);
    bg.appendChild(m);
    document.body.appendChild(bg);
  }

  function openMasterQuickEditModal(sp) {
    if (!isDmUser() || !sp) return;
    var bg = h('div', { class: 'sc-modal-backdrop' });
    bg.addEventListener('mousedown', function (e) { if (e.target === bg) bg.remove(); });
    var m = h('div', { class: 'sc-modal-panel is-wide' });
    var topRow = h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;margin-bottom:0.75rem;' });
    topRow.appendChild(h('h3', { class: 'sc-modal-title', style: 'margin:0;', text: '✎ Modifica Incantesimo Creato' }));
    topRow.appendChild(h('button', {
      type: 'button',
      class: 'btn-dark',
      style: 'font-size:12px;padding:0.35rem 0.75rem;',
      text: '⚙ Apri nella Forgia Point-Buy',
      onclick: function () {
        bg.remove();
        openForgeWithPortal(sp);
      }
    }));
    m.appendChild(topRow);

    var draft = {
      nome: sp.nome || '',
      livello: Number(sp.livello) || 0,
      scuola: sp.scuola || 'Invocazione',
      img: sp.img || '',
      tempoDiLancio: sp.tempoDiLancio || '',
      gittata: sp.gittata || '',
      durata: sp.durata || '',
      valMateria: sp.valMateria || '',
      descrizione: sp.descrizione || '',
      altiLivelli: sp.altiLivelli || '',
      stato: normStatus(sp.stato),
      notaMaster: sp.notaMaster || ''
    };

    var nIn = h('input', { type: 'text', class: 'field', value: draft.nome });
    nIn.oninput = function () { draft.nome = nIn.value; };
    m.appendChild(h('div', { style: 'margin-bottom:0.65rem;' }, [h('label', { class: 'field-label', text: 'Nome' }), nIn]));

    var r1 = h('div', { class: 'sc-three-col', style: 'margin-bottom:0.65rem;' });
    var lvS = h('select', { class: 'field' });
    for (var i = 0; i <= 9; i++) {
      var o = h('option', { value: String(i), text: i === 0 ? 'Trucchetto (0)' : ('Livello ' + i) });
      if (draft.livello === i) o.selected = true;
      lvS.appendChild(o);
    }
    lvS.onchange = function () { draft.livello = Number(lvS.value) || 0; };

    var scS = h('select', { class: 'field' });
    var pickerRef = null;
    SCUOLE_LIST.forEach(function (sn) {
      var o2 = h('option', { value: sn, text: sn });
      if (draft.scuola === sn) o2.selected = true;
      scS.appendChild(o2);
    });
    scS.onchange = function () { draft.scuola = scS.value; if (pickerRef) pickerRef.refreshFallback(); };

    var stS = h('select', { class: 'field' });
    ['In attesa', 'Approvato', 'Rifiutato'].forEach(function (st) {
      var o3 = h('option', { value: st, text: st });
      if (draft.stato === st) o3.selected = true;
      stS.appendChild(o3);
    });
    stS.onchange = function () { draft.stato = stS.value; };

    r1.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Livello' }), lvS]));
    r1.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Scuola' }), scS]));
    r1.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Stato' }), stS]));
    m.appendChild(r1);

    pickerRef = scBuildImagePicker(draft.img, function () { return draft.scuola; }, function (v) { draft.img = v || ''; });
    m.appendChild(pickerRef.el);

    var r2 = h('div', { class: 'sc-three-col', style: 'margin:0.65rem 0;' });
    var tIn = h('input', { type: 'text', class: 'field', value: draft.tempoDiLancio });
    tIn.oninput = function () { draft.tempoDiLancio = tIn.value; };
    var gIn = h('input', { type: 'text', class: 'field', value: draft.gittata });
    gIn.oninput = function () { draft.gittata = gIn.value; };
    var dIn = h('input', { type: 'text', class: 'field', value: draft.durata });
    dIn.oninput = function () { draft.durata = dIn.value; };
    r2.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Tempo di Lancio' }), tIn]));
    r2.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Gittata' }), gIn]));
    r2.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Durata' }), dIn]));
    m.appendChild(r2);

    var descIn = h('textarea', { class: 'field', rows: '4', style: 'resize:vertical;' });
    descIn.value = draft.descrizione;
    descIn.oninput = function () { draft.descrizione = descIn.value; };
    m.appendChild(h('div', { style: 'margin-bottom:0.65rem;' }, [h('label', { class: 'field-label', text: 'Descrizione' }), descIn]));

    var alIn = h('textarea', { class: 'field', rows: '2', style: 'resize:vertical;' });
    alIn.value = draft.altiLivelli;
    alIn.oninput = function () { draft.altiLivelli = alIn.value; };
    m.appendChild(h('div', { style: 'margin-bottom:0.65rem;' }, [h('label', { class: 'field-label', text: 'Ai Livelli Superiori' }), alIn]));

    var noteIn = h('input', { type: 'text', class: 'field', placeholder: 'Nota visibile al giocatore (opzionale)…', value: draft.notaMaster });
    noteIn.oninput = function () { draft.notaMaster = noteIn.value; };
    m.appendChild(h('div', { style: 'margin-bottom:0.75rem;' }, [h('label', { class: 'field-label', text: 'Nota del Master' }), noteIn]));

    var btns = h('div', { class: 'sc-modal-btns' });
    btns.appendChild(h('button', { type: 'button', class: 'btn-dark', text: 'Annulla', onclick: function () { bg.remove(); } }));
    btns.appendChild(h('button', {
      type: 'button',
      class: 'btn-gold',
      text: 'Salva Modifiche',
      onclick: function () {
        if (!draft.nome.trim()) { toast('Il nome è obbligatorio.', 'err'); return; }
        updateCustomSpellFields(sp.id, draft, function () {
          bg.remove();
          toast('Incantesimo aggiornato dal Master.');
          var createdHost = document.getElementById('sc-created-results-host');
          if (createdHost && typeof createdHost._scRepaint === 'function') createdHost._scRepaint();
          else if (typeof window.updateIncantesimiGrid === 'function' && document.getElementById('incantesimi-grid-host')) window.updateIncantesimiGrid();
          else if (typeof renderMain === 'function') renderMain();
        });
      }
    }));
    m.appendChild(btns);
    bg.appendChild(m);
    document.body.appendChild(bg);
  }

  /* Permette al giocatore di aggiungere un incantesimo approvato direttamente alla propria Scheda PG 5e */
  function openAddToSheetModal(sp) {
    if (!sp || !sp.nome) return;
    function showPicker() {
      var list = (typeof state !== 'undefined' && state && Array.isArray(state.schedeList)) ? state.schedeList : [];
      var dndSheets = list.filter(function (ch) {
        var t = (typeof _resolveSchedaTipo === 'function') ? _resolveSchedaTipo(ch) : (ch.schedaTipo || 'normale');
        return t === 'normale' || t === 'brancalonia' || t === 'onepiece';
      });
      if (!dndSheets.length) {
        toast('Incantesimo attivo nel tuo Catalogo! (Nessuna scheda D&D 5e trovata per inserimento rapido).');
        return;
      }
      var bg = h('div', { class: 'sc-modal-backdrop' });
      bg.addEventListener('mousedown', function (e) { if (e.target === bg) bg.remove(); });
      var m = h('div', { class: 'sc-modal-panel' });
      m.appendChild(h('h3', { class: 'sc-modal-title', text: '📜 Aggiungi alla Scheda PG' }));
      m.appendChild(h('p', { style: 'font-size:13.5px;color:var(--text-muted);margin:0 0 0.75rem;', text: 'Aggiungi "' + sp.nome + '" (' + (sp.livello == 0 ? 'Trucchetto' : 'Livello ' + sp.livello) + ') alla pagina Incantesimi di un tuo personaggio:' }));
      var sel = h('select', { class: 'field' });
      dndSheets.forEach(function (ch) {
        sel.appendChild(h('option', { value: ch.id, text: ch.nomePersonaggio || ch.nome || 'Personaggio ' + ch.id }));
      });
      m.appendChild(sel);
      var btns = h('div', { class: 'sc-modal-btns' });
      btns.appendChild(h('button', { type: 'button', class: 'btn-dark', text: 'Annulla', onclick: function () { bg.remove(); } }));
      btns.appendChild(h('button', {
        type: 'button',
        class: 'btn-gold',
        text: '＋ Inserisci in Scheda',
        onclick: function () {
          var cid = sel.value;
          var target = null;
          for (var i = 0; i < dndSheets.length; i++) if (dndSheets[i].id === cid) target = dndSheets[i];
          if (!target) return;
          var lv = Math.max(0, Math.min(9, Number(sp.livello) || 0));
          var clone = JSON.parse(JSON.stringify(target));
          if (lv === 0) {
            if (!Array.isArray(clone.trucchetti)) clone.trucchetti = [];
            var emptyIdx = clone.trucchetti.findIndex(function (x) { return !x || !String(x).trim(); });
            if (clone.trucchetti.indexOf(sp.nome) === -1) {
              if (emptyIdx >= 0) clone.trucchetti[emptyIdx] = sp.nome;
              else clone.trucchetti.push(sp.nome);
            }
          } else {
            var sk = 'sp' + lv;
            if (!clone[sk]) clone[sk] = { tot: '', spesi: 0, lista: [] };
            if (!Array.isArray(clone[sk].lista)) clone[sk].lista = [];
            var exists = clone[sk].lista.some(function (x) { return x && x.nome === sp.nome; });
            if (!exists) {
              var eIdx = clone[sk].lista.findIndex(function (x) { return !x || !String(x.nome || '').trim(); });
              if (eIdx >= 0) clone[sk].lista[eIdx] = { nome: sp.nome, prep: true };
              else clone[sk].lista.push({ nome: sp.nome, prep: true });
            }
          }
          var toSave = JSON.parse(JSON.stringify(clone));
          delete toSave.id;
          var ukey = baseUserKey();
          if (typeof _db !== 'undefined' && _db && ukey && cid) {
            _db.ref('schedePG/' + ukey + '/chars/' + cid).set(toSave);
            _db.ref('state/backup_schedePG/' + ukey + '/chars/' + cid).set(toSave);
          }
          var idxAll = state.schedeList.findIndex(function (x) { return x.id === cid; });
          if (idxAll >= 0) state.schedeList[idxAll] = clone;
          if (state.schedaAttivaId === cid) state.scheda = JSON.parse(JSON.stringify(clone));
          bg.remove();
          toast('✓ "' + sp.nome + '" aggiunto alla scheda di ' + (clone.nomePersonaggio || 'PG') + '!');
        }
      }));
      m.appendChild(btns);
      bg.appendChild(m);
      document.body.appendChild(bg);
    }

    if (typeof state !== 'undefined' && state && !state.schedaLoaded && typeof fbLoadSchede === 'function') {
      fbLoadSchede(showPicker);
    } else {
      showPicker();
    }
  }

  function buildCreatedSpellsContent(standaloneHeader) {
    var D = isDmUser();
    var wrap = h('div', { class: 'container-main sc-created-page' });

    /* Header + Cerchio Magico */
    var heroRow = h('div', { class: 'sc-created-hero' });
    heroRow.appendChild(h('div', null, [
      h('div', { class: 'sc-forge-eyebrow', text: D ? 'Grimorio del Master · Revisione & Approvazione' : 'Il Tuo Grimorio Arcano' }),
      h('h1', { class: 'sc-created-title', text: 'Incantesimi Creati' }),
      h('div', { class: 'sc-created-sub', text: D
        ? 'Approva, modifica o rifiuta gli incantesimi forgiati dai giocatori e gestisci gli utilizzi concessi.'
        : 'Gli incantesimi da te forgiati e quelli approvati dal Master, pronti all\'uso nel Catalogo e in Scheda.' })
    ]));
    heroRow.appendChild(scBuildMagicCircleBtn());
    wrap.appendChild(heroRow);

    /* Pannello Permessi Master anche in Incantesimi Creati */
    if (D) {
      var permEl = scBuildDmPermissionsPanel();
      if (permEl) wrap.appendChild(permEl);
    }

    /* Barra filtri con aggiornamento in-place (nessun re-render dell'intera pagina) */
    var filterBar = h('div', { class: 'panel-glass sc-created-filters' });
    var searchIn = h('input', {
      type: 'text',
      class: 'field',
      id: 'sc-created-search',
      placeholder: 'Cerca per nome, scuola o autore…',
      style: 'flex:1 1 220px;min-width:180px;',
      value: _sc.searchCreated
    });
    var resultsHost = h('div', { id: 'sc-created-results-host' });
    var createdSearchTimer = null;

    function paintCreatedResults() {
      resultsHost.innerHTML = '';
      var visible = visibleCustomSpellsForCurrentUser().filter(function (sp) {
        if (_sc.filterStatus !== 'all' && sp.stato !== _sc.filterStatus) return false;
        if (_sc.searchCreated) {
          var q = _sc.searchCreated.toLowerCase();
          var hay = ((sp.nome || '') + ' ' + (sp.scuola || '') + ' ' + (sp.creatoDa || '')).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      if (!visible.length) {
        resultsHost.appendChild(h('div', { class: 'empty-state panel-glass', style: 'margin-top:1.25rem;' }, [
          h('div', { class: 'rune', text: '🔮' }),
          h('h2', { text: 'Nessun incantesimo forgiato trovato' }),
          h('p', { text: D
            ? 'Quando i giocatori forgeranno un nuovo incantesimo apparirà qui per la tua approvazione.'
            : (getUserUses() > 0 ? 'Clicca sul Cerchio Magico dorato in alto a destra per forgiare il tuo primo incantesimo!' : 'Richiedi al Master un utilizzo della Forgia degli Incantesimi per iniziare.') })
        ]));
        return;
      }

      var grid = h('div', { class: 'sc-created-grid' });
      var frag = document.createDocumentFragment();
      visible.forEach(function (sp) {
        frag.appendChild(buildCreatedSpellCard(sp, D));
      });
      grid.appendChild(frag);
      resultsHost.appendChild(grid);
    }
    resultsHost._scRepaint = paintCreatedResults;

    searchIn.addEventListener('input', function () {
      _sc.searchCreated = searchIn.value;
      clearTimeout(createdSearchTimer);
      createdSearchTimer = setTimeout(paintCreatedResults, 100);
    });
    filterBar.appendChild(searchIn);

    var statusGroup = h('div', { class: 'sc-status-pills' });
    var pillBtns = [];
    [
      { k: 'all', l: 'Tutti' },
      { k: 'In attesa', l: '⏳ In attesa' },
      { k: 'Approvato', l: '✓ Approvati' },
      { k: 'Rifiutato', l: '✕ Rifiutati' }
    ].forEach(function (st) {
      var b = h('button', {
        type: 'button',
        class: 'sc-filter-pill' + (_sc.filterStatus === st.k ? ' is-active' : ''),
        text: st.l,
        onclick: function () {
          _sc.filterStatus = st.k;
          pillBtns.forEach(function (pb) { pb.el.classList.toggle('is-active', pb.k === st.k); });
          paintCreatedResults();
        }
      });
      pillBtns.push({ k: st.k, el: b });
      statusGroup.appendChild(b);
    });
    filterBar.appendChild(statusGroup);
    wrap.appendChild(filterBar);

    paintCreatedResults();
    wrap.appendChild(resultsHost);
    return wrap;
  }

  function buildCreatedSpellCard(sp, D) {
    var st = normStatus(sp.stato);
    var stClass = st === 'Approvato' ? 'st-approved' : (st === 'Rifiutato' ? 'st-rejected' : 'st-pending');
    var isHighlighted = _sc.highlightSpellId && _sc.highlightSpellId === sp.id;
    if (isHighlighted) {
      setTimeout(function () { if (_sc.highlightSpellId === sp.id) _sc.highlightSpellId = ''; }, 2800);
    }

    var card = h('div', {
      class: 'panel-glass sc-created-card ' + stClass + (isHighlighted ? ' is-fresh' : '')
    });

    var banner = scBuildSpellBanner(sp, 'card');
    banner.style.cursor = 'pointer';
    banner.addEventListener('click', function () {
      if (typeof _openIncantesimoDetail === 'function') _openIncantesimoDetail(sp);
    });
    card.appendChild(banner);

    var head = h('div', { class: 'sc-created-card-head' });
    head.addEventListener('click', function () {
      if (typeof _openIncantesimoDetail === 'function') _openIncantesimoDetail(sp);
    });

    var badgeRow = h('div', { class: 'sc-created-badges' });
    badgeRow.appendChild(h('span', { class: 'sc-live-lvl', text: sp.livello == 0 ? 'Trucchetto' : ('Livello ' + sp.livello) }));
    badgeRow.appendChild(h('span', {
      class: 'sc-status-badge ' + stClass,
      text: st === 'Approvato' ? '✓ Approvato' : (st === 'Rifiutato' ? '✕ Rifiutato' : '⏳ In attesa')
    }));
    if (sp.sforaBudget) {
      badgeRow.appendChild(h('span', { class: 'sc-over-badge', text: '⚠ ' + sp.puntiUsati + '/' + sp.budgetTotale + ' pt' }));
    } else if (sp.budgetTotale != null) {
      badgeRow.appendChild(h('span', { class: 'sc-pt-badge', text: (sp.puntiUsati || 0) + '/' + sp.budgetTotale + ' pt' }));
    }
    head.appendChild(badgeRow);

    head.appendChild(h('div', { class: 'sc-live-name', style: 'margin-top:0.35rem;', text: sp.nome || 'Senza nome' }));
    head.appendChild(h('div', {
      class: 'sc-live-school',
      text: (sp.scuola || 'Arcano') + (sp.componenti && sp.componenti.length ? ' · ' + sp.componenti.join(', ') : '') +
        (sp.creatoDa ? ' · Forgiato da ' + sp.creatoDa : '')
    }));
    card.appendChild(head);

    var body = h('div', { class: 'sc-created-card-body' });
    body.addEventListener('click', function () {
      if (typeof _openIncantesimoDetail === 'function') _openIncantesimoDetail(sp);
    });
    function sLine(k, v) {
      if (!v) return;
      body.appendChild(h('div', { class: 'sc-live-stat' }, [
        h('span', { class: 'sc-live-stat-k', text: k }),
        h('span', { class: 'sc-live-stat-v', text: v })
      ]));
    }
    sLine('Tempo', sp.tempoDiLancio);
    sLine('Gittata', sp.gittata);
    sLine('Durata', sp.durata);
    var cDmg = scDamageShortText(sp);
    if (cDmg) {
      body.appendChild(h('div', { class: 'sc-live-stat sc-dmg-line' + (cDmg.isHeal ? ' is-heal' : '') }, [
        h('span', { class: 'sc-live-stat-k', text: cDmg.label }),
        h('span', { class: 'sc-live-stat-v', text: cDmg.text })
      ]));
    }
    if (sp.descrizione) {
      body.appendChild(h('div', { class: 'sc-created-excerpt', text: sp.descrizione }));
    }
    if (sp.notaMaster) {
      body.appendChild(h('div', { class: 'sc-master-note' }, [
        h('b', { text: 'Nota del Master: ' }),
        h('span', { text: sp.notaMaster })
      ]));
    }
    if (D && Array.isArray(sp.warnings) && sp.warnings.length) {
      body.appendChild(h('div', { class: 'sc-dm-warn-summary', text: '⚠ ' + sp.warnings.join(' · ') }));
    }
    card.appendChild(body);

    var foot = h('div', { class: 'sc-created-card-foot' });
    if (st === 'Approvato' && !D) {
      foot.appendChild(h('button', {
        type: 'button',
        class: 'btn-gold',
        style: 'font-size:12px;padding:0.32rem 0.75rem;',
        text: '📜 Aggiungi a Scheda PG',
        onclick: function (e) { e.stopPropagation(); openAddToSheetModal(sp); }
      }));
    }
    if (D) {
      if (st !== 'Approvato') {
        foot.appendChild(h('button', {
          type: 'button',
          class: 'btn-gold',
          style: 'font-size:12px;padding:0.3rem 0.7rem;',
          text: '✓ Approva',
          onclick: function (e) {
            e.stopPropagation();
            updateCustomSpellFields(sp.id, { stato: 'Approvato' }, function () {
              toast('✓ "' + sp.nome + '" approvato! Ora è visibile e utilizzabile dal giocatore.');
              var createdHost = document.getElementById('sc-created-results-host');
              if (createdHost && typeof createdHost._scRepaint === 'function') createdHost._scRepaint();
              else renderMain();
            });
          }
        }));
      }
      foot.appendChild(h('button', {
        type: 'button',
        class: 'btn-dark',
        style: 'font-size:12px;padding:0.3rem 0.7rem;',
        text: '✎ Modifica',
        onclick: function (e) { e.stopPropagation(); openMasterQuickEditModal(sp); }
      }));
      if (st !== 'Rifiutato') {
        foot.appendChild(h('button', {
          type: 'button',
          class: 'btn-blood',
          style: 'font-size:12px;padding:0.3rem 0.7rem;',
          text: '✕ Rifiuta',
          onclick: function (e) { e.stopPropagation(); openRejectModal(sp); }
        }));
      }
      foot.appendChild(h('button', {
        type: 'button',
        class: 'btn-dark',
        style: 'font-size:12px;padding:0.3rem 0.55rem;',
        title: 'Elimina definitivamente',
        text: '🗑',
        onclick: function (e) {
          e.stopPropagation();
          if (confirm('Eliminare definitivamente "' + (sp.nome || 'questo incantesimo') + '"?')) {
            deleteCustomSpell(sp.id);
          }
        }
      }));
    }
    if (foot.children.length) card.appendChild(foot);
    return card;
  }

  function scBuildCatalogCustomFooter(s) {
    var D = isDmUser();
    var foot = h('div', {
      style: 'padding:0.5rem 1.2rem;border-top:1px solid var(--border-subtle);background:var(--bg-base);display:flex;justify-content:space-between;align-items:center;gap:0.4rem;flex-wrap:wrap;'
    });
    foot.appendChild(h('span', {
      style: 'font-size:11px;color:var(--text-muted);font-style:italic;',
      text: s.creatoDa ? ('Forgiato da ' + s.creatoDa) : 'Incantesimo forgiato'
    }));
    var right = h('div', { style: 'display:flex;gap:0.4rem;' });
    if (!D) {
      right.appendChild(h('button', {
        type: 'button',
        class: 'btn-gold',
        style: 'padding:0.28rem 0.68rem;font-size:11.5px;',
        text: '📜 Usa in Scheda',
        onclick: function (e) { e.stopPropagation(); openAddToSheetModal(s); }
      }));
    } else if (s._customId && _sc.customSpells[s._customId]) {
      right.appendChild(h('button', {
        type: 'button',
        class: 'btn-dark',
        style: 'padding:0.28rem 0.68rem;font-size:12px;',
        text: '✎ Gestisci',
        onclick: function (e) { e.stopPropagation(); openMasterQuickEditModal(_sc.customSpells[s._customId]); }
      }));
    }
    foot.appendChild(right);
    return foot;
  }

  /* ============================================================
     METADATI COMPLETI PER LA VISUALIZZAZIONE (retrocompatibile)
     Priorità: s.forgia (nuovo) -> s.config (record legacy) -> campi top-level
     ============================================================ */
  function scArr(v) {
    if (Array.isArray(v)) return v.filter(function (x) { return x != null; });
    if (v && typeof v === 'object') return Object.keys(v).map(function (k) { return v[k]; }).filter(function (x) { return x != null; });
    return [];
  }
  function scNum(v) {
    var n = Number(v);
    return isFinite(n) ? n : 0;
  }

  function scDeriveSpellMeta(s) {
    if (!s || typeof s !== 'object') return null;
    var f = (s.forgia && typeof s.forgia === 'object') ? s.forgia : null;
    var source = f ? 'forgia' : 'none';
    if (!f && s.config && typeof s.config === 'object') {
      try {
        f = buildForgeMeta(computePointBuy(s.config));
        source = 'config';
      } catch (e) { f = null; }
    }

    var meta = {
      source: source,
      isForged: !!(f || s.budgetTotale != null || s.creatoDa),
      damage: null,
      area: null,
      targets: null,
      materials: null,
      effects: [],
      flaws: [],
      pointBuy: null,
      rituale: !!s.rituale,
      concentrazione: !!s.concentrazione
    };

    if (f) {
      meta.rituale = meta.rituale || !!f.rituale;
      meta.concentrazione = meta.concentrazione || !!f.concentrazione;

      /* Danni / Guarigione */
      var d = f.danni || {};
      if (d.modo && d.modo !== 'none' && scNum(d.dadiNum) > 0) {
        var isHeal = d.modo === 'heal';
        var formula = d.formula || (d.dadiNum + 'd' + d.dadiTipo);
        var parts = [formula + (isHeal ? ' Guarigione' : '') + (scNum(d.media) > 0 ? ' (media ' + d.media + ')' : '')];
        if (!isHeal && d.tipoDanno) parts.push(d.tipoDanno);
        if (d.modalita) parts.push(d.modalita);
        meta.damage = {
          label: isHeal ? 'Guarigione' : 'Danni',
          isHeal: isHeal,
          formula: formula,
          avg: scNum(d.media),
          tipoDanno: isHeal ? '' : (d.tipoDanno || ''),
          modalita: d.modalita || '',
          tiroSalvezza: isHeal ? '' : (d.tiroSalvezza || ''),
          text: parts.join(' · ')
        };
      }

      /* Area d'effetto */
      var a = f.area || {};
      if (a.forma && a.forma !== 'none' && scNum(a.dimFt) > 0) {
        var dimWord = { cubo: 'lato ', cono: 'lunghezza ', cilindro: 'raggio ', sfera: 'raggio ' }[a.forma] || '';
        var aTxt = (a.formaLabel || a.forma) + ' · ' + dimWord + fmtFtM(a.dimFt);
        if (a.forma === 'cilindro' && scNum(a.altezzaFt) > 0) aTxt += ' × altezza ' + fmtFtM(a.altezzaFt);
        if (scNum(a.evu) > 0) aTxt += ' · ' + a.evu + ' EVU' + (a.evuCode ? ' (Lv ' + a.evuCode + ')' : '');
        meta.area = { text: aTxt, evu: scNum(a.evu), evuCode: a.evuCode || '' };
      }

      /* Bersagli & Esclusioni */
      var b = f.bersagli || {};
      if (b.label) {
        var bTxt = b.label;
        if (b.esclusioneLabel) bTxt += ' — ' + b.esclusioneLabel + (b.esclusioneDettaglio ? ' (' + b.esclusioneDettaglio + ')' : '');
        if (b.selettiviLabel) bTxt += ' · ' + b.selettiviLabel;
        meta.targets = { text: bTxt, selettivi: b.selettiviLabel || '' };
      }

      /* Materiali */
      var m = f.materiali || {};
      if (m.presente) {
        meta.materials = {
          costKey: m.costoKey || 'none',
          costLabel: m.costoLabel || '',
          consumed: !!m.consumato,
          descrizione: m.descrizione || ''
        };
      }

      /* Effetti e Difetti */
      scArr(f.effetti).forEach(function (ep) {
        if (ep && ep.label) meta.effects.push({ label: ep.label, cost: scNum(ep.costo), tier: ep.tier || '' });
      });
      scArr(f.effettiCustom).forEach(function (ce) {
        if (ce && ce.testo) meta.effects.push({ label: ce.testo, cost: scNum(ce.costo), tier: ce.tierLabel ? String(ce.tierLabel).split(' (')[0] : 'Custom', custom: true });
      });
      scArr(f.difetti).forEach(function (dp) {
        if (dp && dp.label) meta.flaws.push({ label: dp.label, cost: scNum(dp.costo) });
      });

      if (f.pointBuy) {
        meta.pointBuy = {
          budget: scNum(f.pointBuy.budget),
          used: scNum(f.pointBuy.puntiUsati),
          over: !!f.pointBuy.sforaBudget
        };
      }
    } else if (scNum(s.dannoMedia) > 0 || s.dannoFormula) {
      /* Fallback minimo: record senza config né forgia */
      var fbHeal = s.dannoModo === 'heal';
      meta.damage = {
        label: fbHeal ? 'Guarigione' : 'Danni',
        isHeal: fbHeal,
        formula: s.dannoFormula || '',
        avg: scNum(s.dannoMedia),
        text: (s.dannoFormula ? s.dannoFormula + ' ' : '') + (scNum(s.dannoMedia) > 0 ? '(media ' + s.dannoMedia + ')' : '') + (s.tipoDanno ? ' · ' + s.tipoDanno : '')
      };
    }

    /* Il budget salvato nel record ha priorità (riflette eventuali ricalcoli al salvataggio) */
    if (s.budgetTotale != null && s.budgetTotale !== '') {
      meta.pointBuy = {
        budget: scNum(s.budgetTotale),
        used: scNum(s.puntiUsati),
        over: !!s.sforaBudget || scNum(s.puntiUsati) > scNum(s.budgetTotale)
      };
    }
    if (meta.pointBuy) {
      meta.pointBuy.remaining = Math.round((meta.pointBuy.budget - meta.pointBuy.used) * 100) / 100;
    }
    return meta;
  }

  /* Testo materiali arricchito (descrizione + costo + consumato) */
  function scMaterialsText(s, meta) {
    var base = s && s.valMateria ? String(s.valMateria).trim() : '';
    var mt = meta && meta.materials;
    if (!mt) return base ? base + (s.consumaMateria ? ' (consumato)' : '') : '';
    var parts = [];
    if (base) parts.push(base);
    else if (mt.descrizione) parts.push(mt.descrizione);
    if (mt.costKey && mt.costKey !== 'none') {
      if (!base || base.indexOf(mt.costLabel) === -1) parts.push('Costo: ' + mt.costLabel);
    } else {
      parts.push('Costo trascurabile');
    }
    if (mt.consumed || (s && s.consumaMateria)) parts.push('consumato');
    return parts.join(' · ');
  }

  /* Righe aggiuntive per la griglia principale del modale dettaglio */
  function scSpellDetailRows(s) {
    var meta = scDeriveSpellMeta(s);
    var rows = [];
    if (!meta) return rows;
    if (meta.damage && meta.damage.text) {
      rows.push({ label: meta.damage.label, value: meta.damage.text, full: true, cls: meta.damage.isHeal ? 'is-heal' : 'is-dmg' });
      if (meta.damage.tiroSalvezza) rows.push({ label: 'Tiro Salvezza / Attacco', value: meta.damage.tiroSalvezza });
    }
    if (meta.area) rows.push({ label: 'Area d\'Effetto', value: meta.area.text, full: true });
    if (meta.targets) rows.push({ label: 'Bersagli / Esclusioni', value: meta.targets.text, full: true });
    return rows;
  }

  /* Riga compatta Danni/Guarigione per le card */
  function scDamageShortText(s) {
    var meta = scDeriveSpellMeta(s);
    if (!meta || !meta.damage) return null;
    return { label: meta.damage.label, text: meta.damage.text, isHeal: meta.damage.isHeal };
  }

  /* Sezione "Dettagli & Modificatori della Forgia" sotto Effetto / Ai livelli superiori */
  function scBuildForgeDetailsSection(s) {
    var meta = scDeriveSpellMeta(s);
    if (!meta || (!meta.effects.length && !meta.flaws.length && !meta.pointBuy)) return null;
    var sec = h('div', { class: 'sc-forge-details' });
    sec.appendChild(h('div', { class: 'sc-forge-details-title', text: '⚒ Dettagli & Modificatori della Forgia' }));

    function chipGroup(title, list, kind) {
      if (!list.length) return;
      var g = h('div', { class: 'sc-forge-details-group' });
      g.appendChild(h('div', { class: 'sc-forge-details-lbl', text: title }));
      var row = h('div', { class: 'sc-forge-chips' });
      list.forEach(function (it) {
        row.appendChild(h('span', { class: 'sc-forge-chip ' + kind }, [
          it.tier ? h('span', { class: 'sc-forge-chip-tier', text: it.tier }) : null,
          h('span', { text: it.label }),
          h('span', { class: 'sc-forge-chip-cost', text: fmtPt(it.cost) + ' pt' })
        ]));
      });
      g.appendChild(row);
      sec.appendChild(g);
    }
    chipGroup('Effetti speciali / Preset', meta.effects, 'is-fx');
    chipGroup('Difetti (Flaws)', meta.flaws, 'is-flaw');

    if (meta.pointBuy) {
      var pb = meta.pointBuy;
      var pct = pb.budget > 0 ? Math.max(0, Math.min(100, Math.round((pb.used / pb.budget) * 100))) : 0;
      var g2 = h('div', { class: 'sc-forge-details-group' });
      g2.appendChild(h('div', { class: 'sc-forge-details-lbl', text: 'Budget Point-Buy' }));
      g2.appendChild(h('div', { class: 'sc-forge-budget' + (pb.over ? ' is-over' : '') }, [
        h('span', { class: 'sc-forge-budget-nums', text: pb.used + ' / ' + pb.budget + ' pt usati' }),
        h('span', { class: 'sc-forge-budget-rem', text: pb.over ? ('⚠ Sforato di ' + Math.abs(pb.remaining) + ' pt') : ('Rimasti ' + pb.remaining + ' pt') })
      ]));
      g2.appendChild(h('div', { class: 'sc-forge-budget-bar' }, [
        h('span', { class: 'sc-forge-budget-fill' + (pb.over ? ' is-over' : ''), style: 'width:' + (pb.over ? 100 : pct) + '%;' })
      ]));
      sec.appendChild(g2);
    }
    return sec;
  }

  function scAppendDetailFooter(bodyEl, s, overlayEl) {
    if (!bodyEl || !s) return;
    var forgeSec = scBuildForgeDetailsSection(s);
    if (forgeSec) bodyEl.appendChild(forgeSec);
    if (s.notaMaster) {
      var nm = h('div', { class: 'sc-master-note', style: 'margin-top:1rem;' }, [
        h('b', { text: 'Nota del Master: ' }),
        h('span', { text: s.notaMaster })
      ]);
      bodyEl.appendChild(nm);
    }
    if (!isDmUser() && (s._isCustomApproved || normStatus(s.stato) === 'Approvato')) {
      var row = h('div', { style: 'margin-top:1.25rem;padding-top:1rem;border-top:1px solid var(--border-subtle);display:flex;justify-content:flex-end;' });
      row.appendChild(h('button', {
        type: 'button',
        class: 'btn-gold',
        text: '📜 Aggiungi alla Scheda PG',
        onclick: function () {
          if (overlayEl && overlayEl.parentNode) overlayEl.remove();
          openAddToSheetModal(s);
        }
      }));
      bodyEl.appendChild(row);
    }
  }

  /* ---------- Export Globali ---------- */
  window.scEnsureListeners = scEnsureListeners;
  window.scResizeSpellImage = scResizeSpellImage;
  window.scBuildSpellBanner = scBuildSpellBanner;
  window.scBuildImagePicker = scBuildImagePicker;
  window.scBuildMagicCircleBtn = scBuildMagicCircleBtn;
  window.scBuildDmPermissionsPanel = scBuildDmPermissionsPanel;
  window.scBuildIncantesimiTopBar = scBuildIncantesimiTopBar;
  window.scShouldOverrideIncantesimi = scShouldOverrideIncantesimi;
  window.scRenderIncantesimiOverride = scRenderIncantesimiOverride;
  window.scRenderCreatedSpellsPage = scRenderCreatedSpellsPage;
  window.scGetApprovedCatalogSpells = scGetApprovedCatalogSpells;
  window.scBuildCatalogCustomFooter = scBuildCatalogCustomFooter;
  window.scAppendDetailFooter = scAppendDetailFooter;
  window.scDeriveSpellMeta = scDeriveSpellMeta;
  window.scSpellDetailRows = scSpellDetailRows;
  window.scDamageShortText = scDamageShortText;
  window.scMaterialsText = function (s) { return scMaterialsText(s, scDeriveSpellMeta(s)); };
})();
