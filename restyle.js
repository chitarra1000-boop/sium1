/* ============================================================
   RESTYLING v2 — Navigazione a 4 livelli, card editabili,
   Razze / Classi / Sottoclassi con editor a blocchi,
   strumenti admin (account + assegnazione schede).
   Modulo additivo: non modifica nessuna collezione esistente.
   Nuove collezioni Firebase: ui_settings, races, classes, subclasses.
   ============================================================ */
(function () {
  'use strict';

  /* ---------- helpers ---------- */
  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') e.className = attrs[k];
      else if (k === 'text') e.textContent = attrs[k];
      else if (k === 'html') e.innerHTML = attrs[k];
      else if (k === 'style') e.style.cssText = attrs[k];
      else if (k.indexOf('on') === 0 && typeof attrs[k] === 'function') e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function dm() { try { return !!isDM(); } catch (e) { return false; } }
  function admin() { try { return !!isAdmin(); } catch (e) { return false; } }
  function cssUrl(u) { return 'url("' + String(u).replace(/"/g, '%22').replace(/\)/g, '%29').replace(/\(/g, '%28') + '")'; }
  function validImg(u) { return /^https?:\/\//i.test(u) || /^data:image\//i.test(u); }
  function hueOf(str) { var n = 0; for (var i = 0; i < str.length; i++) n = (n * 31 + str.charCodeAt(i)) % 360; return n; }
  function artStyle(key) { var a = hueOf(key); return 'background:linear-gradient(135deg,hsl(' + a + ',32%,22%),hsl(' + ((a + 40) % 360) + ',38%,10%));'; }

  /* ---------- modello di navigazione ---------- */
  var CATS = [
    { id: 'compendio', cardId: 'b_compendio', title: 'COMPENDIO', glyph: '📖', sub: 'Razze, classi, equipaggiamento, bestiario, incantesimi e manuali', section: 'cat_compendio' },
    { id: 'atlante', cardId: 'b_atlante', title: 'ATLANTE & LORE', glyph: '🗺️', sub: 'Mappa del mondo, storia e archivio delle idee', section: 'cat_atlante' },
    { id: 'tavolo', cardId: 'b_tavolo', title: 'TAVOLO DA GIOCO', glyph: '🎲', sub: 'Plancia VTT, iniziativa, schede PG e regia sonora', section: 'cat_tavolo' },
    { id: 'master', cardId: 'b_master', title: 'STRUMENTI MASTER', glyph: '🛠️', sub: 'Generatore NPC, lanciatore dadi, statistiche & caos, calendario', section: 'cat_master' }
  ];
  function items(catId) {
    var D = dm();
    var L = {
      compendio: [
        { cardId: 'c_razze', title: 'Razze', glyph: '🧝', section: 'razze' },
        { cardId: 'c_classi', title: 'Classi', glyph: '⚔️', section: 'classi' },
        { cardId: 'c_equip', title: 'Equipaggiamento', glyph: '🛡️', section: 'emporio' },
        { cardId: 'c_bestiario', title: D ? 'Bestiario' : 'Pet del Party', glyph: '🐉', section: 'bestiario' },
        { cardId: 'c_incantesimi', title: 'Incantesimi', glyph: '✨', section: 'incantesimi' },
        { cardId: 'c_inc_creati', title: 'Incantesimi Creati', glyph: '🔮', section: 'incantesimi_creati' },
        { cardId: 'c_manuali', title: 'Manuali', glyph: '📚', section: 'libri' }
      ],
      atlante: [
        { cardId: 'c_mappa', title: 'Mappa del Mondo', glyph: '🗺️', section: 'mappa' },
        { cardId: 'c_storia', title: 'Storia', glyph: '📜', section: 'storia', dmOnly: true },
        { cardId: 'c_archivio', title: 'Archivio Idee', glyph: '🗃️', section: 'archivio', dmOnly: true }
      ],
      tavolo: [
        { cardId: 'c_vtt', title: 'Plancia VTT', glyph: '🎯', section: 'tavolo' },
        { cardId: 'c_iniziativa', title: 'Iniziativa', glyph: '⚔️', section: 'iniziativa' },
        { cardId: 'c_schede', title: D ? 'Schede PG' : 'Scheda PG', glyph: '🧾', section: D ? 'schedepg' : 'scheda' },
        { cardId: 'c_regia', title: 'Regia Sonora', glyph: '🎵', action: 'regia', dmOnly: true },
        { cardId: 'c_note', title: 'Note di Sessione', glyph: '📝', section: 'note', playerOnly: true }
      ],
      master: [
        { cardId: 'c_calendario', title: 'Calendario', glyph: '📅', section: 'calendario' },
        { cardId: 'c_generatore', title: 'Generatore NPC', glyph: '🧙', section: 'generatore', dmOnly: true },
        { cardId: 'c_dadi', title: 'Lanciatore Dadi', glyph: '🎲', section: 'dadi' },
        { cardId: 'c_caos', title: 'Statistiche & Caos', glyph: '💀', section: 'caos' }
      ]
    };
    return (L[catId] || []).filter(function (it) {
      if (it.dmOnly && !D) return false;
      if (it.playerOnly && D) return false;
      return true;
    });
  }
  var SEC2CAT = {
    razze: 'compendio', razza: 'compendio', classi: 'compendio', classe: 'compendio', sottoclasse: 'compendio',
    emporio: 'compendio', bestiario: 'compendio', incantesimi: 'compendio', incantesimi_creati: 'compendio', libri: 'compendio',
    mappa: 'atlante', storia: 'atlante', archivio: 'atlante',
    tavolo: 'tavolo', iniziativa: 'tavolo', schedepg: 'tavolo', scheda: 'tavolo', note: 'tavolo',
    calendario: 'master', generatore: 'master', dadi: 'master', caos: 'master',
    cat_compendio: 'compendio', cat_atlante: 'atlante', cat_tavolo: 'tavolo', cat_master: 'master'
  };
  function catById(id) { for (var i = 0; i < CATS.length; i++) if (CATS[i].id === id) return CATS[i]; return null; }
  function itemBySection(sec) {
    var cat = SEC2CAT[sec]; if (!cat) return null;
    var its = items(cat);
    for (var i = 0; i < its.length; i++) if (its[i].section === sec) return its[i];
    if (sec === 'razza') return { cardId: 'c_razze', title: 'Razze', section: 'razze' };
    if (sec === 'classe' || sec === 'sottoclasse') return { cardId: 'c_classi', title: 'Classi', section: 'classi' };
    return null;
  }

  /* ---------- impostazioni UI (ui_settings) ---------- */
  var UI = { cards: {}, seeded: {} };
  var DATA = { races: {}, classes: {}, subclasses: {} };
  var _listening = false;
  var _lastLocalWrite = 0;
  var _saveTimers = {};
  var _pendingBlockWrites = {};
  var _blockUndo = {};
  var _blkSeq = 0;
  function mkBlockId() { _blkSeq += 1; return 'b_' + Date.now().toString(36) + '_' + _blkSeq + '_' + Math.random().toString(36).slice(2, 6); }

  function cardTitle(cardId, def) { var c = UI.cards[cardId]; return (c && c.title) ? c.title : def; }
  function cardImg(cardId) { var c = UI.cards[cardId]; return (c && c.img) ? c.img : ''; }

  function isListPage() { return /^(home|cat_|razze$|classi$)/.test(state.section); }
  function isDocPage() { return /^(razza|classe|sottoclasse)$/.test(state.section); }
  function safeRerender() {
    try {
      if (isListPage()) { renderMain(); return; }
      if (isDocPage()) {
        if (state.rsEdit && dm()) return;
        if (Date.now() - _lastLocalWrite < 2200) return;
        var ae = document.activeElement;
        if (ae && ae.closest && ae.closest('.rs-blocks')) return;
        renderMain();
      }
    } catch (e) { /* noop */ }
  }

  function rerenderSoon(n) {
    var ae = document.activeElement;
    if (ae && ae.closest && ae.closest('.rs-blocks') && n < 5) { setTimeout(function () { rerenderSoon(n + 1); }, 1000); return; }
    try { if (isListPage() || isDocPage()) renderMain(); } catch (e) {}
  }
  function startListeners() {
    if (_listening || typeof _db === 'undefined' || !_db) return;
    _listening = true;
    _db.ref('ui_settings').on('value', function (snap) {
      var v = snap.val() || {};
      UI.cards = v.cards || {};
      UI.seeded = v.seeded || {};
      if (dm()) maybeSeed();
      try { if (isListPage()) renderMain(); } catch (e) {}
      rsRefreshChrome();
    });
    var _sigs = {};
    var docIdKey = { races: 'rsRaceId', classes: 'rsClassId', subclasses: 'rsSubId' };
    ['races', 'classes', 'subclasses'].forEach(function (k) {
      _db.ref(k).on('value', function (snap) {
        var incoming = snap.val() || {};
        var prev = DATA[k] || {};
        var curDocId = state[docIdKey[k]];
        var curPending = false;
        Object.keys(incoming).forEach(function (docId) {
          var key = k + '/' + docId;
          var pending = !!(_saveTimers[key] || (_pendingBlockWrites[key] || 0) > 0);
          if (pending && prev[docId] && incoming[docId]) {
            incoming[docId].blocks = prev[docId].blocks || null;
            if (docId === curDocId) curPending = true;
          }
        });
        DATA[k] = incoming;
        /* firma dei soli dati "card" (nome, immagine, classe): se cambia, la pagina va aggiornata subito anche in modalita' dettaglio */
        var m = DATA[k], sig = Object.keys(m).sort().map(function (id) { var d = m[id] || {}; return id + '|' + (d.name || '') + '|' + (d.img || '') + '|' + (d.classId || ''); }).join('~');
        var changed = _sigs[k] !== undefined && _sigs[k] !== sig; _sigs[k] = sig;
        /* durante scritture locali in corso non forzare il rerender della scheda in modifica */
        if (curPending && isDocPage()) return;
        if (changed && isDocPage()) rerenderSoon(0); else safeRerender();
      });
    });
  }

  /* Seed iniziale (solo se non gia' fatto): crea le card di base SENZA mai sovrascrivere nulla (transaction) */
  var SEED_RACES = ['Umano', 'Elfo', 'Nano', 'Halfling', 'Dragonide', 'Gnomo', 'Mezzelfo', 'Mezzorco', 'Tiefling'];
  var SEED_CLASSES = ['Barbaro', 'Bardo', 'Chierico', 'Druido', 'Guerriero', 'Ladro', 'Mago', 'Monaco', 'Paladino', 'Ranger', 'Stregone', 'Warlock', 'Artefice'];
  var _seeding = false;
  function slug(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, '_'); }
  function maybeSeed() {
    if (_seeding || !_db) return;
    var need = [];
    if (!UI.seeded.races) need.push('races');
    if (!UI.seeded.classes) need.push('classes');
    if (!need.length) return;
    _seeding = true;
    var jobs = [];
    need.forEach(function (k) {
      (k === 'races' ? SEED_RACES : SEED_CLASSES).forEach(function (name, i) {
        jobs.push(new Promise(function (res) {
          _db.ref(k + '/' + slug(name)).transaction(function (cur) {
            return cur === null ? { name: name, order: i } : undefined;   /* undefined = non toccare */
          }, function () { res(); }, false);
        }));
      });
    });
    Promise.all(jobs).then(function () {
      var upd = {};
      need.forEach(function (k) { upd['seeded/' + k] = true; });
      return _db.ref('ui_settings').update(upd);
    }).then(function () { _seeding = false; }, function () { _seeding = false; });
  }

  /* ---------- navigazione ---------- */
  function rsEnsureLibri() {
    if (typeof window._ensureLibriListeners === 'function') {
      window._ensureLibriListeners();
      return;
    }
    if (state.libriCustom === null && _db) {
      state.libriCustom = {};
      _db.ref('libri/books').on('value', function (snap) {
        state.libriCustom = snap.val() || {};
        if (state.section === 'libri') renderMain();
      });
    }
    if (state.libriPreferiti === undefined && _db) {
      state.libriPreferiti = {};
      var u = state.currentUser ? state.currentUser.username : '_guest';
      _db.ref('libri/preferiti/' + u).on('value', function (snap) {
        state.libriPreferiti = snap.val() || {};
        if (state.section === 'libri') renderMain();
      });
    }
  }
  function rsGo(sec) {
    if (sec === 'libri') rsEnsureLibri();
    if (sec === 'schedepg') {
      state.schedePGViewMode = false;
      state.schedePGOpenChar = null;
      state.schedaAttivaId = null;
      state.scheda = {};
      state.companions = {};
    }
    if (sec === 'emporio' && state.section !== 'emporio') state.emporioTab = 'normale';
    if (sec === 'incantesimi') { state.scSubTab = 'catalogo'; state.scForgeOpen = false; }
    if (sec === 'incantesimi_creati') { state.scForgeOpen = false; }
    state.section = sec;
    state.sidebarOpen = false;
    closeDrawer();
    renderMain();
    try { window.scrollTo(0, 0); } catch (e) {}
  }
  function runItem(it) {
    if (it.action === 'regia') { state.regiaActive = !state.regiaActive; state.sidebarOpen = false; render(); return; }
    rsGo(it.section);
  }

  /* ---------- chrome: topbar + drawer ---------- */
  function openDrawer() {
    state.sidebarOpen = true;
    var d = document.querySelector('.rs-drawer'), b = document.querySelector('.rs-backdrop');
    if (d) d.classList.add('open'); if (b) b.classList.add('show');
  }
  function closeDrawer() {
    state.sidebarOpen = false;
    var d = document.querySelector('.rs-drawer'), b = document.querySelector('.rs-backdrop');
    if (d) d.classList.remove('open'); if (b) b.classList.remove('show');
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });

  function crumbs() {
    var out = [h('a', { text: 'Home', onclick: function () { rsGo('home'); } })];
    var sec = state.section;
    if (sec === 'home') return [h('span', { class: 'rs-crumb-cur', text: 'Home' })];
    var cat = catById(SEC2CAT[sec]);
    if (cat) {
      out.push(h('span', { class: 'rs-sep', text: '›' }));
      if (/^cat_/.test(sec)) out.push(h('span', { class: 'rs-crumb-cur', text: cardTitle(cat.cardId, cat.title) }));
      else out.push(h('a', { text: cardTitle(cat.cardId, cat.title), onclick: function () { rsGo(cat.section); } }));
    }
    var it = itemBySection(sec);
    if (it) {
      out.push(h('span', { class: 'rs-sep', text: '›' }));
      var t = cardTitle(it.cardId, it.title);
      if (sec === 'razza' || sec === 'classe' || sec === 'sottoclasse') out.push(h('a', { text: t, onclick: function () { rsGo(it.section); } }));
      else out.push(h('span', { class: 'rs-crumb-cur', text: t }));
    }
    return out;
  }

  function buildTopbar() {
    var bar = h('header', { class: 'rs-topbar' });
    bar.appendChild(h('button', { class: 'rs-menu-btn', title: 'Menu', 'aria-label': 'Apri menu', html: (typeof ICON !== 'undefined' && ICON.menu) ? ICON.menu : '☰', onclick: function () { state.sidebarOpen ? closeDrawer() : openDrawer(); } }));
    bar.appendChild(h('div', { class: 'rs-brand', onclick: function () { rsGo('home'); } }, [h('span', { class: 'rs-brand-rune', text: '⚜' }), h('span', { class: 'rs-brand-name', text: 'Il Mercante Errante' })]));
    bar.appendChild(h('nav', { class: 'rs-crumbs' }, crumbs()));
    return bar;
  }
  function buildDrawer() {
    var d = h('aside', { class: 'rs-drawer' + (state.sidebarOpen ? ' open' : '') });
    d.appendChild(h('div', { class: 'rs-drawer-head' }, [
      h('div', { class: 'rs-brand', onclick: function () { rsGo('home'); } }, [h('span', { class: 'rs-brand-rune', text: '⚜' }), h('span', { class: 'rs-brand-name', text: 'Il Mercante Errante' })]),
      h('button', { class: 'rs-drawer-close', text: '×', title: 'Chiudi', onclick: closeDrawer })
    ]));
    d.appendChild(h('div', { class: 'rs-nav' + (state.section === 'home' ? ' active' : ''), onclick: function () { rsGo('home'); } }, [h('span', { class: 'rs-nav-ico', text: '🏠' }), h('span', { text: 'Home' })]));
    var curCat = SEC2CAT[state.section];
    CATS.forEach(function (cat) {
      d.appendChild(h('div', { class: 'rs-group-title', text: cardTitle(cat.cardId, cat.title) }));
      items(cat.id).forEach(function (it) {
        var active = (it.section && (state.section === it.section || (it.section === 'razze' && state.section === 'razza') || (it.section === 'classi' && (state.section === 'classe' || state.section === 'sottoclasse'))));
        var row = h('div', { class: 'rs-nav' + (active ? ' active' : ''), onclick: function () { runItem(it); } }, [h('span', { class: 'rs-nav-ico', text: it.glyph }), h('span', { text: cardTitle(it.cardId, it.title) })]);
        if (it.action === 'regia' && state.regiaActive) row.appendChild(h('span', { class: 'rs-badge-on', text: 'ON' }));
        d.appendChild(row);
      });
    });
    var foot = h('div', { class: 'rs-drawer-foot' });
    foot.appendChild(h('button', { text: state.theme === 'dark' ? '☀  Tema chiaro' : '🌙  Tema scuro', onclick: function () { state.theme = (state.theme === 'dark' ? 'light' : 'dark'); saveToStorage(); render(); } }));
    if (typeof _authUser !== 'undefined' && _authUser) foot.appendChild(h('button', { text: '⤻  Disconnetti', onclick: function () { doSignOut(); } }));
    d.appendChild(foot);
    return d;
  }
  function buildChrome() {
    var f = document.createDocumentFragment();
    f.appendChild(buildTopbar());
    f.appendChild(h('div', { class: 'rs-backdrop' + (state.sidebarOpen ? ' show' : ''), onclick: closeDrawer }));
    f.appendChild(buildDrawer());
    startListeners();
    return f;
  }
  function rsRefreshChrome() {
    var shell = document.querySelector('.app-shell'); if (!shell) return;
    var oldBar = shell.querySelector('.rs-topbar'), oldDr = shell.querySelector('.rs-drawer');
    if (oldBar) oldBar.replaceWith(buildTopbar());
    if (oldDr) oldDr.replaceWith(buildDrawer());
  }

  /* ---------- editor card/banner (titolo + URL immagine) ---------- */
  function openCardEditor(opts) {
    /* opts: {heading, title, img, defTitle, glyph, onSave(title,img), onReset?, titleLabel} */
    var bg = h('div', { class: 'rs-modal-bg' });
    bg.addEventListener('mousedown', function (e) { if (e.target === bg) bg.remove(); });
    var m = h('div', { class: 'rs-modal' });
    m.appendChild(h('h3', { text: opts.heading || 'Modifica card' }));
    var tIn = h('input', { class: 'rs-in', type: 'text', maxlength: '60', value: opts.title || '' });
    var uIn = h('input', { class: 'rs-in', type: 'text', placeholder: 'https://… (URL diretto dell\'immagine)', value: opts.img || '' });
    var prev = h('div', { class: 'rs-prev' });
    function paintPrev() {
      var u = uIn.value.trim();
      if (u && validImg(u)) { prev.style.cssText = 'background-image:' + cssUrl(u) + ';background-size:cover;background-position:center;'; prev.textContent = ''; }
      else { prev.style.cssText = artStyle(opts.defTitle || tIn.value || 'x'); prev.textContent = opts.glyph || '🖼️'; }
    }
    uIn.addEventListener('input', paintPrev);
    m.appendChild(h('div', null, [h('label', { text: opts.titleLabel || 'Nome / titolo' }), tIn]));
    m.appendChild(h('div', null, [h('label', { text: 'URL immagine' }), uIn, h('div', { class: 'rs-hint', text: 'Incolla un link https:// a un\'immagine. Lascia vuoto per usare lo sfondo predefinito.' })]));
    m.appendChild(prev); paintPrev();
    var msg = h('div', { class: 'rs-hint', style: 'color:#ff9d92;' });
    m.appendChild(msg);
    var btns = h('div', { class: 'rs-row-btns' });
    if (opts.onReset) btns.appendChild(h('button', { class: 'rs-btn danger', text: 'Ripristina predefinito', style: 'margin-right:auto;', onclick: function () { opts.onReset(); bg.remove(); } }));
    btns.appendChild(h('button', { class: 'rs-btn', text: 'Annulla', onclick: function () { bg.remove(); } }));
    btns.appendChild(h('button', { class: 'rs-btn gold', text: 'Salva', onclick: function () {
      var t = tIn.value.trim(), u = uIn.value.trim();
      if (u && !validImg(u)) { msg.textContent = 'L\'URL deve iniziare con https://'; return; }
      if (!t) { msg.textContent = 'Il nome non può essere vuoto.'; return; }
      opts.onSave(t, u); bg.remove();
    } }));
    m.appendChild(btns);
    bg.appendChild(m); document.body.appendChild(bg); tIn.focus();
  }
  function editCfgCard(cardId, defTitle, glyph, kind) {
    openCardEditor({
      heading: kind === 'banner' ? 'Modifica banner' : 'Modifica card', title: cardTitle(cardId, defTitle), img: cardImg(cardId), defTitle: defTitle, glyph: glyph,
      onSave: function (t, u) {
        var o = {}; if (t && t !== defTitle) o.title = t; if (u) o.img = u;
        if (!_db) return;
        _db.ref('ui_settings/cards/' + cardId).set(Object.keys(o).length ? o : null);
      },
      onReset: function () { if (_db) _db.ref('ui_settings/cards/' + cardId).remove(); }
    });
  }
  /* se l'URL immagine non carica, ripristina lo sfondo predefinito */
  function imgFallback(el, url, key, glyph) {
    if (!url) return;
    var im = new Image();
    im.onerror = function () { el.style.backgroundImage = ''; el.style.cssText += artStyle(key); if (glyph != null) el.textContent = glyph; };
    im.src = url;
  }
  function editBtn(fn) {
    return h('button', { class: 'rs-edit-btn', title: 'Modifica nome e immagine', text: '✎', onclick: function (e) { e.stopPropagation(); fn(); } });
  }

  /* ---------- HOME ---------- */
  function buildSearchIndex() {
    var res = [];
    CATS.forEach(function (cat) {
      items(cat.id).forEach(function (it) { res.push({ g: 'Sezioni', t: cardTitle(it.cardId, it.title), s: cardTitle(cat.cardId, cat.title), go: function () { runItem(it); } }); });
    });
    Object.keys(DATA.races).forEach(function (id) { var d = DATA.races[id]; if (d && d.name) res.push({ g: 'Razze', t: d.name, go: function () { state.rsRaceId = id; rsGo('razza'); } }); });
    Object.keys(DATA.classes).forEach(function (id) { var d = DATA.classes[id]; if (d && d.name) res.push({ g: 'Classi', t: d.name, go: function () { state.rsClassId = id; rsGo('classe'); } }); });
    Object.keys(DATA.subclasses).forEach(function (id) { var d = DATA.subclasses[id]; if (d && d.name) res.push({ g: 'Sottoclassi', t: d.name, s: (DATA.classes[d.classId] || {}).name || '', go: function () { state.rsSubId = id; state.rsClassId = d.classId; rsGo('sottoclasse'); } }); });
    (state.armi || []).forEach(function (a) { if (a && a.nome) res.push({ g: 'Equipaggiamento', t: a.nome, go: function () { state.search = a.nome; state.emporioTab = 'normale'; rsGo('emporio'); } }); });
    (state.incantesimiAggiuntivi || []).forEach(function (sp) { if (sp && sp.nome) res.push({ g: 'Incantesimi', t: sp.nome, s: sp.scuola || '', go: function () { state.incSearch = sp.nome; rsGo('incantesimi'); } }); });
    if (typeof window.scGetApprovedCatalogSpells === 'function') {
      (window.scGetApprovedCatalogSpells() || []).forEach(function (sp) { if (sp && sp.nome) res.push({ g: 'Incantesimi Creati', t: sp.nome, s: sp.scuola || '', go: function () { state.incSearch = sp.nome; rsGo('incantesimi'); } }); });
    }
    if (dm()) (state.bestiario || []).forEach(function (b) { if (b && b.nome) res.push({ g: 'Bestiario', t: b.nome, go: function () { state.bestSearch = b.nome; rsGo('bestiario'); } }); });
    return res;
  }
  function renderHome() {
    var page = h('div', { class: 'rs-page' });
    var hero = h('div', { class: 'rs-hero' });
    var uname = (state.currentUser && state.currentUser.username) || '';
    hero.appendChild(h('div', { class: 'rs-eyebrow', text: 'Compendium del Dungeon Master' }));
    hero.appendChild(h('h1', { class: 'rs-title rs-h1', text: 'Il Mercante Errante' }));
    hero.appendChild(h('div', { class: 'rs-sub', text: uname ? 'Benvenuto, ' + uname + '. Dove vuoi andare?' : 'Dove vuoi andare?' }));
    var wrap = h('div', { class: 'rs-search-wrap' });
    wrap.appendChild(h('span', { class: 'rs-search-ico', text: '🔍' }));
    var inp = h('input', { class: 'rs-search', type: 'search', placeholder: 'Cerca ovunque: sezioni, razze, classi, oggetti, mostri…', autocomplete: 'off' });
    var box = h('div', { class: 'rs-results', style: 'display:none;' });
    var idx = null;
    inp.addEventListener('input', function () {
      var q = inp.value.trim().toLowerCase();
      box.innerHTML = '';
      if (q.length < 2) { box.style.display = 'none'; return; }
      if (!idx) idx = buildSearchIndex();
      var groups = {}, order = [];
      idx.forEach(function (r) {
        if (r.t.toLowerCase().indexOf(q) === -1) return;
        if (!groups[r.g]) { groups[r.g] = []; order.push(r.g); }
        if (groups[r.g].length < 6) groups[r.g].push(r);
      });
      if (!order.length) box.appendChild(h('div', { class: 'rs-res-item', text: 'Nessun risultato' }));
      order.forEach(function (g) {
        box.appendChild(h('div', { class: 'rs-res-grp', text: g }));
        groups[g].forEach(function (r) {
          box.appendChild(h('div', { class: 'rs-res-item', onclick: function () { r.go(); } }, [h('span', { text: r.t }), r.s ? h('small', { text: r.s }) : null]));
        });
      });
      box.style.display = 'block';
    });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Escape') { box.style.display = 'none'; inp.blur(); } });
    document.addEventListener('click', function off(e) { if (!document.body.contains(inp)) { document.removeEventListener('click', off); return; } if (!wrap.contains(e.target)) box.style.display = 'none'; });
    wrap.appendChild(inp); wrap.appendChild(box);
    hero.appendChild(wrap);
    page.appendChild(hero);

    var D = dm();
    var pills = [
      ['🛡️', 'Equipaggiamento', 'emporio'], ['🐉', D ? 'Bestiario' : 'Pet del Party', 'bestiario'], ['✨', 'Incantesimi', 'incantesimi'],
      ['🎯', 'Plancia VTT', 'tavolo'], ['⚔️', 'Iniziativa', 'iniziativa'], ['🧾', D ? 'Schede PG' : 'Scheda PG', D ? 'schedepg' : 'scheda'], ['🎲', 'Dadi', 'dadi']
    ];
    var pr = h('div', { class: 'rs-pills' });
    pills.forEach(function (p) { pr.appendChild(h('div', { class: 'rs-pill', onclick: function () { rsGo(p[2]); } }, [h('span', { text: p[0] }), h('span', { text: p[1] })])); });
    page.appendChild(pr);

    var grid = h('div', { class: 'rs-banners' });
    CATS.forEach(function (cat) {
      var img = cardImg(cat.cardId), title = cardTitle(cat.cardId, cat.title);
      var b = h('div', { class: 'rs-banner', onclick: function () { rsGo(cat.section); } });
      var bgEl = h('div', { class: 'rs-bg', style: img ? 'background-image:' + cssUrl(img) + ';' : artStyle(cat.id) });
      imgFallback(bgEl, img, cat.id); b.appendChild(bgEl);
      if (!img) b.appendChild(h('div', { class: 'rs-glyph', text: cat.glyph }));
      b.appendChild(h('div', { class: 'rs-bn-body' }, [h('div', { class: 'rs-bn-title', text: title }), h('div', { class: 'rs-bn-sub', text: cat.sub })]));
      if (D) b.appendChild(editBtn(function () { editCfgCard(cat.cardId, cat.title, cat.glyph, 'banner'); }));
      grid.appendChild(b);
    });
    page.appendChild(grid);
    return page;
  }

  /* ---------- LIVELLO 2: categoria ---------- */
  function cardEl(o) {
    /* o: {title, img, glyph, key, badge, onclick, onedit} */
    var c = h('div', { class: 'rs-card', onclick: o.onclick });
    var wrap = h('div', { class: 'rs-card-imgwrap' });
    var ci = h('div', { class: 'rs-card-img', style: o.img ? 'background-image:' + cssUrl(o.img) + ';' : artStyle(o.key || o.title), text: o.img ? '' : (o.glyph || '') });
    imgFallback(ci, o.img, o.key || o.title, o.glyph || ''); wrap.appendChild(ci);
    c.appendChild(wrap);
    c.appendChild(h('div', { class: 'rs-card-title' }, [h('span', { text: o.title }), o.badge ? h('small', { text: o.badge }) : null]));
    if (o.onedit) c.appendChild(editBtn(o.onedit));
    return c;
  }
  function pageHead(title, sub, backLabel, backFn) {
    var f = h('div');
    if (backFn) f.appendChild(h('div', { class: 'rs-back', text: '← ' + backLabel, onclick: backFn }));
    f.appendChild(h('div', { class: 'rs-pagehead' }, [h('div', null, [h('h1', { class: 'rs-title rs-h1', text: title }), sub ? h('div', { class: 'rs-sub', text: sub }) : null])]));
    return f;
  }
  function renderCategory(catId) {
    var cat = catById(catId), D = dm();
    var page = h('div', { class: 'rs-page' });
    page.appendChild(pageHead(cardTitle(cat.cardId, cat.title), cat.sub, 'Home', function () { rsGo('home'); }));
    var grid = h('div', { class: 'rs-grid' });
    items(catId).forEach(function (it) {
      var badge = (it.action === 'regia' && state.regiaActive) ? 'ON' : '';
      grid.appendChild(cardEl({
        title: cardTitle(it.cardId, it.title), img: cardImg(it.cardId), glyph: it.glyph, key: it.cardId, badge: badge,
        onclick: function () { runItem(it); },
        onedit: D ? function () { editCfgCard(it.cardId, it.title, it.glyph, 'card'); } : null
      }));
    });
    page.appendChild(grid);
    return page;
  }

  /* ---------- Razze / Classi / Sottoclassi ---------- */
  var KIND = {
    races: { one: 'Razza', plural: 'Razze', list: 'razze', detail: 'razza', glyph: '🧝', idKey: 'rsRaceId', newLabel: 'Nuova Razza' },
    classes: { one: 'Classe', plural: 'Classi', list: 'classi', detail: 'classe', glyph: '⚔️', idKey: 'rsClassId', newLabel: 'Nuova Classe' },
    subclasses: { one: 'Sottoclasse', plural: 'Sottoclassi', list: 'classi', detail: 'sottoclasse', glyph: '✦', idKey: 'rsSubId', newLabel: 'Nuova Sottoclasse' }
  };
  function sortedDocs(kind, filter) {
    var m = DATA[kind] || {};
    return Object.keys(m).filter(function (id) { return m[id] && m[id].name && (!filter || filter(m[id])); }).map(function (id) { return { id: id, d: m[id] }; })
      .sort(function (a, b) { return (a.d.name || '').localeCompare(b.d.name || '', 'it', { sensitivity: 'base' }); });
  }
  function editDocCard(kind, id) {
    var d = (DATA[kind] || {})[id]; if (!d) return;
    openCardEditor({
      heading: 'Modifica ' + KIND[kind].one, title: d.name, img: d.img || '', defTitle: d.name, glyph: KIND[kind].glyph, titleLabel: 'Nome',
      onSave: function (t, u) { _db.ref(kind + '/' + id).update({ name: t, img: u || null }); }
    });
  }
  function newDoc(kind, extra) {
    openCardEditor({
      heading: KIND[kind].newLabel, title: '', img: '', defTitle: KIND[kind].one, glyph: KIND[kind].glyph, titleLabel: 'Nome',
      onSave: function (t, u) {
        var ref = _db.ref(kind).push();
        var o = { name: t, createdAt: Date.now() }; if (u) o.img = u;
        if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
        ref.set(o);
      }
    });
  }
  function openDoc(kind, id, classId) {
    state[KIND[kind].idKey] = id;
    state.rsEdit = false;
    if (kind === 'subclasses' && classId) state.rsClassId = classId;
    rsGo(KIND[kind].detail);
  }
  function renderDocList(kind) {
    var D = dm(), K = KIND[kind];
    var cardId = kind === 'races' ? 'c_razze' : 'c_classi';
    var page = h('div', { class: 'rs-page' });
    page.appendChild(pageHead(cardTitle(cardId, K.plural), kind === 'races' ? 'Scegli una razza per aprirne la scheda' : 'Scegli una classe per aprirne la scheda e le sottoclassi', 'Compendio', function () { rsGo('cat_compendio'); }));
    var grid = h('div', { class: 'rs-grid' });
    sortedDocs(kind).forEach(function (r) {
      var nSub = kind === 'classes' ? sortedDocs('subclasses', function (s) { return s.classId === r.id; }).length : 0;
      grid.appendChild(cardEl({
        title: r.d.name, img: r.d.img, glyph: K.glyph, key: r.id, badge: nSub ? (nSub + ' sottoclassi') : '',
        onclick: function () { openDoc(kind, r.id); },
        onedit: D ? function () { editDocCard(kind, r.id); } : null
      }));
    });
    if (D) grid.appendChild(h('div', { class: 'rs-card rs-add', onclick: function () { newDoc(kind); } }, [h('div', { style: 'font-size:2.2rem;', text: '＋' }), h('div', { text: K.newLabel })]));
    page.appendChild(grid);
    if (!D && !grid.children.length) page.appendChild(h('div', { class: 'rs-empty', text: 'Nessuna voce disponibile al momento.' }));
    return page;
  }

  /* ----- blocchi ----- */
  function asArray(v) { if (Array.isArray(v)) return v; if (v && typeof v === 'object') return Object.keys(v).sort(function (a, b) { return a - b; }).map(function (k) { return v[k]; }); return []; }
  function normBlocks(doc) {
    var seen = {};
    return asArray(doc && doc.blocks).filter(function (b) { return b && b.type; }).map(function (b) {
      var bid = (b.id && typeof b.id === 'string' && !seen[b.id]) ? b.id : mkBlockId();
      seen[bid] = true;
      if (b.type === 'table') {
        var cols = asArray(b.cols).map(function (c) { return c == null ? '' : String(c); }); if (!cols.length) cols = ['Colonna 1', 'Colonna 2'];
        var rows = asArray(b.rows).map(function (r) { var a = asArray(r).map(function (c) { return c == null ? '' : String(c); }); while (a.length < cols.length) a.push(''); return a.slice(0, cols.length); });
        return { id: bid, type: 'table', cols: cols, rows: rows };
      }
      if (b.type === 'image') return { id: bid, type: 'image', url: b.url == null ? '' : String(b.url), caption: b.caption == null ? '' : String(b.caption) };
      return { id: bid, type: b.type, text: b.text == null ? '' : String(b.text) };
    });
  }
  function saveBlocks(kind, id, blocks, immediate) {
    var key = kind + '/' + id;
    if (_saveTimers[key]) { clearTimeout(_saveTimers[key]); delete _saveTimers[key]; }
    var snapLocal = JSON.parse(JSON.stringify(blocks));
    if (DATA[kind] && DATA[kind][id]) DATA[kind][id].blocks = snapLocal.length ? snapLocal : null;
    _lastLocalWrite = Date.now();
    var go = function () {
      delete _saveTimers[key];
      var clean = JSON.parse(JSON.stringify(blocks));
      if (DATA[kind] && DATA[kind][id]) DATA[kind][id].blocks = clean.length ? clean : null;
      _lastLocalWrite = Date.now();
      if (!_db) return;
      _pendingBlockWrites[key] = (_pendingBlockWrites[key] || 0) + 1;
      var done = false;
      var finish = function () {
        if (done) return;
        done = true;
        _pendingBlockWrites[key] = Math.max(0, (_pendingBlockWrites[key] || 1) - 1);
        _lastLocalWrite = Date.now();
      };
      var safety = setTimeout(finish, 6000);
      _db.ref(key + '/blocks').set(clean.length ? clean : null, function () {
        clearTimeout(safety);
        finish();
      });
    };
    if (immediate) go(); else _saveTimers[key] = setTimeout(go, 450);
  }
  function autoGrow(ta) { ta.style.height = 'auto'; ta.style.height = Math.max(110, ta.scrollHeight + 4) + 'px'; }

  function viewBlock(b) {
    if (b.type === 'title') return h('h2', { class: 'rs-b-title', text: b.text || '' });
    if (b.type === 'subtitle') return h('h3', { class: 'rs-b-sub', text: b.text || '' });
    if (b.type === 'text') return h('div', { class: 'rs-b-text', html: esc(b.text || '').replace(/\n/g, '<br>') });
    if (b.type === 'image') {
      var box = h('div');
      if (b.url && validImg(b.url)) box.appendChild(h('img', { class: 'rs-b-img', src: b.url, alt: b.caption || '', loading: 'lazy' }));
      if (b.caption) box.appendChild(h('div', { class: 'rs-b-cap', text: b.caption }));
      return box;
    }
    if (b.type === 'table') {
      var t = h('table', { class: 'rs-table' });
      var thead = h('thead'), trh = h('tr'); b.cols.forEach(function (c) { trh.appendChild(h('th', { text: c })); }); thead.appendChild(trh); t.appendChild(thead);
      var tb = h('tbody'); b.rows.forEach(function (r) { var tr = h('tr'); r.forEach(function (c) { tr.appendChild(h('td', { text: c })); }); tb.appendChild(tr); }); t.appendChild(tb);
      return h('div', { class: 'rs-table-wrap' }, [t]);
    }
    return h('div');
  }

  function editBlock(b, ctx) {
    var kindLbl = { title: 'Titolo', subtitle: 'Sottotitolo', text: 'Paragrafo', table: 'Tabella', image: 'Immagine' }[b.type] || b.type;
    var bid = b.id;
    var frame = h('div', { class: 'rs-edit-frame', 'data-block-id': bid });
    var bar = h('div', { class: 'rs-edit-bar' }, [h('span', { class: 'rs-edit-kind', text: kindLbl }), h('span', { class: 'rs-spacer' })]);
    bar.appendChild(h('button', {
      type: 'button', class: 'rs-btn sm', text: '↑', title: 'Sposta su',
      onmousedown: function (e) { e.preventDefault(); e.stopPropagation(); },
      onclick: function (e) { e.preventDefault(); e.stopPropagation(); ctx.moveById(bid, -1); }
    }));
    bar.appendChild(h('button', {
      type: 'button', class: 'rs-btn sm', text: '↓', title: 'Sposta giù',
      onmousedown: function (e) { e.preventDefault(); e.stopPropagation(); },
      onclick: function (e) { e.preventDefault(); e.stopPropagation(); ctx.moveById(bid, 1); }
    }));
    bar.appendChild(h('button', {
      type: 'button', class: 'rs-btn sm danger rs-del-block-btn', text: '🗑', title: 'Elimina blocco',
      onmousedown: function (e) { e.preventDefault(); e.stopPropagation(); },
      onclick: function (e) { e.preventDefault(); e.stopPropagation(); ctx.removeById(bid); }
    }));
    frame.appendChild(bar);
    if (b.type === 'title' || b.type === 'subtitle') {
      var inp = h('input', { class: 'rs-in', type: 'text', value: b.text || '', placeholder: 'Testo del ' + kindLbl.toLowerCase() });
      inp.addEventListener('input', function () { b.text = inp.value; ctx.save(); }); frame.appendChild(inp);
    } else if (b.type === 'text') {
      var ta = h('textarea', { class: 'rs-ta', placeholder: 'Scrivi qui il testo…' }); ta.value = b.text || '';
      ta.addEventListener('input', function () { b.text = ta.value; autoGrow(ta); ctx.save(); }); frame.appendChild(ta);
      setTimeout(function () { autoGrow(ta); }, 0);
    } else if (b.type === 'image') {
      var u = h('input', { class: 'rs-in', type: 'text', value: b.url || '', placeholder: 'https://… URL immagine' });
      var cap = h('input', { class: 'rs-in', type: 'text', value: b.caption || '', placeholder: 'Didascalia (opzionale)', style: 'margin-top:0.4rem;' });
      var pv = h('div', { style: 'margin-top:0.5rem;' });
      function paintImg() { pv.innerHTML = ''; if (u.value && validImg(u.value.trim())) pv.appendChild(h('img', { class: 'rs-b-img', src: u.value.trim(), style: 'max-height:260px;' })); }
      u.addEventListener('input', function () { b.url = u.value.trim(); paintImg(); ctx.save(); });
      cap.addEventListener('input', function () { b.caption = cap.value; ctx.save(); });
      frame.appendChild(u); frame.appendChild(cap); frame.appendChild(pv); paintImg();
    } else if (b.type === 'table') {
      var wrapT = h('div', { class: 'rs-table-wrap' }), tbl = h('table', { class: 'rs-table' });
      function build() {
        tbl.innerHTML = '';
        var th = h('thead'), trh = h('tr');
        b.cols.forEach(function (c, ci) {
          var ci_in = h('input', { type: 'text', value: c, placeholder: 'Colonna' }); ci_in.addEventListener('input', function () { b.cols[ci] = ci_in.value; ctx.save(); });
          var del = h('button', { type: 'button', class: 'rs-btn sm danger', text: '✕', title: 'Elimina colonna', style: 'margin-top:4px;', onmousedown: function (e) { e.preventDefault(); e.stopPropagation(); }, onclick: function (e) { e.preventDefault(); e.stopPropagation(); if (b.cols.length <= 1) return; b.cols.splice(ci, 1); b.rows.forEach(function (r) { r.splice(ci, 1); }); ctx.save(true); build(); } });
          trh.appendChild(h('th', null, [ci_in, del]));
        });
        trh.appendChild(h('th', { text: '' })); th.appendChild(trh); tbl.appendChild(th);
        var tb = h('tbody');
        b.rows.forEach(function (r, ri) {
          var tr = h('tr');
          r.forEach(function (cv, ci) { var cin = h('input', { type: 'text', value: cv }); cin.addEventListener('input', function () { b.rows[ri][ci] = cin.value; ctx.save(); }); tr.appendChild(h('td', null, [cin])); });
          tr.appendChild(h('td', null, [h('button', { type: 'button', class: 'rs-btn sm danger', text: '✕', title: 'Elimina riga', onmousedown: function (e) { e.preventDefault(); e.stopPropagation(); }, onclick: function (e) { e.preventDefault(); e.stopPropagation(); b.rows.splice(ri, 1); ctx.save(true); build(); } })]));
          tb.appendChild(tr);
        });
        tbl.appendChild(tb);
      }
      build(); wrapT.appendChild(tbl); frame.appendChild(wrapT);
      var tools = h('div', { class: 'rs-edit-bar', style: 'margin-top:0.55rem;margin-bottom:0;' });
      tools.appendChild(h('button', { type: 'button', class: 'rs-btn sm', text: '＋ Riga', onclick: function (e) { e.preventDefault(); e.stopPropagation(); b.rows.push(b.cols.map(function () { return ''; })); ctx.save(true); build(); } }));
      tools.appendChild(h('button', { type: 'button', class: 'rs-btn sm', text: '＋ Colonna', onclick: function (e) { e.preventDefault(); e.stopPropagation(); b.cols.push('Nuova'); b.rows.forEach(function (r) { r.push(''); }); ctx.save(true); build(); } }));
      tools.appendChild(h('button', { type: 'button', class: 'rs-btn sm', text: '⚡ Progressione livelli 1–20', title: 'Riempie la tabella con Livello / Bonus competenza / Privilegi', onclick: function (e) {
        e.preventDefault(); e.stopPropagation();
        if (b.rows.some(function (r) { return r.some(function (c) { return c; }); }) && !confirm('Sostituire il contenuto attuale della tabella?')) return;
        b.cols = ['Livello', 'Bonus Competenza', 'Privilegi']; b.rows = [];
        for (var l = 1; l <= 20; l++) b.rows.push([String(l), '+' + (Math.ceil(l / 4) + 1), '']);
        ctx.save(true); build();
      } }));
      frame.appendChild(tools);
    }
    return frame;
  }

  function renderDoc(kind) {
    var K = KIND[kind], D = dm();
    var id = state[K.idKey];
    var doc = (DATA[kind] || {})[id];
    var page = h('div', { class: 'rs-page' });
    var backLabel, backFn;
    if (kind === 'subclasses') {
      var pc = doc && DATA.classes[doc.classId];
      backLabel = (pc && pc.name) || 'Classi';
      backFn = function () { if (doc && doc.classId) { state.rsClassId = doc.classId; rsGo('classe'); } else rsGo('classi'); };
    } else { backLabel = K.plural; backFn = function () { rsGo(K.list); }; }
    page.appendChild(h('div', { class: 'rs-back', text: '← ' + backLabel, onclick: backFn }));
    if (!doc) { page.appendChild(h('div', { class: 'rs-empty', text: 'Scheda non trovata (potrebbe essere in caricamento o eliminata).' })); return page; }

    var docKey = kind + '/' + id;
    var blocks = normBlocks(doc);
    doc.blocks = blocks.length ? blocks : null;

    var hero = h('div', { class: 'rs-doc-hero' });
    if (doc.img && validImg(doc.img)) {
      var bgEl = h('div', { class: 'rs-bg', style: 'background-image:' + cssUrl(doc.img) + ';' });
      var probe = new Image();
      probe.onerror = function () { if (bgEl.parentNode) bgEl.remove(); };
      probe.src = doc.img;
      hero.appendChild(bgEl);
    }
    var hb = h('div', { class: 'rs-doc-hero-body' });
    hb.appendChild(h('div', null, [h('div', { class: 'rs-edit-kind', style: 'color:var(--gold);margin-bottom:0.3rem;', text: K.one }), h('h1', { class: 'rs-title rs-h1', text: doc.name })]));
    if (D) {
      var act = h('div', { style: 'display:flex;gap:0.5rem;flex-wrap:wrap;' });
      act.appendChild(h('button', { type: 'button', class: 'rs-btn', text: '✎ Nome e immagine', onclick: function () { editDocCard(kind, id); } }));
      act.appendChild(h('button', { type: 'button', class: 'rs-btn' + (state.rsEdit ? ' gold' : ''), text: state.rsEdit ? '✔ Fine modifica' : '✎ Modifica contenuto', onclick: function () {
        if (state.rsEdit && _saveTimers[docKey]) saveBlocks(kind, id, blocks, true);
        state.rsEdit = !state.rsEdit;
        renderMain();
      } }));
      act.appendChild(h('button', { type: 'button', class: 'rs-btn danger', text: '🗑 Elimina', onclick: function () {
        var extra = (kind === 'classes' && sortedDocs('subclasses', function (s) { return s.classId === id; }).length) ? '\n\nATTENZIONE: verranno eliminate anche le sue sottoclassi.' : '';
        if (!confirm('Eliminare "' + doc.name + '"?' + extra)) return;
        if (kind === 'classes') sortedDocs('subclasses', function (s) { return s.classId === id; }).forEach(function (s) { _db.ref('subclasses/' + s.id).remove(); });
        _db.ref(kind + '/' + id).remove();
        state.rsEdit = false; backFn();
      } }));
      hb.appendChild(act);
    }
    hero.appendChild(hb); page.appendChild(hero);

    var editing = D && state.rsEdit;
    var blocksWrap = h('div', { class: 'rs-blocks' });
    var undoBtn = null;
    function syncUndoBtn() {
      if (!undoBtn) return;
      var st = _blockUndo[docKey] || [];
      if (st.length) {
        undoBtn.style.display = 'inline-flex';
        undoBtn.textContent = '↶ Annulla eliminazione' + (st.length > 1 ? ' (' + st.length + ')' : '');
      } else {
        undoBtn.style.display = 'none';
      }
    }
    function idxOfId(bid) {
      for (var k = 0; k < blocks.length; k++) if (blocks[k] && blocks[k].id === bid) return k;
      return -1;
    }
    var ctx = {
      save: function (imm) { saveBlocks(kind, id, blocks, imm); },
      moveById: function (bid, d) {
        var i = idxOfId(bid); if (i === -1) return;
        var j = i + d; if (j < 0 || j >= blocks.length) return;
        var t = blocks[i]; blocks[i] = blocks[j]; blocks[j] = t;
        saveBlocks(kind, id, blocks, true); paint();
      },
      removeById: function (bid) {
        var i = idxOfId(bid); if (i === -1) return;
        var removed = JSON.parse(JSON.stringify(blocks[i]));
        if (!_blockUndo[docKey]) _blockUndo[docKey] = [];
        _blockUndo[docKey].push({ block: removed, index: i });
        if (_blockUndo[docKey].length > 20) _blockUndo[docKey].shift();
        blocks.splice(i, 1);
        saveBlocks(kind, id, blocks, true);
        paint();
      },
      undoRemove: function () {
        var st = _blockUndo[docKey];
        if (!st || !st.length) return;
        var last = st.pop();
        var restored = last.block;
        if (!restored.id || idxOfId(restored.id) !== -1) restored.id = mkBlockId();
        var pos = Math.min(Math.max(0, last.index), blocks.length);
        blocks.splice(pos, 0, restored);
        saveBlocks(kind, id, blocks, true);
        paint();
      }
    };
    function paint() {
      blocksWrap.innerHTML = '';
      if (!blocks.length) blocksWrap.appendChild(h('div', { class: 'rs-empty', text: editing ? 'Nessun contenuto. Aggiungi il primo blocco qui sotto.' : 'Nessun contenuto ancora.' }));
      blocks.forEach(function (b) { blocksWrap.appendChild(h('div', { class: 'rs-block', 'data-block-id': b.id }, [editing ? editBlock(b, ctx) : viewBlock(b)])); });
      syncUndoBtn();
    }
    if (editing) {
      undoBtn = h('button', {
        type: 'button', class: 'rs-btn sm rs-undo-block-btn', style: 'margin-left:auto;display:none;',
        text: '↶ Annulla eliminazione', title: 'Ripristina l\'ultimo blocco eliminato',
        onmousedown: function (e) { e.preventDefault(); e.stopPropagation(); },
        onclick: function (e) { e.preventDefault(); e.stopPropagation(); ctx.undoRemove(); }
      });
    }
    paint();
    page.appendChild(blocksWrap);
    if (editing) {
      var add = h('div', { class: 'rs-addbar' }, [h('span', { text: 'Aggiungi blocco:' })]);
      [['title', 'Titolo'], ['subtitle', 'Sottotitolo'], ['text', 'Paragrafo'], ['table', 'Tabella'], ['image', 'Immagine']].forEach(function (t) {
        add.appendChild(h('button', { type: 'button', class: 'rs-btn sm', text: '＋ ' + t[1], onclick: function (e) {
          e.preventDefault(); e.stopPropagation();
          var nb = { id: mkBlockId(), type: t[0] };
          if (t[0] === 'table') { nb.cols = ['Colonna 1', 'Colonna 2']; nb.rows = [['', ''], ['', '']]; }
          else if (t[0] === 'image') { nb.url = ''; nb.caption = ''; } else nb.text = '';
          blocks.push(nb); saveBlocks(kind, id, blocks, true); paint();
        } }));
      });
      if (undoBtn) add.appendChild(undoBtn);
      syncUndoBtn();
      page.appendChild(add);
    }

    if (kind === 'classes') {
      page.appendChild(h('div', { class: 'rs-section-h' }, [h('span', { text: 'Sottoclassi' })]));
      var grid = h('div', { class: 'rs-grid' });
      sortedDocs('subclasses', function (s) { return s.classId === id; }).forEach(function (s) {
        grid.appendChild(cardEl({ title: s.d.name, img: s.d.img, glyph: '✦', key: s.id, onclick: function () { openDoc('subclasses', s.id, id); }, onedit: D ? function () { editDocCard('subclasses', s.id); } : null }));
      });
      if (D) grid.appendChild(h('div', { class: 'rs-card rs-add', onclick: function () { newDoc('subclasses', { classId: id }); } }, [h('div', { style: 'font-size:2.2rem;', text: '＋' }), h('div', { text: 'Nuova Sottoclasse' })]));
      page.appendChild(grid);
      if (!D && !grid.children.length) page.appendChild(h('div', { class: 'rs-empty', text: 'Nessuna sottoclasse ancora.' }));
    }
    return page;
  }

  /* ============================================================
     CALENDARIO (Strumenti Master)
     Nodo Firebase isolato: calendar/campaigns + calendar/sessions
     ============================================================ */
  var CAL_MONTHS = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
  var CAL_WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
  var CAL_COLORS = ['#D4AF37', '#5B9BD5', '#C96A5B', '#6FA86F', '#9A6FD1', '#D08A3E'];
  var CAL_LANES = { principale: 'Principale', secondaria: 'Secondaria' };
  var CAL_STATUS = { in_corso: 'In corso', prenotata: 'Prenotata', conclusa: 'Conclusa' };
  var CAL_TL_PX = 28;        /* pixel per sessione sulla timeline */
  var CAL_TL_PAD = 10;       /* padding orizzontale interno della corsia */
  var CAL_TL_BAR_MIN = 250;  /* larghezza minima visiva di una barra (allineata a .rs-tl-bar min-width) */
  var CAL_TL_BAR_COMPACT = 300; /* sotto questa larghezza la barra usa il layout compatto */
  var CAL_TL_MAX_OFFSET = 999;
  var _cal = {
    campaigns: {},
    sessions: {},
    listening: false,
    loaded: false,
    view: 'month',
    monthDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    dayDate: new Date(),
    filterLane: 'all',
    filterStatus: 'all',
    filterCalLane: 'all'
  };

  function calPad(n) { return (n < 10 ? '0' : '') + n; }
  function calDateKey(d) { return d.getFullYear() + '-' + calPad(d.getMonth() + 1) + '-' + calPad(d.getDate()); }
  function calParseKey(s) {
    var p = String(s || '').split('-');
    if (p.length !== 3) return null;
    var y = parseInt(p[0], 10), m = parseInt(p[1], 10), d = parseInt(p[2], 10);
    if (!y || !m || !d) return null;
    return new Date(y, m - 1, d);
  }
  function calFormatDateKey(key) {
    var d = calParseKey(key);
    if (!d) return key || '—';
    return CAL_WEEKDAYS[(d.getDay() + 6) % 7] + ' ' + d.getDate() + ' ' + CAL_MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  }
  function calNormLane(v) { return v === 'secondaria' ? 'secondaria' : 'principale'; }
  function calNormStatus(v) { return CAL_STATUS[v] ? v : 'in_corso'; }
  function calPlanned(c) {
    var n = parseInt(c && c.sessionsPlanned, 10);
    if (!isFinite(n) || n < 1) n = 1;
    return Math.min(n, 999);
  }
  function calClampOffset(v) {
    var n = parseInt(v, 10);
    if (!isFinite(n) || n < 0) n = 0;
    return Math.min(n, CAL_TL_MAX_OFFSET);
  }
  function calStartOffset(c) {
    return calClampOffset(c && c.startOffset);
  }
  function calDone(c) {
    var n = parseInt(c && c.sessionsDone, 10);
    if (!isFinite(n) || n < 0) n = 0;
    return n;
  }
  function calPct(c) {
    var p = calPlanned(c), d = calDone(c);
    if (!p) return 0;
    return Math.max(0, Math.min(100, Math.round((d / p) * 100)));
  }
  function calInitials(t) {
    var parts = String(t == null ? '' : t).trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
  }
  function calLogoEl(camp, sizeClass) {
    var c = camp || {};
    var title = c.title || c.name || '?';
    var color = c.color || CAL_COLORS[0];
    var el = h('div', { class: 'rs-camp-logo ' + (sizeClass || 'sz-tl') });
    if (c.logo && validImg(c.logo)) {
      var im = h('img', { src: c.logo, alt: title, loading: 'lazy' });
      im.addEventListener('error', function () {
        el.innerHTML = '';
        el.style.background = 'linear-gradient(135deg,' + color + ',rgba(20,20,26,0.92))';
        el.textContent = calInitials(title);
      });
      el.appendChild(im);
    } else {
      el.style.background = 'linear-gradient(135deg,' + color + ',rgba(20,20,26,0.92))';
      el.textContent = calInitials(title);
    }
    return el;
  }
  function calBadgeLane(lane) {
    var l = calNormLane(lane);
    return h('span', { class: 'rs-badge-pill rs-badge-lane-' + l, text: CAL_LANES[l] });
  }
  function calBadgeStatus(st) {
    var s = calNormStatus(st);
    return h('span', { class: 'rs-badge-pill rs-badge-st-' + s, text: CAL_STATUS[s] });
  }
  function calLinkify(text) {
    var s = esc(String(text == null ? '' : text));
    return s.replace(/(https?:\/\/[^\s<]+)/g, function (m) {
      var trail = '';
      while (/[.,;:!?)]$/.test(m)) { trail = m.slice(-1) + trail; m = m.slice(0, -1); }
      if (!m) return trail;
      return '<a href="' + m + '" target="_blank" rel="noopener noreferrer">' + m + '</a>' + trail;
    });
  }
  function calSelect(opts, current) {
    var s = h('select', { class: 'rs-in' });
    opts.forEach(function (o) {
      var op = h('option', { value: o[0], text: o[1] });
      if (String(o[0]) === String(current == null ? '' : current)) op.selected = true;
      s.appendChild(op);
    });
    return s;
  }
  function calField(labelText, el, full) {
    return h('div', { class: full ? 'rs-form-full' : '' }, [h('label', { text: labelText }), el]);
  }
  function calBtn(text, title, fn, cls, stop) {
    var b = h('button', { type: 'button', class: cls || 'rs-btn sm', text: text, title: title || '' });
    if (stop) b.addEventListener('mousedown', function (e) { e.preventDefault(); e.stopPropagation(); });
    b.addEventListener('click', function (e) {
      if (stop) { e.preventDefault(); e.stopPropagation(); }
      fn(e);
    });
    return b;
  }
  function calSegBtn(label, active, fn) {
    var b = h('button', { type: 'button', class: 'rs-seg-btn' + (active ? ' active' : ''), text: label });
    b.addEventListener('click', function (e) { e.preventDefault(); fn(); });
    return b;
  }
  function calRerender() {
    if (state.section !== 'calendario') return;
    try { renderMain(); } catch (e) {}
  }
  function calRefreshUI() {
    if (state.section !== 'calendario') return;
    if (document.querySelector('.rs-modal-bg')) return;
    calRerender();
  }
  function calEnsureListeners() {
    if (_cal.listening || typeof _db === 'undefined' || !_db) return;
    _cal.listening = true;
    try {
      _db.ref('calendar/campaigns').on('value', function (snap) {
        _cal.campaigns = snap.val() || {};
        _cal.loaded = true;
        calRefreshUI();
        npcArchRefreshUI();
      });
      _db.ref('calendar/sessions').on('value', function (snap) {
        _cal.sessions = snap.val() || {};
        calRefreshUI();
      });
    } catch (e) { _cal.listening = false; }
  }
  function calCampaignsArr() {
    var out = [];
    Object.keys(_cal.campaigns || {}).forEach(function (id) {
      var raw = _cal.campaigns[id] || {};
      var c = {};
      Object.keys(raw).forEach(function (k) { c[k] = raw[k]; });
      c.id = id;
      out.push(c);
    });
    out.sort(function (a, b) {
      var ao = (a.order == null || isNaN(+a.order)) ? 1e15 : +a.order;
      var bo = (b.order == null || isNaN(+b.order)) ? 1e15 : +b.order;
      if (ao !== bo) return ao - bo;
      return String(a.title || '').localeCompare(String(b.title || ''), 'it');
    });
    return out;
  }
  function calSessionsArr() {
    var out = [];
    Object.keys(_cal.sessions || {}).forEach(function (id) {
      var raw = _cal.sessions[id] || {};
      var s = {};
      Object.keys(raw).forEach(function (k) { s[k] = raw[k]; });
      s.id = id;
      out.push(s);
    });
    out.sort(function (a, b) {
      var da = String(a.date || ''), db = String(b.date || '');
      if (da !== db) return da < db ? -1 : 1;
      var ta = String(a.time || '99:99'), tb = String(b.time || '99:99');
      if (ta !== tb) return ta < tb ? -1 : 1;
      return String(a.title || '').localeCompare(String(b.title || ''), 'it');
    });
    return out;
  }
  function calSessCamp(s) { return (s && s.campaignId && _cal.campaigns[s.campaignId]) ? _cal.campaigns[s.campaignId] : null; }
  function calSessCampName(s) {
    var c = calSessCamp(s);
    if (c && c.title) return c.title;
    return (s && (s.campaignTitle || s.title)) || 'Sessione';
  }
  function calSessLane(s) {
    var c = calSessCamp(s);
    return calNormLane((c && c.lane) || (s && s.lane));
  }
  function calSessColor(s) {
    var c = calSessCamp(s);
    return (c && c.color) || (s && s.color) || CAL_COLORS[0];
  }
  function calSessMaster(s) {
    var c = calSessCamp(s);
    return (s && s.master) || (c && c.master) || '';
  }
  function calProgressEl(c) {
    var planned = calPlanned(c), done = calDone(c), pct = calPct(c);
    var wrap = h('div', { class: 'rs-camp-prog-wrap' });
    wrap.appendChild(h('div', { class: 'rs-camp-prog-lbl' }, [
      h('span', { text: 'Sessioni' }),
      h('span', { text: done + ' / ' + planned + ' (' + pct + '%)' })
    ]));
    var bar = h('div', { class: 'rs-camp-prog-bar' });
    var fill = h('div');
    fill.style.width = pct + '%';
    bar.appendChild(fill);
    wrap.appendChild(bar);
    return wrap;
  }
  function calResizeImageFile(file, cb) {
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var max = 240;
        var w = img.naturalWidth || img.width || max;
        var h0 = img.naturalHeight || img.height || max;
        var sc = Math.min(1, max / Math.max(w, h0));
        var cw = Math.max(1, Math.round(w * sc));
        var ch = Math.max(1, Math.round(h0 * sc));
        var cv = document.createElement('canvas');
        cv.width = cw; cv.height = ch;
        var ctx = cv.getContext('2d');
        if (!ctx) { cb(''); return; }
        ctx.fillStyle = '#1b1b22';
        ctx.fillRect(0, 0, cw, ch);
        ctx.drawImage(img, 0, 0, cw, ch);
        var out = '';
        try { out = cv.toDataURL('image/webp', 0.84); } catch (e) { out = ''; }
        if (!out || out.indexOf('data:image/webp') !== 0) {
          try { out = cv.toDataURL('image/jpeg', 0.84); } catch (e2) { out = cv.toDataURL('image/png'); }
        }
        cb(out);
      };
      img.onerror = function () { cb(''); };
      img.src = fr.result;
    };
    fr.onerror = function () { cb(''); };
    fr.readAsDataURL(file);
  }

  /* ----- scritture (solo DM/Admin) ----- */
  function calSaveCampaign(id, data) {
    if (!dm()) return;
    if (!_db) return;
    if (!id) {
      var ref = _db.ref('calendar/campaigns').push();
      ref.set(data, function () { calRefreshUI(); });
    } else {
      _db.ref('calendar/campaigns/' + id).set(data, function () { calRefreshUI(); });
    }
  }
  function calDeleteCampaign(id) {
    if (!dm()) return;
    if (!_db || !id) return;
    _db.ref('calendar/campaigns/' + id).remove(function () { calRefreshUI(); });
  }
  function calSwapCampaignOrder(id, dir) {
    if (!dm()) return;
    if (!_db || !id) return;
    var target = _cal.campaigns[id];
    if (!target) return;
    var lane = calNormLane(target.lane);
    var list = calCampaignsArr().filter(function (c) { return calNormLane(c.lane) === lane; });
    var idx = -1;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) { idx = i; break; }
    if (idx === -1) return;
    var j = idx + dir;
    if (j < 0 || j >= list.length) return;
    var tmp = list[idx]; list[idx] = list[j]; list[j] = tmp;
    var upd = {};
    list.forEach(function (c, k) { upd[c.id + '/order'] = k + 1; });
    _db.ref('calendar/campaigns').update(upd);
  }
  function calToggleCampaignLane(id) {
    if (!dm()) return;
    if (!_db || !id) return;
    var target = _cal.campaigns[id];
    if (!target) return;
    var next = calNormLane(target.lane) === 'principale' ? 'secondaria' : 'principale';
    _db.ref('calendar/campaigns/' + id).update({ lane: next, order: Date.now(), updatedAt: Date.now() });
  }
  function calSetCampaignStartOffset(id, offset) {
    if (!dm()) return;
    if (!_db || !id || !_cal.campaigns[id]) return;
    var n = calClampOffset(offset);
    _cal.campaigns[id].startOffset = n;
    _db.ref('calendar/campaigns/' + id).update({ startOffset: n, updatedAt: Date.now() });
    calRefreshUI();
  }
  function calSaveSession(id, data) {
    if (!dm()) return;
    if (!_db) return;
    if (!id) {
      var ref = _db.ref('calendar/sessions').push();
      ref.set(data, function () { calRefreshUI(); });
    } else {
      _db.ref('calendar/sessions/' + id).set(data, function () { calRefreshUI(); });
    }
  }
  function calDeleteSession(id) {
    if (!dm()) return;
    if (!_db || !id) return;
    _db.ref('calendar/sessions/' + id).remove(function () { calRefreshUI(); });
  }

  /* ----- modale campagna (CRUD) ----- */
  function calOpenCampaignModal(camp) {
    if (!dm()) return;
    var isEdit = !!(camp && camp.id);
    var existing = isEdit ? (_cal.campaigns[camp.id] || camp) : null;
    var stateLogo = (existing && existing.logo && validImg(existing.logo)) ? existing.logo : '';
    var colorVal = (existing && existing.color) || CAL_COLORS[0];

    var bg = h('div', { class: 'rs-modal-bg' });
    function onKey(e) { if (e.key === 'Escape') close(); }
    function close() { document.removeEventListener('keydown', onKey); if (bg.parentNode) bg.remove(); }
    bg.addEventListener('mousedown', function (e) { if (e.target === bg) close(); });
    document.addEventListener('keydown', onKey);
    var m = h('div', { class: 'rs-modal rs-modal-lg' });
    m.appendChild(h('h3', { text: isEdit ? 'Modifica campagna' : 'Nuova campagna' }));

    var tIn = h('input', { class: 'rs-in', type: 'text', maxlength: '80', placeholder: 'Nome della campagna', value: (existing && existing.title) || '' });
    var laneSel = calSelect([['principale', 'Principale'], ['secondaria', 'Secondaria']], calNormLane(existing && existing.lane));
    var statusSel = calSelect([['in_corso', 'In corso'], ['prenotata', 'Prenotata'], ['conclusa', 'Conclusa']], calNormStatus(existing && existing.status));
    var masterIn = h('input', { class: 'rs-in', type: 'text', maxlength: '60', placeholder: 'Master', value: (existing && existing.master) || '' });
    var coMasterIn = h('input', { class: 'rs-in', type: 'text', maxlength: '60', placeholder: 'Co-Master (opzionale)', value: (existing && existing.coMaster) || '' });
    var plannedIn = h('input', { class: 'rs-in', type: 'number', min: '1', max: '999', step: '1', value: String(existing && existing.sessionsPlanned != null ? existing.sessionsPlanned : 1) });
    var doneIn = h('input', { class: 'rs-in', type: 'number', min: '0', max: '999', step: '1', value: String(existing && existing.sessionsDone != null ? existing.sessionsDone : 0) });
    var offsetIn = h('input', { class: 'rs-in', type: 'number', min: '0', max: String(CAL_TL_MAX_OFFSET), step: '1', title: '0 = inizio timeline; 1 unità = 1 sessione (28 px)', value: String(calStartOffset(existing || {})) });
    var descIn = h('textarea', { class: 'rs-ta', placeholder: 'Presentazione della campagna, ambientazione, sinossi, link utili...' });
    descIn.value = (existing && existing.description) || '';

    var swatchesWrap = h('div', { class: 'rs-color-swatches' });
    var swatchBtns = [];
    var colorPick = h('input', { type: 'color', value: colorVal, title: 'Colore personalizzato', style: 'width:30px;height:30px;padding:0;border:none;border-radius:8px;background:transparent;cursor:pointer;' });
    function syncSwatches() {
      swatchBtns.forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-color') === colorVal); });
      if (colorPick.value !== colorVal) colorPick.value = colorVal;
    }
    CAL_COLORS.forEach(function (col) {
      var b = h('button', { type: 'button', class: 'rs-swatch', title: col, 'data-color': col, style: 'background:' + col + ';' });
      b.addEventListener('click', function (e) { e.preventDefault(); colorVal = col; syncSwatches(); paintPrev(); });
      swatchBtns.push(b);
      swatchesWrap.appendChild(b);
    });
    colorPick.addEventListener('input', function () { colorVal = colorPick.value; syncSwatches(); paintPrev(); });
    swatchesWrap.appendChild(colorPick);
    syncSwatches();

    var prevHold = h('div');
    function paintPrev() {
      prevHold.innerHTML = '';
      prevHold.appendChild(calLogoEl({ title: tIn.value.trim() || 'Campagna', color: colorVal, logo: stateLogo }, 'sz-hero'));
    }
    tIn.addEventListener('input', paintPrev);

    var picker = h('div', { class: 'rs-logo-picker' });
    picker.appendChild(prevHold);
    var pickCol = h('div', { style: 'display:flex;flex-direction:column;gap:0.45rem;flex:1;min-width:190px;' });
    var uIn = h('input', { class: 'rs-in', type: 'text', placeholder: 'https://... URL immagine (opzionale)', value: stateLogo && /^https?:/i.test(stateLogo) ? stateLogo : '' });
    var fIn = h('input', { type: 'file', accept: 'image/*', style: 'font-size:12px;color:var(--text-muted);' });
    var logoHint = h('div', { class: 'rs-hint', text: 'Carica un file (ridimensionato max 240x240, WebP/JPEG 0.84) oppure incolla un URL https://. Senza logo: iniziali sul colore scelto.' });
    var msg = h('div', { class: 'rs-hint', style: 'color:#ff9d92;' });
    uIn.addEventListener('input', function () {
      var v = uIn.value.trim();
      stateLogo = (v && validImg(v)) ? v : '';
      paintPrev();
    });
    fIn.addEventListener('change', function () {
      var f = fIn.files && fIn.files[0];
      if (!f) return;
      msg.textContent = '';
      calResizeImageFile(f, function (dataUrl) {
        if (!dataUrl) { msg.textContent = 'Impossibile elaborare l\'immagine selezionata.'; return; }
        stateLogo = dataUrl;
        uIn.value = '';
        paintPrev();
      });
    });
    var clearLogoBtn = calBtn('Rimuovi logo', 'Rimuove il logo e usa le iniziali', function () {
      stateLogo = ''; uIn.value = ''; fIn.value = ''; paintPrev();
    }, 'rs-btn sm');
    pickCol.appendChild(uIn);
    pickCol.appendChild(fIn);
    pickCol.appendChild(h('div', { style: 'display:flex;gap:0.5rem;align-items:center;flex-wrap:wrap;' }, [clearLogoBtn, logoHint]));
    picker.appendChild(pickCol);
    paintPrev();

    var grid = h('div', { class: 'rs-form-grid' });
    grid.appendChild(calField('Titolo campagna', tIn, true));
    grid.appendChild(calField('Linea', laneSel));
    grid.appendChild(calField('Stato', statusSel));
    grid.appendChild(calField('Master', masterIn));
    grid.appendChild(calField('Co-Master (opzionale)', coMasterIn));
    grid.appendChild(calField('Sessioni pianificate', plannedIn));
    grid.appendChild(calField('Sessioni completate', doneIn));
    grid.appendChild(calField('Inizio su timeline (sessione)', offsetIn));
    grid.appendChild(calField('Colore campagna', swatchesWrap, true));
    grid.appendChild(calField('Logo campagna', picker, true));
    grid.appendChild(calField('Presentazione', descIn, true));
    m.appendChild(grid);
    m.appendChild(msg);

    var btns = h('div', { class: 'rs-row-btns' });
    if (isEdit) {
      btns.appendChild(calBtn('🗑 Elimina', 'Elimina campagna', function () {
        if (!confirm('Eliminare la campagna "' + ((existing && existing.title) || '') + '"? Le sessioni già inserite resteranno nel calendario.')) return;
        close();
        calDeleteCampaign(camp.id);
      }, 'rs-btn danger', false));
      btns.firstChild.style.marginRight = 'auto';
    }
    btns.appendChild(calBtn('Annulla', 'Chiudi senza salvare', close, 'rs-btn', false));
    btns.appendChild(calBtn('Salva', 'Salva campagna', function () {
      var title = tIn.value.trim();
      if (!title) { msg.textContent = 'Il titolo della campagna è obbligatorio.'; tIn.focus(); return; }
      var u = uIn.value.trim();
      if (u && !validImg(u)) { msg.textContent = 'L\'URL immagine deve iniziare con https://'; return; }
      if (u) stateLogo = u;
      var planned = parseInt(plannedIn.value, 10);
      if (!isFinite(planned) || planned < 1) planned = 1;
      if (planned > 999) planned = 999;
      var done = parseInt(doneIn.value, 10);
      if (!isFinite(done) || done < 0) done = 0;
      var data = {
        title: title,
        lane: calNormLane(laneSel.value),
        status: calNormStatus(statusSel.value),
        master: masterIn.value.trim(),
        coMaster: coMasterIn.value.trim(),
        sessionsPlanned: planned,
        sessionsDone: done,
        startOffset: calClampOffset(offsetIn.value),
        color: colorVal,
        logo: stateLogo || null,
        description: descIn.value.trim(),
        order: existing && existing.order != null ? existing.order : Date.now(),
        createdAt: existing && existing.createdAt ? existing.createdAt : Date.now(),
        updatedAt: Date.now()
      };
      close();
      calSaveCampaign(isEdit ? camp.id : null, data);
    }, 'rs-btn gold', false));
    m.appendChild(btns);
    bg.appendChild(m);
    document.body.appendChild(bg);
    setTimeout(function () { try { tIn.focus(); } catch (e) {} }, 30);
  }

  /* ----- presentazione completa campagna ----- */
  function calOpenPresentation(camp) {
    if (!camp) return;
    var c = camp;
    if (camp.id && _cal.campaigns[camp.id]) {
      var raw = _cal.campaigns[camp.id];
      c = {};
      Object.keys(raw).forEach(function (k) { c[k] = raw[k]; });
      c.id = camp.id;
    }
    var lane = calNormLane(c.lane), st = calNormStatus(c.status), color = c.color || CAL_COLORS[0];
    var bg = h('div', { class: 'rs-modal-bg' });
    function onKey(e) { if (e.key === 'Escape') close(); }
    function close() { document.removeEventListener('keydown', onKey); if (bg.parentNode) bg.remove(); }
    bg.addEventListener('mousedown', function (e) { if (e.target === bg) close(); });
    document.addEventListener('keydown', onKey);
    var m = h('div', { class: 'rs-modal rs-modal-lg' });

    var hero = h('div', { class: 'rs-pres-hero' });
    hero.appendChild(calLogoEl(c, 'sz-hero'));
    var hs = h('div', { style: 'min-width:0;flex:1;' });
    var badges = h('div', { class: 'rs-camp-card-badges' });
    badges.appendChild(calBadgeLane(lane));
    badges.appendChild(calBadgeStatus(st));
    hs.appendChild(badges);
    hs.appendChild(h('h3', { style: 'margin:0;', text: c.title || 'Campagna' }));
    hs.appendChild(h('div', { class: 'rs-cal-sec-sub', style: 'margin-top:0.25rem;', text: 'Master: ' + (c.master || '—') + (c.coMaster ? ' · Co-Master: ' + c.coMaster : '') }));
    hero.appendChild(hs);
    m.appendChild(hero);

    var meta = h('div', { class: 'rs-camp-meta-grid' });
    meta.appendChild(h('span', null, ['Sessioni: ', h('b', { text: calDone(c) + ' / ' + calPlanned(c) })]));
    meta.appendChild(h('span', null, ['Linea: ', h('b', { text: CAL_LANES[lane] })]));
    meta.appendChild(h('span', null, ['Stato: ', h('b', { text: CAL_STATUS[st] })]));
    if (c.master) meta.appendChild(h('span', null, ['Master: ', h('b', { text: c.master })]));
    if (c.coMaster) meta.appendChild(h('span', null, ['Co-Master: ', h('b', { text: c.coMaster })]));
    m.appendChild(meta);
    m.appendChild(calProgressEl(c));

    m.appendChild(h('div', { class: 'rs-cal-eyebrow', text: 'Presentazione' }));
    var bodyText = c.description || 'Nessuna presentazione inserita.';
    var body = h('div', { class: 'rs-pres-body', text: bodyText });
    if (!c.description) { body.style.color = 'var(--text-faint)'; body.style.fontStyle = 'italic'; }
    m.appendChild(body);

    var linked = calSessionsArr().filter(function (s) { return s.campaignId === c.id; });
    if (linked.length) {
      var lines = linked.slice(0, 6).map(function (s) {
        return '• ' + calFormatDateKey(s.date) + (s.time ? ' · ' + s.time : '') + (s.title ? ' — ' + s.title : '');
      });
      if (linked.length > 6) lines.push('… e altre ' + (linked.length - 6) + ' sessioni');
      m.appendChild(h('div', { class: 'rs-pres-notes', text: 'Prossime sessioni\n' + lines.join('\n') }));
    }

    var btns = h('div', { class: 'rs-row-btns' });
    if (dm()) {
      var editBtnEl = calBtn('✎ Modifica', 'Modifica campagna', function () { close(); calOpenCampaignModal(c); }, 'rs-btn gold', false);
      editBtnEl.style.marginRight = 'auto';
      btns.appendChild(editBtnEl);
    }
    btns.appendChild(calBtn('Chiudi', 'Chiudi presentazione', close, 'rs-btn', false));
    m.appendChild(btns);
    bg.appendChild(m);
    document.body.appendChild(bg);
  }

  /* ----- sessione: dettaglio (PG) e modale (DM) ----- */
  function calOpenSession(sess) {
    if (!sess) return;
    if (dm()) calOpenSessionModal(sess);
    else calOpenSessionDetail(sess);
  }
  function calOpenSessionDetail(sess) {
    var camp = calSessCamp(sess);
    var campName = calSessCampName(sess);
    var lane = calSessLane(sess);
    var bg = h('div', { class: 'rs-modal-bg' });
    function onKey(e) { if (e.key === 'Escape') close(); }
    function close() { document.removeEventListener('keydown', onKey); if (bg.parentNode) bg.remove(); }
    bg.addEventListener('mousedown', function (e) { if (e.target === bg) close(); });
    document.addEventListener('keydown', onKey);
    var m = h('div', { class: 'rs-modal rs-modal-lg' });
    var hero = h('div', { class: 'rs-pres-hero' });
    hero.appendChild(calLogoEl(camp || { title: campName, color: calSessColor(sess), logo: '' }, 'sz-hero'));
    var hs = h('div', { style: 'min-width:0;flex:1;' });
    var badges = h('div', { class: 'rs-camp-card-badges' });
    badges.appendChild(calBadgeLane(lane));
    if (camp) badges.appendChild(calBadgeStatus(camp.status));
    hs.appendChild(badges);
    hs.appendChild(h('h3', { style: 'margin:0;', text: campName }));
    if (sess.title && sess.title !== campName) hs.appendChild(h('div', { class: 'rs-cal-sec-sub', text: sess.title }));
    hero.appendChild(hs);
    m.appendChild(hero);
    var meta = h('div', { class: 'rs-camp-meta-grid' });
    meta.appendChild(h('span', null, ['Data: ', h('b', { text: calFormatDateKey(sess.date) })]));
    meta.appendChild(h('span', null, ['Orario: ', h('b', { text: sess.time || '—' })]));
    meta.appendChild(h('span', null, ['Master: ', h('b', { text: calSessMaster(sess) || '—' })]));
    m.appendChild(meta);
    if (sess.notes) {
      m.appendChild(h('div', { class: 'rs-cal-eyebrow', text: 'Note' }));
      m.appendChild(h('div', { class: 'rs-pres-notes', html: '<div class="rs-agenda-notes">' + calLinkify(sess.notes) + '</div>' }));
    } else {
      m.appendChild(h('div', { class: 'rs-hint', text: 'Nessuna nota per questa sessione.' }));
    }
    var btns = h('div', { class: 'rs-row-btns' });
    btns.appendChild(calBtn('Chiudi', 'Chiudi dettaglio', close, 'rs-btn', false));
    m.appendChild(btns);
    bg.appendChild(m);
    document.body.appendChild(bg);
  }
  function calOpenSessionModal(sess, presetDate) {
    if (!dm()) return;
    var isEdit = !!(sess && sess.id);
    var existing = isEdit ? (_cal.sessions[sess.id] || sess) : null;
    var bg = h('div', { class: 'rs-modal-bg' });
    function onKey(e) { if (e.key === 'Escape') close(); }
    function close() { document.removeEventListener('keydown', onKey); if (bg.parentNode) bg.remove(); }
    bg.addEventListener('mousedown', function (e) { if (e.target === bg) close(); });
    document.addEventListener('keydown', onKey);
    var m = h('div', { class: 'rs-modal rs-modal-lg' });
    m.appendChild(h('h3', { text: isEdit ? 'Modifica sessione' : 'Nuova sessione' }));

    var campOpts = [['', '— Nessuna campagna (sessione libera) —']];
    calCampaignsArr().forEach(function (c) { campOpts.push([c.id, c.title || 'Senza titolo']); });
    var campSel = calSelect(campOpts, existing ? (existing.campaignId || '') : '');
    var titleIn = h('input', { class: 'rs-in', type: 'text', maxlength: '90', placeholder: 'Titolo sessione (opzionale)', value: existing ? (existing.title || '') : '' });
    var dateIn = h('input', { class: 'rs-in', type: 'date', value: (existing && existing.date) || presetDate || calDateKey(new Date()) });
    var timeIn = h('input', { class: 'rs-in', type: 'time', value: (existing && existing.time) || '' });
    var masterIn = h('input', { class: 'rs-in', type: 'text', maxlength: '60', placeholder: 'Master (opzionale)', value: existing ? (existing.master || '') : '' });
    var notesIn = h('textarea', { class: 'rs-ta', placeholder: 'Note brevi, link utili, preparazione...' });
    notesIn.value = existing ? (existing.notes || '') : '';
    function syncCampDefaults() {
      var cid = campSel.value;
      var c = cid ? _cal.campaigns[cid] : null;
      if (c && !masterIn.value.trim()) masterIn.value = c.master || '';
    }
    campSel.addEventListener('change', syncCampDefaults);
    if (!existing) syncCampDefaults();

    var grid = h('div', { class: 'rs-form-grid' });
    grid.appendChild(calField('Campagna', campSel, true));
    grid.appendChild(calField('Titolo sessione (opzionale)', titleIn, true));
    grid.appendChild(calField('Data', dateIn));
    grid.appendChild(calField('Orario (opzionale)', timeIn));
    grid.appendChild(calField('Master', masterIn, true));
    grid.appendChild(calField('Note (link cliccabili supportati)', notesIn, true));
    m.appendChild(grid);
    var msg = h('div', { class: 'rs-hint', style: 'color:#ff9d92;' });
    m.appendChild(msg);

    var btns = h('div', { class: 'rs-row-btns' });
    if (isEdit) {
      btns.appendChild(calBtn('🗑 Elimina', 'Elimina sessione', function () {
        if (!confirm('Eliminare questa sessione dal calendario?')) return;
        close();
        calDeleteSession(sess.id);
      }, 'rs-btn danger', false));
      btns.firstChild.style.marginRight = 'auto';
    }
    btns.appendChild(calBtn('Annulla', 'Chiudi senza salvare', close, 'rs-btn', false));
    btns.appendChild(calBtn('Salva', 'Salva sessione', function () {
      var dateStr = dateIn.value;
      if (!dateStr || !calParseKey(dateStr)) { msg.textContent = 'Seleziona una data valida.'; dateIn.focus(); return; }
      var cid = campSel.value || null;
      var camp = cid ? _cal.campaigns[cid] : null;
      var data = {
        campaignId: cid,
        campaignTitle: camp ? (camp.title || '') : ((existing && existing.campaignTitle) || ''),
        title: titleIn.value.trim(),
        date: dateStr,
        time: timeIn.value.trim(),
        master: masterIn.value.trim(),
        notes: notesIn.value.trim(),
        lane: calNormLane(camp ? camp.lane : (existing && existing.lane)),
        color: camp ? (camp.color || CAL_COLORS[0]) : ((existing && existing.color) || CAL_COLORS[0]),
        createdAt: existing && existing.createdAt ? existing.createdAt : Date.now(),
        updatedAt: Date.now()
      };
      close();
      calSaveSession(isEdit ? sess.id : null, data);
    }, 'rs-btn gold', false));
    m.appendChild(btns);
    bg.appendChild(m);
    document.body.appendChild(bg);
    setTimeout(function () { try { titleIn.focus(); } catch (e) {} }, 30);
  }

  /* ----- timeline a 2 corsie ----- */
  function calAttachTimelineDrag(bar, c) {
    if (!dm()) return;
    var startOffset = calStartOffset(c);
    var dragging = false, moved = false, startX = 0, curOffset = startOffset, pointerId = null;
    function leftPx(o) { return CAL_TL_PAD + o * CAL_TL_PX; }
    function begin(x, ev) {
      if (ev && ev.button != null && ev.button !== 0) return;
      dragging = true; moved = false; startX = x; curOffset = startOffset;
      bar.classList.add('is-dragging');
    }
    function update(x) {
      if (!dragging) return;
      var dx = x - startX;
      if (Math.abs(dx) > 3) moved = true;
      var snapped = calClampOffset(Math.round(startOffset + dx / CAL_TL_PX));
      if (snapped !== curOffset) {
        curOffset = snapped;
        bar.style.left = leftPx(curOffset) + 'px';
      }
    }
    function finish(cancelled) {
      if (!dragging) return;
      dragging = false;
      bar.classList.remove('is-dragging');
      if (!cancelled && moved && curOffset !== startOffset) {
        calSetCampaignStartOffset(c.id, curOffset);
      } else {
        bar.style.left = leftPx(startOffset) + 'px';
      }
      if (moved && !cancelled) {
        bar._rsJustDragged = true;
        setTimeout(function () { bar._rsJustDragged = false; }, 120);
      }
    }
    function ignoreTarget(t) {
      return !!(t && t.closest && t.closest('button, a, input, select, textarea'));
    }
    if (window.PointerEvent) {
      bar.addEventListener('pointerdown', function (e) {
        if (ignoreTarget(e.target)) return;
        if (e.button !== undefined && e.button !== 0) return;
        pointerId = e.pointerId;
        begin(e.clientX, e);
        try { bar.setPointerCapture(e.pointerId); } catch (err) {}
      });
      bar.addEventListener('pointermove', function (e) {
        if (!dragging || (pointerId !== null && e.pointerId !== pointerId)) return;
        update(e.clientX);
      });
      var endPointer = function (e) {
        if (pointerId !== null && e && e.pointerId !== pointerId) return;
        pointerId = null;
        finish(false);
      };
      bar.addEventListener('pointerup', endPointer);
      bar.addEventListener('pointercancel', function () {
        pointerId = null;
        finish(true);
      });
    } else {
      var onMouseMove = function (e) { update(e.clientX); };
      var onMouseUp = function () {
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
        finish(false);
      };
      bar.addEventListener('mousedown', function (e) {
        if (ignoreTarget(e.target)) return;
        if (e.button !== 0) return;
        begin(e.clientX, e);
        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
        e.preventDefault();
      });
      var touchId = null;
      bar.addEventListener('touchstart', function (e) {
        if (ignoreTarget(e.target)) return;
        var t = e.touches && e.touches[0];
        if (!t) return;
        touchId = t.identifier;
        begin(t.clientX, null);
      }, { passive: true });
      bar.addEventListener('touchmove', function (e) {
        if (!dragging) return;
        for (var i = 0; i < e.touches.length; i++) {
          if (e.touches[i].identifier === touchId) {
            if (e.cancelable) e.preventDefault();
            update(e.touches[i].clientX);
            return;
          }
        }
      }, { passive: false });
      var onTouchEnd = function (e) {
        if (!dragging) return;
        for (var i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === touchId) {
            touchId = null;
            finish(false);
            return;
          }
        }
      };
      bar.addEventListener('touchend', onTouchEnd);
      bar.addEventListener('touchcancel', function () { touchId = null; finish(true); });
    }
  }
  function calTimelineBar(c, D) {
    var planned = calPlanned(c), done = calDone(c), pct = calPct(c);
    var offset = calStartOffset(c);
    var color = c.color || CAL_COLORS[0];
    var barW = Math.max(CAL_TL_BAR_MIN, planned * CAL_TL_PX);
    var statusLabel = CAL_STATUS[calNormStatus(c.status)];
    var bar = h('div', {
      class: 'rs-tl-bar' + (barW < CAL_TL_BAR_COMPACT ? ' is-compact' : '') + (D ? ' is-draggable' : ''),
      style: 'width:' + barW + 'px;left:' + (CAL_TL_PAD + offset * CAL_TL_PX) + 'px;'
    });
    bar.setAttribute('data-start-offset', String(offset));
    var barTip = (c.title || 'Senza titolo') + ' · ' + statusLabel + ' · ' + done + '/' + planned + ' sessioni';
    if (offset > 0) barTip += ' · inizio +' + offset + ' sess.';
    if (D) barTip += ' · Trascina orizzontalmente per spostare (snap a sessione)';
    bar.title = barTip;
    bar.style.setProperty('--camp-color', color);
    bar.appendChild(calLogoEl(c, 'sz-tl'));
    var body = h('div', { class: 'rs-tl-bar-body' });
    var top = h('div', { class: 'rs-tl-bar-top' });
    top.appendChild(h('div', { class: 'rs-tl-bar-title', text: c.title || 'Senza titolo', title: (c.title || 'Senza titolo') + ' · ' + statusLabel }));
    top.appendChild(calBadgeStatus(c.status));
    body.appendChild(top);
    var meta = h('div', { class: 'rs-tl-bar-meta' });
    var masterTxt = (c.master || 'Master non indicato') + (c.coMaster ? ' + Co-Master: ' + c.coMaster : '');
    meta.appendChild(h('span', { text: '🧙 ' + masterTxt }));
    meta.appendChild(h('span', { text: '🎲 ' + done + '/' + planned + ' sessioni' }));
    if (offset > 0) meta.appendChild(h('span', { text: '↔ +' + offset + ' sess.' }));
    body.appendChild(meta);
    bar.appendChild(body);
    var prog = h('div', { class: 'rs-tl-prog' });
    var fill = h('div', { class: 'rs-tl-prog-fill', style: 'width:' + pct + '%;' });
    prog.appendChild(fill);
    bar.appendChild(prog);
    if (D) {
      var acts = h('div', { class: 'rs-tl-actions' });
      acts.appendChild(calBtn('←', 'Sposta indietro di 1 sessione', function () { calSetCampaignStartOffset(c.id, offset - 1); }, 'rs-icon-btn', true));
      acts.appendChild(calBtn('→', 'Sposta avanti di 1 sessione', function () { calSetCampaignStartOffset(c.id, offset + 1); }, 'rs-icon-btn', true));
      acts.appendChild(calBtn('⇅', 'Cambia linea', function () { calToggleCampaignLane(c.id); }, 'rs-icon-btn', true));
      acts.appendChild(calBtn('✎', 'Modifica campagna', function () { calOpenCampaignModal(c); }, 'rs-icon-btn', true));
      bar.appendChild(acts);
      calAttachTimelineDrag(bar, c);
    }
    bar.addEventListener('click', function (e) {
      if (bar._rsJustDragged) {
        bar._rsJustDragged = false;
        if (e) { e.preventDefault(); e.stopPropagation(); }
        return;
      }
      calOpenPresentation(c);
    });
    return bar;
  }
  function calRenderTimeline(D) {
    var allArr = calCampaignsArr();
    var arr = allArr.filter(function (c) { return calNormStatus(c.status) !== 'conclusa'; });
    var concludedCount = allArr.length - arr.length;
    var maxSess = 1;
    arr.forEach(function (c) { maxSess = Math.max(maxSess, calStartOffset(c) + calPlanned(c)); });
    var lanes = ['principale', 'secondaria'];
    var trackW = Math.max(CAL_TL_BAR_MIN, CAL_TL_PAD * 2 + maxSess * CAL_TL_PX);
    arr.forEach(function (c) {
      var end = CAL_TL_PAD + calStartOffset(c) * CAL_TL_PX + Math.max(CAL_TL_BAR_MIN, calPlanned(c) * CAL_TL_PX) + CAL_TL_PAD;
      if (end > trackW) trackW = end;
    });

    var sec = h('div', { class: 'rs-cal-section' });
    var head = h('div', { class: 'rs-cal-sec-head' });
    head.appendChild(h('div', null, [
      h('div', { class: 'rs-cal-eyebrow', text: 'Timeline campagne' }),
      h('h2', { class: 'rs-cal-sec-title', text: 'Principale e Secondaria' }),
      h('div', { class: 'rs-cal-sec-sub', text: 'Due corsie parallele · trascina le barre per spostarle · 28 px per sessione · scala ogni 5 sessioni · le campagne concluse restano nell\'elenco' })
    ]));
    var headTools = h('div', { class: 'rs-cal-head-tools' });
    if (D) headTools.appendChild(calBtn('＋ Nuova Campagna', 'Crea una nuova campagna', function () { calOpenCampaignModal(null); }, 'rs-btn gold sm', false));
    head.appendChild(headTools);
    sec.appendChild(head);

    var scrollEl = h('div', { class: 'rs-tl-scroll' });
    function scrollByPx(dx) {
      if (scrollEl.scrollBy) scrollEl.scrollBy({ left: dx, behavior: 'smooth' });
      else scrollEl.scrollLeft += dx;
    }
    var metaBar = h('div', { class: 'rs-tl-meta-bar' });
    metaBar.appendChild(h('div', { class: 'rs-tl-scale-hint' }, [
      h('span', { text: 'Righello sessioni · scorri con Shift + rotellina, frecce o touch' }),
      calBtn('‹', 'Scorri la timeline a sinistra', function () { scrollByPx(-340); }, 'rs-icon-btn', false),
      calBtn('›', 'Scorri la timeline a destra', function () { scrollByPx(340); }, 'rs-icon-btn', false)
    ]));
    var countTxt = arr.length + (arr.length === 1 ? ' campagna' : ' campagne');
    if (concludedCount) countTxt += ' · ' + concludedCount + (concludedCount === 1 ? ' conclusa nell\'elenco' : ' concluse nell\'elenco');
    metaBar.appendChild(h('span', { text: countTxt }));
    sec.appendChild(metaBar);
    scrollEl.addEventListener('wheel', function (e) {
      if (e.shiftKey) { e.preventDefault(); scrollEl.scrollLeft += (e.deltaY || e.deltaX || 0); }
    }, { passive: false });

    var canvas = h('div', { class: 'rs-tl-canvas' });
    var rrow = h('div', { class: 'rs-tl-ruler-row', style: 'gap:0.65rem;' });
    rrow.appendChild(h('div', { class: 'rs-tl-ruler-spacer', text: 'Sessioni' }));
    var rtrack = h('div', { class: 'rs-tl-ruler-track', style: 'width:' + trackW + 'px;flex:0 0 auto;' });
    var anyTick = false;
    for (var s = 5; s <= maxSess; s += 5) {
      anyTick = true;
      rtrack.appendChild(h('div', { class: 'rs-tl-tick', style: 'left:' + (CAL_TL_PAD + s * CAL_TL_PX) + 'px;', text: 'S' + s }));
    }
    if (!anyTick) rtrack.appendChild(h('div', { class: 'rs-tl-tick', style: 'left:' + (CAL_TL_PAD + maxSess * CAL_TL_PX) + 'px;', text: 'S' + maxSess }));
    rrow.appendChild(rtrack);
    canvas.appendChild(rrow);

    lanes.forEach(function (l) {
      var laneRow = h('div', { class: 'rs-tl-lane' });
      var list = arr.filter(function (c) { return calNormLane(c.lane) === l; });
      var lbl = h('div', { class: 'rs-tl-lane-label' });
      lbl.appendChild(h('div', { class: 'rs-tl-lane-name' }, [
        h('span', { class: 'rs-tl-lane-dot ' + l }),
        h('span', { text: CAL_LANES[l] })
      ]));
      var sumSess = 0;
      list.forEach(function (c) { sumSess += calPlanned(c); });
      lbl.appendChild(h('div', { class: 'rs-tl-lane-info', text: list.length ? (list.length + (list.length === 1 ? ' campagna' : ' campagne') + ' · ' + sumSess + ' sessioni') : 'Nessuna campagna' }));
      laneRow.appendChild(lbl);
      var track = h('div', { class: 'rs-tl-track', style: 'width:' + trackW + 'px;flex:0 0 auto;' });
      if (!list.length) track.appendChild(h('div', { class: 'rs-tl-empty-lane', text: 'Nessuna campagna in questa linea.' }));
      list.forEach(function (c) { track.appendChild(calTimelineBar(c, D)); });
      laneRow.appendChild(track);
      canvas.appendChild(laneRow);
    });
    scrollEl.appendChild(canvas);
    sec.appendChild(scrollEl);
    return sec;
  }

  /* ----- elenco e presentazione campagne ----- */
  function calCampaignCard(c, D) {
    var color = c.color || CAL_COLORS[0];
    var lane = calNormLane(c.lane), st = calNormStatus(c.status);
    var card = h('div', { class: 'rs-camp-card' });
    card.style.setProperty('--camp-color', color);
    var head = h('div', { class: 'rs-camp-card-head' });
    head.appendChild(calLogoEl(c, 'sz-card'));
    var titles = h('div', { class: 'rs-camp-card-titles' });
    var badges = h('div', { class: 'rs-camp-card-badges' });
    badges.appendChild(calBadgeLane(lane));
    badges.appendChild(calBadgeStatus(st));
    titles.appendChild(badges);
    titles.appendChild(h('h3', { class: 'rs-camp-card-name', text: c.title || 'Senza titolo' }));
    head.appendChild(titles);
    card.appendChild(head);

    var meta = h('div', { class: 'rs-camp-meta-grid' });
    meta.appendChild(h('span', null, ['Master: ', h('b', { text: c.master || '—' })]));
    if (c.coMaster) meta.appendChild(h('span', null, ['Co-Master: ', h('b', { text: c.coMaster })]));
    meta.appendChild(h('span', null, ['Sessioni: ', h('b', { text: calDone(c) + ' / ' + calPlanned(c) })]));
    card.appendChild(meta);
    card.appendChild(calProgressEl(c));

    var descText = c.description || 'Nessuna presentazione inserita.';
    var desc = h('div', { class: 'rs-camp-desc' + (c.description ? '' : ' is-empty'), text: descText });
    card.appendChild(desc);

    var foot = h('div', { class: 'rs-camp-card-foot' });
    foot.appendChild(h('span', { class: 'rs-camp-read-link', text: 'Leggi presentazione →' }));
    if (D) {
      var acts = h('div', { style: 'display:flex;gap:4px;align-items:center;' });
      acts.appendChild(calBtn('✎', 'Modifica campagna', function () { calOpenCampaignModal(c); }, 'rs-icon-btn', true));
      acts.appendChild(calBtn('🗑', 'Elimina campagna', function () {
        if (!confirm('Eliminare la campagna "' + (c.title || '') + '"? Le sessioni già inserite resteranno nel calendario.')) return;
        calDeleteCampaign(c.id);
      }, 'rs-icon-btn danger', true));
      foot.appendChild(acts);
    }
    card.appendChild(foot);
    card.addEventListener('click', function () { calOpenPresentation(c); });
    return card;
  }
  function calRenderCampaignsSection(D) {
    var sec = h('div', { class: 'rs-cal-section' });
    var head = h('div', { class: 'rs-cal-sec-head' });
    head.appendChild(h('div', null, [
      h('div', { class: 'rs-cal-eyebrow', text: 'Campagne' }),
      h('h2', { class: 'rs-cal-sec-title', text: 'Elenco e presentazioni' }),
      h('div', { class: 'rs-cal-sec-sub', text: 'Filtra per linea e stato, apri la presentazione completa o gestisci le campagne.' })
    ]));
    sec.appendChild(head);

    var filters = h('div', { class: 'rs-cal-filters' });
    var groupLane = h('div', { class: 'rs-cal-head-tools' });
    groupLane.appendChild(h('span', { style: 'font-size:12px;color:var(--text-muted);', text: 'Linea' }));
    var segLane = h('div', { class: 'rs-seg-group' });
    [['all', 'Tutte'], ['principale', 'Principale'], ['secondaria', 'Secondaria']].forEach(function (o) {
      segLane.appendChild(calSegBtn(o[1], _cal.filterLane === o[0], function () { _cal.filterLane = o[0]; calRerender(); }));
    });
    groupLane.appendChild(segLane);
    filters.appendChild(groupLane);

    var groupSt = h('div', { class: 'rs-cal-head-tools' });
    groupSt.appendChild(h('span', { style: 'font-size:12px;color:var(--text-muted);', text: 'Stato' }));
    var segSt = h('div', { class: 'rs-seg-group' });
    [['all', 'Tutti'], ['in_corso', 'In corso'], ['prenotata', 'Prenotata'], ['conclusa', 'Conclusa']].forEach(function (o) {
      segSt.appendChild(calSegBtn(o[1], _cal.filterStatus === o[0], function () { _cal.filterStatus = o[0]; calRerender(); }));
    });
    groupSt.appendChild(segSt);
    filters.appendChild(groupSt);
    sec.appendChild(filters);

    var arr = calCampaignsArr().filter(function (c) {
      if (_cal.filterLane !== 'all' && calNormLane(c.lane) !== _cal.filterLane) return false;
      if (_cal.filterStatus !== 'all' && calNormStatus(c.status) !== _cal.filterStatus) return false;
      return true;
    });
    if (!arr.length) {
      var emptyTxt = Object.keys(_cal.campaigns || {}).length ? 'Nessuna campagna corrisponde ai filtri selezionati.' : 'Nessuna campagna ancora creata.';
      sec.appendChild(h('div', { class: 'rs-empty', text: emptyTxt }));
    } else {
      var grid = h('div', { class: 'rs-camp-grid' });
      arr.forEach(function (c) { grid.appendChild(calCampaignCard(c, D)); });
      sec.appendChild(grid);
    }
    return sec;
  }

  /* ----- calendario sessioni (mese / giorno) ----- */
  function calPeriodLabel() {
    if (_cal.view === 'day') {
      var d = _cal.dayDate;
      return CAL_WEEKDAYS[(d.getDay() + 6) % 7] + ' ' + d.getDate() + ' ' + CAL_MONTHS[d.getMonth()] + ' ' + d.getFullYear();
    }
    var m = _cal.monthDate;
    return CAL_MONTHS[m.getMonth()] + ' ' + m.getFullYear();
  }
  function calShiftPeriod(dir) {
    if (_cal.view === 'day') {
      var d = _cal.dayDate;
      _cal.dayDate = new Date(d.getFullYear(), d.getMonth(), d.getDate() + dir);
    } else {
      var m = _cal.monthDate;
      _cal.monthDate = new Date(m.getFullYear(), m.getMonth() + dir, 1);
    }
    calRerender();
  }
  function calGoToday() {
    var now = new Date();
    _cal.dayDate = now;
    _cal.monthDate = new Date(now.getFullYear(), now.getMonth(), 1);
    calRerender();
  }
  function calSessionsOnDate(key) {
    return calSessionsArr().filter(function (s) {
      if (String(s.date || '') !== key) return false;
      if (_cal.filterCalLane !== 'all' && calSessLane(s) !== _cal.filterCalLane) return false;
      return true;
    });
  }
  function calSessionPill(s) {
    var camp = calSessCamp(s);
    var campName = calSessCampName(s);
    var color = calSessColor(s);
    var pill = h('div', { class: 'rs-sess-pill', title: campName + (s.title && s.title !== campName ? ' — ' + s.title : '') });
    pill.style.setProperty('--camp-color', color);
    pill.appendChild(calLogoEl(camp || { title: campName, color: color, logo: '' }, 'sz-micro'));
    if (s.time) pill.appendChild(h('span', { class: 'rs-sess-pill-time', text: s.time }));
    pill.appendChild(h('span', { class: 'rs-sess-pill-title', text: campName }));
    pill.appendChild(h('span', { style: 'font-size:9.5px;color:var(--text-muted);flex-shrink:0;', text: CAL_LANES[calSessLane(s)] }));
    pill.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); calOpenSession(s); });
    return pill;
  }
  function calRenderMonth(D) {
    var y = _cal.monthDate.getFullYear(), mo = _cal.monthDate.getMonth();
    var first = new Date(y, mo, 1);
    var offset = (first.getDay() + 6) % 7;
    var start = new Date(y, mo, 1 - offset);
    var byDate = {};
    calSessionsArr().forEach(function (s) {
      if (_cal.filterCalLane !== 'all' && calSessLane(s) !== _cal.filterCalLane) return;
      var k = String(s.date || '');
      if (!byDate[k]) byDate[k] = [];
      byDate[k].push(s);
    });
    var wrap = h('div');
    var wdRow = h('div', { class: 'rs-month-weekdays' });
    CAL_WEEKDAYS.forEach(function (w) { wdRow.appendChild(h('div', { class: 'rs-month-wd', text: w })); });
    wrap.appendChild(wdRow);
    var grid = h('div', { class: 'rs-month-grid' });
    var todayKey = calDateKey(new Date());
    for (var i = 0; i < 42; i++) {
      var d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      var key = calDateKey(d);
      var cell = h('div', {
        class: 'rs-day-cell' + (d.getMonth() !== mo ? ' is-other' : '') + (key === todayKey ? ' is-today' : '')
      });
      cell.addEventListener('click', function (dd) {
        return function () { _cal.dayDate = dd; _cal.view = 'day'; calRerender(); };
      }(d));
      var dhead = h('div', { class: 'rs-day-head' });
      dhead.appendChild(h('span', { class: 'rs-day-num', text: String(d.getDate()) }));
      if (D) {
        dhead.appendChild(calBtn('+', 'Nuova sessione il ' + key, function (kk) {
          return function () { calOpenSessionModal(null, kk); };
        }(key), 'rs-day-add', true));
      }
      cell.appendChild(dhead);
      var list = byDate[key] || [];
      if (list.length) {
        var ev = h('div', { class: 'rs-day-events' });
        list.slice(0, 2).forEach(function (s) { ev.appendChild(calSessionPill(s)); });
        if (list.length > 2) ev.appendChild(h('div', { class: 'rs-day-more', text: '+' + (list.length - 2) + ' altre' }));
        cell.appendChild(ev);
      }
      grid.appendChild(cell);
    }
    wrap.appendChild(grid);
    return wrap;
  }
  function calRenderDay(D) {
    var key = calDateKey(_cal.dayDate);
    var list = calSessionsOnDate(key);
    var wrap = h('div');
    if (!list.length) {
      var empty = h('div', { class: 'rs-empty' });
      empty.appendChild(h('div', { style: 'font-size:2rem;margin-bottom:0.35rem;', text: '📭' }));
      empty.appendChild(h('div', { text: 'Nessuna sessione programmata per questo giorno.' }));
      if (D) {
        var addWrap = h('div', { style: 'margin-top:0.85rem;' });
        addWrap.appendChild(calBtn('＋ Nuova Sessione', 'Aggiungi una sessione in questa data', function () { calOpenSessionModal(null, key); }, 'rs-btn gold sm', false));
        empty.appendChild(addWrap);
      }
      wrap.appendChild(empty);
      return wrap;
    }
    var agenda = h('div', { class: 'rs-day-agenda' });
    list.forEach(function (s) {
      var camp = calSessCamp(s);
      var campName = calSessCampName(s);
      var color = calSessColor(s);
      var lane = calSessLane(s);
      var card = h('div', { class: 'rs-agenda-card' });
      card.style.setProperty('--camp-color', color);
      card.style.cursor = 'pointer';
      card.appendChild(h('div', { class: 'rs-agenda-time', text: s.time || '—' }));
      var body = h('div', { class: 'rs-agenda-body' });
      var head = h('div', { class: 'rs-agenda-head' });
      head.appendChild(calLogoEl(camp || { title: campName, color: color, logo: '' }, 'sz-agenda'));
      head.appendChild(h('div', { class: 'rs-agenda-title', text: campName }));
      head.appendChild(calBadgeLane(lane));
      if (camp) head.appendChild(calBadgeStatus(camp.status));
      body.appendChild(head);
      if (s.title && s.title !== campName) body.appendChild(h('div', { style: 'font-size:13px;font-weight:600;color:var(--text-muted);', text: s.title }));
      var master = calSessMaster(s);
      if (master) body.appendChild(h('div', { style: 'font-size:12.5px;color:var(--text-muted);', text: 'Master: ' + master }));
      if (s.notes) body.appendChild(h('div', { class: 'rs-agenda-notes', html: calLinkify(s.notes) }));
      card.appendChild(body);
      card.addEventListener('click', function (e) {
        if (e.target && e.target.closest && e.target.closest('a')) return;
        calOpenSession(s);
      });
      agenda.appendChild(card);
    });
    wrap.appendChild(agenda);
    return wrap;
  }
  function calRenderSessionsSection(D) {
    var sec = h('div', { class: 'rs-cal-section' });
    var head = h('div', { class: 'rs-cal-sec-head' });
    head.appendChild(h('div', null, [
      h('div', { class: 'rs-cal-eyebrow', text: 'Agenda' }),
      h('h2', { class: 'rs-cal-sec-title', text: 'Calendario sessioni' }),
      h('div', { class: 'rs-cal-sec-sub', text: 'Vista mensile e giornaliera delle sessioni di gioco, con filtri per linea.' })
    ]));
    sec.appendChild(head);

    var nav = h('div', { class: 'rs-cal-nav-bar' });
    var pnav = h('div', { class: 'rs-cal-period-nav' });
    var viewSeg = h('div', { class: 'rs-seg-group' });
    [['day', 'Giorno'], ['month', 'Mese']].forEach(function (o) {
      viewSeg.appendChild(calSegBtn(o[1], _cal.view === o[0], function () { _cal.view = o[0]; calRerender(); }));
    });
    pnav.appendChild(viewSeg);
    pnav.appendChild(calBtn('‹ Precedente', 'Periodo precedente', function () { calShiftPeriod(-1); }, 'rs-btn sm', false));
    pnav.appendChild(calBtn('Oggi', 'Vai a oggi', calGoToday, 'rs-btn sm', false));
    pnav.appendChild(calBtn('Successivo ›', 'Periodo successivo', function () { calShiftPeriod(1); }, 'rs-btn sm', false));
    pnav.appendChild(h('div', { class: 'rs-cal-period-label', text: calPeriodLabel() }));
    nav.appendChild(pnav);

    var tools = h('div', { class: 'rs-cal-head-tools' });
    var filterLane = h('div', { class: 'rs-seg-group' });
    [['all', 'Tutte'], ['principale', 'Principale'], ['secondaria', 'Secondaria']].forEach(function (o) {
      filterLane.appendChild(calSegBtn(o[1], _cal.filterCalLane === o[0], function () { _cal.filterCalLane = o[0]; calRerender(); }));
    });
    tools.appendChild(filterLane);
    if (D) {
      tools.appendChild(calBtn('＋ Nuova Sessione', 'Aggiungi una sessione al calendario', function () {
        calOpenSessionModal(null, calDateKey(_cal.dayDate));
      }, 'rs-btn gold sm', false));
    }
    nav.appendChild(tools);
    sec.appendChild(nav);
    sec.appendChild(_cal.view === 'day' ? calRenderDay(D) : calRenderMonth(D));
    return sec;
  }
  function renderCalendar() {
    calEnsureListeners();
    var D = dm();
    var page = h('div', { class: 'rs-page rs-cal-page' });
    page.appendChild(pageHead(cardTitle('c_calendario', 'Calendario'), 'Timeline delle campagne, presentazioni e agenda delle sessioni', 'Strumenti Master', function () { rsGo('cat_master'); }));
    var stack = h('div', { class: 'rs-cal-stack' });
    stack.appendChild(calRenderTimeline(D));
    stack.appendChild(calRenderCampaignsSection(D));
    stack.appendChild(calRenderSessionsSection(D));
    page.appendChild(stack);
    return page;
  }

  /* ---------- dispatcher ---------- */
  function rsRenderSection(sec) {
    try {
      if (sec === 'home') return renderHome();
      if (sec === 'calendario') return renderCalendar();
      if (/^cat_/.test(sec)) return renderCategory(sec.slice(4));
      if (sec === 'razze') return renderDocList('races');
      if (sec === 'classi') return renderDocList('classes');
      if (sec === 'razza') return renderDoc('races');
      if (sec === 'classe') return renderDoc('classes');
      if (sec === 'sottoclasse') return renderDoc('subclasses');
      if (sec === 'incantesimi_creati' && typeof window.scRenderCreatedSpellsPage === 'function') return window.scRenderCreatedSpellsPage();
    } catch (e) {
      return h('div', { style: 'padding:2rem;color:#ff9c9c;font-family:monospace;font-size:13px;', html: '<b>Errore pagina:</b><pre>' + esc(String(e && e.stack || e)) + '</pre>' });
    }
    return null;
  }

  /* ---------- strumenti admin (Impostazioni → account + schede) ---------- */
  function userKeyFor(username) { /* stessa logica di _schedaUserKey() per un username arbitrario (case-insensitive) */
    var u = username != null ? String(username).trim() : '';
    if (!u) return '';
    var low = u.toLowerCase();
    if (low === 'matteo' || low === 'matteo1') return 'Matteo1';
    if (low === 'enri1' || low === 'enrico') return 'Enrico';
    if (low === 'luca1' || low === 'luca') return 'Luca';
    return u;
  }
  function adminTools() {
    var box = h('div');
    box.appendChild(h('div', { class: 'settings-section-lbl', text: '🛠 Strumenti Admin — Account e Schede PG' }));

    /* A) crea account */
    var a = h('div', { class: 'rs-admin-box' });
    a.appendChild(h('h4', { text: 'Crea account giocatore (approvato)' }));
    var u = h('input', { class: 'rs-in', type: 'text', placeholder: 'Username (es. Michelito)', autocomplete: 'off' });
    var p = h('input', { class: 'rs-in', type: 'password', placeholder: 'Password', autocomplete: 'new-password' });
    var am = h('div', { class: 'rs-admin-msg' });
    function say(el, t, ok) { el.style.color = ok ? '#81c784' : '#ff9d92'; el.textContent = t; }
    a.appendChild(u); a.appendChild(p);
    a.appendChild(h('button', { class: 'rs-btn gold sm', text: 'Crea account', onclick: function () {
      var un = u.value.trim(), pw = p.value;
      if (un.length < 3) return say(am, 'Username troppo corto (min 3).');
      if (pw.length < 4) return say(am, 'Password troppo corta (min 4).');
      if (_isBlockedUser(un) || un.toLowerCase() === 'matteo') return say(am, 'Username riservato o in blacklist: non creato.');
      _db.ref('users/' + un).once('value', function (snap) {
        if (snap.val()) return say(am, 'Esiste già un account con questo username: nessuna modifica.');
        /* si salva SOLO l'hash salato (stesso formato del login); la password non viene mai memorizzata né scritta nel codice */
        _db.ref('users/' + un).set({ username: un, passwordHash: _hashUserPw(un, pw), role: 'Giocatore', dmPriv: false, approved: true, pendingApproval: false, createdBy: 'Matteo', createdAt: Date.now() }, function (err) {
          if (err) return say(am, 'Errore: ' + err.message);
          p.value = ''; say(am, '✓ Account "' + un + '" creato e approvato. Può accedere subito.', true);
          if (typeof _remoteUsers === 'object') _remoteUsers[un] = { username: un, role: 'Giocatore', approved: true };
        });
      });
    } }));
    a.appendChild(am); box.appendChild(a);

    /* B) assegna scheda */
    var b = h('div', { class: 'rs-admin-box' });
    b.appendChild(h('h4', { text: 'Assegna scheda PG a un utente' }));
    var q = h('input', { class: 'rs-in', type: 'text', placeholder: 'Nome personaggio da cercare (es. Aurelio)' });
    var list = h('select', { class: 'rs-in' }); list.appendChild(h('option', { value: '', text: '— cerca prima un personaggio —' }));
    var tgt = h('select', { class: 'rs-in' });
    function fillUsers() { tgt.innerHTML = ''; tgt.appendChild(h('option', { value: '', text: '— utente destinatario —' })); Object.keys(_remoteUsers || {}).sort().forEach(function (k) { tgt.appendChild(h('option', { value: k, text: k })); }); }
    fillUsers();
    var mode = h('select', { class: 'rs-in' }); mode.appendChild(h('option', { value: 'copy', text: 'Copia (l\'originale resta intatto) — consigliato' })); mode.appendChild(h('option', { value: 'move', text: 'Sposta (rimuove dal vecchio proprietario)' }));
    var bm = h('div', { class: 'rs-admin-msg' });
    var found = [];
    b.appendChild(q);
    b.appendChild(h('button', { class: 'rs-btn sm', text: '🔍 Cerca', onclick: function () {
      var term = q.value.trim().toLowerCase(); if (!term) return say(bm, 'Scrivi il nome da cercare.');
      _db.ref('schedePG').once('value', function (snap) {
        found = []; var all = snap.val() || {};
        Object.keys(all).forEach(function (owner) {
          var chars = (all[owner] && all[owner].chars) || {};
          Object.keys(chars).forEach(function (cid) {
            var c = chars[cid] || {}; var nm = c.nomePersonaggio || c.eroe || c.nome || '';
            if (nm.toLowerCase().indexOf(term) !== -1) found.push({ owner: owner, cid: cid, name: nm });
          });
        });
        list.innerHTML = '';
        if (!found.length) { list.appendChild(h('option', { value: '', text: 'Nessun personaggio trovato' })); return say(bm, 'Nessun risultato.'); }
        found.forEach(function (f, i) { list.appendChild(h('option', { value: String(i), text: f.name + '  (scheda di ' + f.owner + ')' })); });
        fillUsers(); say(bm, 'Trovati ' + found.length + ' personaggi.', true);
      });
    } }));
    b.appendChild(list); b.appendChild(tgt); b.appendChild(mode);
    b.appendChild(h('button', { class: 'rs-btn gold sm', text: 'Assegna scheda', onclick: function () {
      var f = found[+list.value]; var target = tgt.value;
      if (!f) return say(bm, 'Seleziona un personaggio.'); if (!target) return say(bm, 'Seleziona l\'utente destinatario.');
      var tkey = userKeyFor(target);
      if (tkey === f.owner) return say(bm, 'La scheda appartiene già a questo utente.');
      if (mode.value === 'move' && !confirm('SPOSTARE la scheda "' + f.name + '" da ' + f.owner + ' a ' + target + '?\n(Resta comunque una copia in state/backup_schedePG)')) return;
      _db.ref('schedePG/' + f.owner).once('value', function (snap) {
        var src = snap.val() || {}; var ch = (src.chars || {})[f.cid]; if (!ch) return say(bm, 'Scheda sorgente non trovata.');
        var comps = (src.companions || {})[f.cid] || null;
        var newId = 'c' + Date.now();
        var upd = { _v2: true }; upd['chars/' + newId] = ch; if (comps) upd['companions/' + newId] = comps;
        _db.ref('schedePG/' + tkey).update(upd, function (err) {
          if (err) return say(bm, 'Errore: ' + err.message);
          var bk = {}; bk['chars/' + newId] = ch; if (comps) bk['companions/' + newId] = comps;
          _db.ref('state/backup_schedePG/' + tkey).update(bk);
          if (mode.value === 'move') { _db.ref('schedePG/' + f.owner + '/chars/' + f.cid).remove(); if (comps) _db.ref('schedePG/' + f.owner + '/companions/' + f.cid).remove(); }
          say(bm, '✓ Scheda "' + f.name + '" ' + (mode.value === 'move' ? 'spostata' : 'copiata') + ' su ' + target + '. Al prossimo login la vedrà nelle sue schede.', true);
        });
      });
    } }));
    b.appendChild(bm); box.appendChild(b);
    return box;
  }
  var _origSettings = null;
  function hookSettings() {
    if (typeof renderSettingsPanel !== 'function' || _origSettings) return;
    _origSettings = renderSettingsPanel;
    window.renderSettingsPanel = function () {
      _origSettings.apply(this, arguments);
      try {
        if (!admin() || !_db) return;
        var body = document.querySelector('#settings-overlay .settings-body');
        if (body && !body.querySelector('.rs-admin-box')) body.appendChild(adminTools());
      } catch (e) { console.warn('[restyle] admin tools:', e); }
    };
  }
  hookSettings();

  /* ============================================================
     ARCHIVIO NPC PER CAMPAGNA (Generatore NPC)
     Sincronizzato con calendar/campaigns + nodo Firebase npcArchive
     Supporta Click (icona scatola) e Drag & Drop bidirezionale
     ============================================================ */
  var NPC_ARCH_UI_KEY = 'mercante_npc_arch_ui_v1';
  var NPC_ARCH_DATA_KEY = 'mercante_npc_archive_v1';

  function safeLsGet(k) {
    try { return localStorage.getItem(k); } catch (e) { return null; }
  }
  function safeLsSet(k, v) {
    try { localStorage.setItem(k, v); } catch (e) { /* noop */ }
  }

  var _npcArch = {
    byCamp: {},
    npcToCamp: {},
    listening: false,
    loaded: false,
    prefsLoaded: false,
    panelOpen: true,
    showConcluse: true,
    showArchivedInMain: false,
    search: '',
    filterMaster: '',
    expanded: {},
    dragNpcId: '',
    dragFromCampId: '',
    lastListScroll: 0
  };

  function safeFbKey(id) {
    return String(id == null ? '' : id).replace(/[.#$\[\]\/]/g, '_');
  }

  function npcArchLoadLocalInit() {
    if (_npcArch.prefsLoaded) return;
    _npcArch.prefsLoaded = true;
    var rawUi = safeLsGet(NPC_ARCH_UI_KEY);
    if (rawUi) {
      try {
        var ui = JSON.parse(rawUi);
        if (ui && typeof ui === 'object') {
          if (typeof ui.panelOpen === 'boolean') _npcArch.panelOpen = ui.panelOpen;
          if (typeof ui.showConcluse === 'boolean') _npcArch.showConcluse = ui.showConcluse;
          if (typeof ui.showArchivedInMain === 'boolean') _npcArch.showArchivedInMain = ui.showArchivedInMain;
        }
      } catch (e) {}
    }
    var rawData = safeLsGet(NPC_ARCH_DATA_KEY);
    if (rawData) {
      try {
        var parsed = JSON.parse(rawData);
        if (parsed && typeof parsed === 'object') {
          _npcArch.byCamp = parsed;
          npcArchRebuildIndex();
        }
      } catch (e) {}
    }
  }

  function npcArchSavePrefs() {
    safeLsSet(NPC_ARCH_UI_KEY, JSON.stringify({
      panelOpen: !!_npcArch.panelOpen,
      showConcluse: !!_npcArch.showConcluse,
      showArchivedInMain: !!_npcArch.showArchivedInMain
    }));
  }

  function npcArchRebuildIndex() {
    var map = {};
    var byCamp = _npcArch.byCamp || {};
    Object.keys(byCamp).forEach(function (cid) {
      var bucket = byCamp[cid];
      if (!bucket || typeof bucket !== 'object') return;
      Object.keys(bucket).forEach(function (sk) {
        var ent = bucket[sk];
        if (!ent) return;
        var nid = (typeof ent === 'object' && ent.npcId) ? String(ent.npcId) : String(sk);
        if (nid) map[nid] = cid;
      });
    });
    _npcArch.npcToCamp = map;
  }

  function npcArchEnsureIds() {
    if (typeof state === 'undefined' || !state || !Array.isArray(state.personaggi)) return;
    var dirty = false;
    state.personaggi.forEach(function (p, idx) {
      if (p && !p._id) {
        p._id = 'npc_' + Date.now() + '_' + idx + '_' + Math.random().toString(36).slice(2, 6);
        dirty = true;
      }
    });
    if (dirty) {
      try { if (typeof saveToStorage === 'function') saveToStorage(); } catch (e) {}
      try { if (typeof fbSavePersonaggi === 'function') fbSavePersonaggi(); } catch (e) {}
    }
  }

  function npcArchEnsureListeners() {
    npcArchLoadLocalInit();
    calEnsureListeners();
    if (_npcArch.listening || typeof _db === 'undefined' || !_db) return;
    _npcArch.listening = true;
    try {
      _db.ref('npcArchive').on('value', function (snap) {
        _npcArch.byCamp = snap.val() || {};
        _npcArch.loaded = true;
        npcArchRebuildIndex();
        safeLsSet(NPC_ARCH_DATA_KEY, JSON.stringify(_npcArch.byCamp));
        npcArchRefreshUI();
      });
    } catch (e) { _npcArch.listening = false; }
  }

  function rsGetNpcCampaignId(npcId) {
    npcArchLoadLocalInit();
    if (!npcId) return '';
    var cid = _npcArch.npcToCamp[String(npcId)] || '';
    if (!cid) return '';
    if (_cal.loaded && !_cal.campaigns[cid]) return '';
    return cid;
  }

  function rsGetNpcCampaignTitle(npcId) {
    var cid = rsGetNpcCampaignId(npcId);
    if (!cid) return '';
    var c = _cal.campaigns[cid];
    return (c && c.title) ? String(c.title) : '';
  }

  function findNpcById(npcId) {
    if (!npcId || typeof state === 'undefined' || !state || !Array.isArray(state.personaggi)) return null;
    var target = String(npcId);
    for (var i = 0; i < state.personaggi.length; i++) {
      var p = state.personaggi[i];
      if (p && String(p._id) === target) return p;
    }
    return null;
  }

  function npcArchListForCampaign(campId) {
    if (!campId || typeof state === 'undefined' || !state || !Array.isArray(state.personaggi)) return [];
    var out = [];
    state.personaggi.forEach(function (p) {
      if (!p || !p._id) return;
      if (rsGetNpcCampaignId(p._id) === campId) out.push(p);
    });
    out.sort(function (a, b) {
      return String(a.nome || '').localeCompare(String(b.nome || ''), 'it', { sensitivity: 'base' });
    });
    return out;
  }

  function rsGetNpcArchiveCounts() {
    npcArchLoadLocalInit();
    var list = (typeof state !== 'undefined' && state && Array.isArray(state.personaggi)) ? state.personaggi : [];
    var archived = 0;
    list.forEach(function (p) {
      if (p && p._id && rsGetNpcCampaignId(p._id)) archived++;
    });
    return {
      total: list.length,
      archived: archived,
      available: Math.max(0, list.length - archived)
    };
  }

  function npcArchSyncLeftCounter() {
    var btn = document.getElementById('npc-archivio-personaggi-btn');
    if (!btn) return;
    var counts = rsGetNpcArchiveCounts();
    var ico = (typeof ICON !== 'undefined' && ICON.folder) ? ICON.folder : '📁';
    btn.innerHTML = ico + ' Archivio Personaggi (' + counts.available + ')';
  }

  function rsSyncGeneratoreLayout(wrapSec, gridEl) {
    npcArchLoadLocalInit();
    var sec = wrapSec || document.querySelector('.generatore-wrap');
    var grd = gridEl || document.querySelector('.generatore-grid');
    if (sec) {
      sec.classList.toggle('has-npc-camp-open', !!_npcArch.panelOpen);
      sec.classList.toggle('has-npc-camp-closed', !_npcArch.panelOpen);
    }
    if (grd) {
      grd.classList.toggle('has-npc-camp-open', !!_npcArch.panelOpen);
      grd.classList.toggle('has-npc-camp-closed', !_npcArch.panelOpen);
      grd.classList.toggle('is-archivio-view', !!(typeof state !== 'undefined' && state && state.archivioVisible));
    }
  }

  function npcArchSaveScroll() {
    var listEl = document.querySelector('.rs-npc-arch-list');
    if (listEl) _npcArch.lastListScroll = listEl.scrollTop;
  }

  function npcArchRestoreScroll(listEl) {
    if (!listEl || !_npcArch.lastListScroll) return;
    var st = _npcArch.lastListScroll;
    setTimeout(function () { try { listEl.scrollTop = st; } catch (e) {} }, 0);
  }

  function npcArchRefreshSlotInPlace() {
    var slot = document.getElementById('rs-npc-camp-slot');
    if (!slot) return false;
    var ae = document.activeElement;
    if (ae && slot.contains(ae) && ae.classList && ae.classList.contains('rs-npc-arch-search')) {
      var listHost = slot.querySelector('.rs-npc-arch-list');
      if (listHost) {
        npcArchPaintCardsList(listHost);
        npcArchUpdatePanelCounters(slot);
        npcArchPopulateMasterSelect(slot.querySelector('.rs-npc-arch-master'));
        npcArchUpdateConcluseBtn(slot.querySelector('.rs-npc-concluse-btn'));
        npcArchSyncLeftCounter();
        return true;
      }
    }
    npcArchSaveScroll();
    rsSyncGeneratoreLayout();
    var fresh = rsBuildNpcCampaignSlot();
    slot.replaceWith(fresh);
    npcArchSyncLeftCounter();
    return true;
  }

  function npcArchRefreshUI() {
    if (typeof state === 'undefined' || !state || state.section !== 'generatore') return;
    if (state.archivioVisible) {
      var slot = document.getElementById('rs-npc-camp-slot');
      var ae = document.activeElement;
      if (slot && ae && slot.contains(ae)) {
        npcArchRefreshSlotInPlace();
        return;
      }
      npcArchSaveScroll();
      try { if (typeof renderMain === 'function') renderMain(); } catch (e) {}
    } else {
      npcArchRefreshSlotInPlace();
    }
  }

  function npcArchRefreshAfterAction() {
    if (typeof state === 'undefined' || !state || state.section !== 'generatore') return;
    npcArchSaveScroll();
    if (state.archivioVisible) {
      try { if (typeof renderMain === 'function') renderMain(); } catch (e) {}
    } else {
      npcArchRefreshSlotInPlace();
    }
  }

  function rsArchiveNpcToCampaign(npcId, targetCampId) {
    npcArchEnsureListeners();
    npcArchEnsureIds();
    if (!npcId || !targetCampId) return;
    var camp = _cal.campaigns[targetCampId];
    if (!camp) return;
    var npc = findNpcById(npcId);
    var npcName = (npc && npc.nome) || 'NPC';
    var campName = camp.title || 'Campagna';
    var prevCampId = rsGetNpcCampaignId(npcId);
    if (prevCampId === targetCampId) {
      _npcArch.expanded[targetCampId] = true;
      npcArchRefreshAfterAction();
      if (typeof notify === 'function') notify('"' + npcName + '" è già archiviato in "' + campName + '".');
      return;
    }
    var sk = safeFbKey(npcId);
    var upd = {};
    Object.keys(_npcArch.byCamp || {}).forEach(function (cid) {
      var bucket = _npcArch.byCamp[cid];
      if (!bucket || typeof bucket !== 'object') return;
      Object.keys(bucket).forEach(function (k) {
        var ent = bucket[k];
        var eid = (ent && typeof ent === 'object' && ent.npcId) ? String(ent.npcId) : String(k);
        if (k === sk || eid === String(npcId)) {
          delete bucket[k];
          upd[cid + '/' + k] = null;
        }
      });
      if (!Object.keys(bucket).length) delete _npcArch.byCamp[cid];
    });
    var entry = { npcId: String(npcId), archivedAt: Date.now() };
    if (!_npcArch.byCamp[targetCampId]) _npcArch.byCamp[targetCampId] = {};
    _npcArch.byCamp[targetCampId][sk] = entry;
    upd[targetCampId + '/' + sk] = entry;

    npcArchRebuildIndex();
    safeLsSet(NPC_ARCH_DATA_KEY, JSON.stringify(_npcArch.byCamp));
    if (typeof _db !== 'undefined' && _db) {
      try { _db.ref('npcArchive').update(upd); } catch (e) {}
    }
    npcArchRefreshAfterAction();
    if (typeof notify === 'function') {
      notify('"' + npcName + '" ' + (prevCampId ? 'spostato in ' : 'archiviato in ') + '"' + campName + '".');
    }
  }

  function rsRemoveNpcFromArchive(npcId, silent) {
    npcArchEnsureListeners();
    if (!npcId) return;
    var npc = findNpcById(npcId);
    var npcName = (npc && npc.nome) || 'NPC';
    var prevCampId = rsGetNpcCampaignId(npcId);
    var prevCamp = prevCampId ? _cal.campaigns[prevCampId] : null;
    var campName = (prevCamp && prevCamp.title) || '';
    var sk = safeFbKey(npcId);
    var upd = {};
    var changed = false;
    Object.keys(_npcArch.byCamp || {}).forEach(function (cid) {
      var bucket = _npcArch.byCamp[cid];
      if (!bucket || typeof bucket !== 'object') return;
      Object.keys(bucket).forEach(function (k) {
        var ent = bucket[k];
        var eid = (ent && typeof ent === 'object' && ent.npcId) ? String(ent.npcId) : String(k);
        if (k === sk || eid === String(npcId)) {
          delete bucket[k];
          upd[cid + '/' + k] = null;
          changed = true;
        }
      });
      if (!Object.keys(bucket).length) delete _npcArch.byCamp[cid];
    });
    if (!changed) return;
    npcArchRebuildIndex();
    safeLsSet(NPC_ARCH_DATA_KEY, JSON.stringify(_npcArch.byCamp));
    if (typeof _db !== 'undefined' && _db) {
      try { _db.ref('npcArchive').update(upd); } catch (e) {}
    }
    npcArchRefreshAfterAction();
    if (!silent && typeof notify === 'function') {
      notify('"' + npcName + '" rimosso dall\'archivio' + (campName ? ' di "' + campName + '"' : '') + '.');
    }
  }

  function rsOnNpcDeleted(npcId) {
    rsRemoveNpcFromArchive(npcId, true);
  }

  function rsExportPersonaggi(list) {
    npcArchLoadLocalInit();
    return (list || []).map(function (p) {
      if (!p || typeof p !== 'object') return p;
      var copy = {};
      Object.keys(p).forEach(function (k) {
        if (k !== 'campaignId') copy[k] = p[k];
      });
      var cid = p._id ? rsGetNpcCampaignId(p._id) : '';
      if (cid) copy.campaignId = cid;
      return copy;
    });
  }

  function rsSyncImportedPersonaggi(list) {
    npcArchEnsureListeners();
    var upd = {};
    var any = false;
    (list || []).forEach(function (p) {
      if (!p || !p._id || !p.campaignId) return;
      var cid = String(p.campaignId);
      var sk = safeFbKey(p._id);
      var entry = { npcId: String(p._id), archivedAt: Date.now() };
      if (!_npcArch.byCamp[cid]) _npcArch.byCamp[cid] = {};
      _npcArch.byCamp[cid][sk] = entry;
      upd[cid + '/' + sk] = entry;
      any = true;
    });
    if (any) {
      npcArchRebuildIndex();
      safeLsSet(NPC_ARCH_DATA_KEY, JSON.stringify(_npcArch.byCamp));
      if (typeof _db !== 'undefined' && _db) {
        try { _db.ref('npcArchive').update(upd); } catch (e) {}
      }
    }
  }

  /* ----- Drag & Drop helpers ----- */
  function rsAttachNpcRowDrag(rowEl, npc, fromCampId) {
    if (!rowEl || !npc || !npc._id) return;
    rowEl.setAttribute('draggable', 'true');
    rowEl.classList.add('rs-npc-draggable');
    var imgs = rowEl.querySelectorAll('img');
    for (var i = 0; i < imgs.length; i++) imgs[i].setAttribute('draggable', 'false');

    var downOnInteractive = false;
    rowEl.addEventListener('mousedown', function (e) {
      downOnInteractive = !!(e.target && e.target.closest && e.target.closest('button, input, select, textarea, a'));
    });
    rowEl.addEventListener('dragstart', function (e) {
      if (downOnInteractive) { e.preventDefault(); return; }
      e.stopPropagation();
      _npcArch.dragNpcId = String(npc._id);
      _npcArch.dragFromCampId = String(fromCampId || '');
      try {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(npc._id));
      } catch (err) {}
      rowEl.classList.add('is-dragging');
      document.body.classList.add('rs-npc-dragging-active');
    });
    rowEl.addEventListener('dragend', function () {
      _npcArch.dragNpcId = '';
      _npcArch.dragFromCampId = '';
      rowEl.classList.remove('is-dragging');
      document.body.classList.remove('rs-npc-dragging-active');
      var overs = document.querySelectorAll('.rs-npc-camp-card.is-drag-over, .rs-npc-camp-collapsed-btn.is-drag-over, .npc-sheet.is-drag-over');
      for (var j = 0; j < overs.length; j++) overs[j].classList.remove('is-drag-over');
    });
  }

  function rsAttachUnarchiveDropZone(sheetEl) {
    if (!sheetEl) return;
    sheetEl.addEventListener('dragover', function (e) {
      if (!_npcArch.dragNpcId || !_npcArch.dragFromCampId) return;
      e.preventDefault();
      try { e.dataTransfer.dropEffect = 'move'; } catch (err) {}
      sheetEl.classList.add('is-drag-over');
    });
    sheetEl.addEventListener('dragleave', function (e) {
      if (e.relatedTarget && sheetEl.contains(e.relatedTarget)) return;
      sheetEl.classList.remove('is-drag-over');
    });
    sheetEl.addEventListener('drop', function (e) {
      if (!_npcArch.dragNpcId || !_npcArch.dragFromCampId) return;
      e.preventDefault();
      e.stopPropagation();
      sheetEl.classList.remove('is-drag-over');
      document.body.classList.remove('rs-npc-dragging-active');
      var nid = _npcArch.dragNpcId;
      _npcArch.dragNpcId = '';
      _npcArch.dragFromCampId = '';
      rsRemoveNpcFromArchive(nid, false);
    });
  }

  /* ----- Modale scelta campagna (via Click su icona scatola 📦) ----- */
  function rsOpenNpcArchiveModal(npc, currentCampId) {
    npcArchEnsureListeners();
    npcArchEnsureIds();
    if (!npc || !npc._id) return;
    var curCid = currentCampId || rsGetNpcCampaignId(npc._id) || '';
    var allCamps = calCampaignsArr();

    var bg = h('div', { class: 'rs-modal-bg' });
    function onKey(e) { if (e.key === 'Escape') close(); }
    function close() { document.removeEventListener('keydown', onKey); if (bg.parentNode) bg.remove(); }
    bg.addEventListener('mousedown', function (e) { if (e.target === bg) close(); });
    document.addEventListener('keydown', onKey);

    var m = h('div', { class: 'rs-modal' });
    m.appendChild(h('div', null, [
      h('div', { class: 'rs-cal-eyebrow', text: 'Archivio Campagne' }),
      h('h3', { text: curCid ? 'Sposta NPC in un\'altra Campagna' : 'Archivia NPC in una Campagna' })
    ]));

    var npcThumb = h('div', { class: 'rs-camp-npc-thumb', style: 'width:40px;height:40px;border-radius:10px;' });
    if (npc.immagine && validImg(npc.immagine)) {
      var av = h('img', { src: npc.immagine, alt: npc.nome || '' });
      av.addEventListener('error', function () { npcThumb.innerHTML = ''; npcThumb.textContent = '🧙'; });
      npcThumb.appendChild(av);
    } else {
      npcThumb.textContent = '🧙';
    }
    var npcSummary = h('div', { class: 'rs-npc-pick-npc' }, [
      npcThumb,
      h('div', { style: 'min-width:0;flex:1;' }, [
        h('div', { class: 'rs-camp-npc-name', style: 'font-size:13px;', text: npc.nome || '(senza nome)' }),
        h('div', { class: 'rs-camp-npc-role', text: (npc.ruolo || 'NPC') + (npc.citta ? ' · ' + npc.citta : '') })
      ])
    ]);
    m.appendChild(npcSummary);

    if (!allCamps.length) {
      m.appendChild(h('div', { class: 'rs-hint', style: 'font-size:13.5px;color:var(--text-muted);line-height:1.5;' }, [
        'Nessuna campagna presente nel Calendario. Crea prima una campagna nella sezione Calendario: apparirà automaticamente anche qui.'
      ]));
      var emptyBtns = h('div', { class: 'rs-row-btns' });
      emptyBtns.appendChild(calBtn('Chiudi', 'Chiudi', close, 'rs-btn', false));
      emptyBtns.appendChild(calBtn('📅 Vai al Calendario', 'Apri la sezione Calendario', function () { close(); rsGo('calendario'); }, 'rs-btn gold', false));
      m.appendChild(emptyBtns);
      bg.appendChild(m);
      document.body.appendChild(bg);
      return;
    }

    var activeCamps = allCamps.filter(function (c) { return calNormStatus(c.status) !== 'conclusa'; });
    var concludedCamps = allCamps.filter(function (c) { return calNormStatus(c.status) === 'conclusa'; });
    var orderedCamps = activeCamps.concat(concludedCamps);

    var sel = h('select', { class: 'rs-in' });
    var defaultId = '';
    orderedCamps.forEach(function (c) {
      if (!defaultId && c.id !== curCid) defaultId = c.id;
    });
    if (!defaultId && orderedCamps[0]) defaultId = orderedCamps[0].id;

    orderedCamps.forEach(function (c) {
      var stLbl = CAL_STATUS[calNormStatus(c.status)];
      var lbl = (c.title || 'Senza titolo') + (c.master ? ' — Master: ' + c.master : '') + ' (' + stLbl + ')' + (c.id === curCid ? ' [attuale]' : '');
      var opt = h('option', { value: c.id, text: lbl });
      if (c.id === defaultId) opt.selected = true;
      sel.appendChild(opt);
    });

    m.appendChild(h('div', null, [
      h('label', { text: 'Seleziona campagna del Calendario' }),
      sel
    ]));

    var previewWrap = h('div');
    function paintSelectedCamp() {
      previewWrap.innerHTML = '';
      var chosen = _cal.campaigns[sel.value];
      if (!chosen) return;
      var cObj = {};
      Object.keys(chosen).forEach(function (k) { cObj[k] = chosen[k]; });
      cObj.id = sel.value;
      var cnt = npcArchListForCampaign(cObj.id).length;
      var pv = h('div', { class: 'rs-npc-pick-preview' });
      pv.appendChild(calLogoEl(cObj, 'sz-agenda'));
      var info = h('div', { style: 'min-width:0;flex:1;' });
      var bRow = h('div', { class: 'rs-camp-card-badges', style: 'margin-bottom:3px;' });
      bRow.appendChild(calBadgeLane(cObj.lane));
      bRow.appendChild(calBadgeStatus(cObj.status));
      info.appendChild(bRow);
      info.appendChild(h('div', { style: 'font-weight:700;font-size:13.5px;color:var(--text-strong);', text: cObj.title || 'Senza titolo' }));
      info.appendChild(h('div', { style: 'font-size:11.8px;color:var(--text-muted);margin-top:2px;', text: 'Master: ' + (cObj.master || '—') + ' · Sessioni: ' + calDone(cObj) + '/' + calPlanned(cObj) + ' · NPC archiviati: ' + cnt }));
      pv.appendChild(info);
      previewWrap.appendChild(pv);
    }
    sel.addEventListener('change', paintSelectedCamp);
    paintSelectedCamp();
    m.appendChild(previewWrap);

    var btns = h('div', { class: 'rs-row-btns' });
    if (curCid) {
      var unBtn = calBtn('↩ Rimuovi dall\'archivio', 'Riporta l\'NPC nell\'Archivio Personaggi generale', function () {
        close();
        rsRemoveNpcFromArchive(npc._id, false);
      }, 'rs-btn danger', false);
      unBtn.style.marginRight = 'auto';
      btns.appendChild(unBtn);
    }
    btns.appendChild(calBtn('Annulla', 'Annulla', close, 'rs-btn', false));
    btns.appendChild(calBtn(curCid ? '⇄ Sposta qui' : '📦 Archivia qui', 'Conferma archiviazione nella campagna', function () {
      var chosenId = sel.value;
      if (!chosenId) return;
      close();
      rsArchiveNpcToCampaign(npc._id, chosenId);
    }, 'rs-btn gold', false));
    m.appendChild(btns);

    bg.appendChild(m);
    document.body.appendChild(bg);
    setTimeout(function () { try { sel.focus(); } catch (e) {} }, 20);
  }

  /* ----- Pannello laterale destro: Card Campagne + Filtri + Accordion ----- */
  function npcArchDistinctMasters() {
    var seen = {};
    var out = [];
    calCampaignsArr().forEach(function (c) {
      var m = String(c.master || '').trim();
      if (!m) return;
      var k = m.toLowerCase();
      if (!seen[k]) { seen[k] = true; out.push(m); }
    });
    out.sort(function (a, b) { return a.localeCompare(b, 'it', { sensitivity: 'base' }); });
    return out;
  }

  function npcArchPopulateMasterSelect(sel) {
    if (!sel) return;
    var masters = npcArchDistinctMasters();
    var cur = _npcArch.filterMaster || '';
    var curValid = !cur || masters.some(function (m) { return m.toLowerCase() === cur.toLowerCase(); });
    if (!curValid) { cur = ''; _npcArch.filterMaster = ''; }
    sel.innerHTML = '';
    sel.appendChild(h('option', { value: '', text: '🧙 Tutti i Master' }));
    masters.forEach(function (m) {
      var op = h('option', { value: m, text: 'Master: ' + m });
      if (cur && m.toLowerCase() === cur.toLowerCase()) op.selected = true;
      sel.appendChild(op);
    });
  }

  function npcArchUpdateConcluseBtn(btn) {
    if (!btn) return;
    var conclCount = calCampaignsArr().filter(function (c) { return calNormStatus(c.status) === 'conclusa'; }).length;
    var suffix = conclCount ? ' (' + conclCount + ')' : '';
    btn.classList.toggle('is-on', !!_npcArch.showConcluse);
    btn.textContent = (_npcArch.showConcluse ? '👁 Concluse' : '🙈 Concluse') + suffix;
    btn.title = _npcArch.showConcluse
      ? 'Le campagne concluse sono visibili come ricordo (clicca per nasconderle)'
      : 'Le campagne concluse sono nascoste (clicca per mostrarle)';
  }

  function npcArchUpdatePanelCounters(root) {
    if (!root) return;
    var sub = root.querySelector('.rs-npc-arch-sub');
    if (!sub) return;
    var counts = rsGetNpcArchiveCounts();
    var nCamps = calCampaignsArr().length;
    sub.textContent = counts.archived + ' NPC archiviati · ' + nCamps + (nCamps === 1 ? ' campagna' : ' campagne');
  }

  function npcArchBuildNpcRow(npc, campId) {
    var row = h('div', { class: 'rs-camp-npc-row', title: 'Clicca per aprire la scheda di ' + (npc.nome || 'questo NPC') + ' · Trascina su un\'altra campagna per spostarlo' });
    if (npc.stato === 'ferito') row.style.borderLeft = '3px solid #a63434';
    else if (npc.stato === 'morto') row.style.opacity = '0.62';

    row.appendChild(h('span', { class: 'rs-npc-drag-grip', text: '⋮⋮', title: 'Trascina in un\'altra campagna' }));

    var thumb = h('div', { class: 'rs-camp-npc-thumb' });
    if (npc.immagine && validImg(npc.immagine)) {
      var im = h('img', { src: npc.immagine, alt: npc.nome || '' });
      im.addEventListener('error', function () { thumb.innerHTML = ''; thumb.textContent = '🧙'; });
      thumb.appendChild(im);
    } else {
      thumb.textContent = '🧙';
    }
    row.appendChild(thumb);

    var statusTag = npc.stato === 'ferito' ? ' 🩸' : (npc.stato === 'morto' ? ' ☠' : '');
    var nameEl = h('div', { class: 'rs-camp-npc-name', text: (npc.nome || '(senza nome)') + statusTag });
    if (npc.stato === 'morto') nameEl.style.textDecoration = 'line-through';
    var roleTxt = (npc.ruolo || 'Personaggio') + (npc.eta ? ' · ' + npc.eta + ' anni' : '');
    row.appendChild(h('div', { class: 'rs-camp-npc-info' }, [
      nameEl,
      h('div', { class: 'rs-camp-npc-role', text: roleTxt })
    ]));

    var acts = h('div', { class: 'rs-camp-npc-acts' });
    acts.appendChild(calBtn('📖', 'Apri scheda NPC nel Generatore', function () {
      if (typeof caricaNpcDaArchivio === 'function') caricaNpcDaArchivio(npc);
    }, 'rs-icon-btn', true));
    acts.appendChild(calBtn('⇄', 'Sposta in un\'altra campagna', function () {
      rsOpenNpcArchiveModal(npc, campId);
    }, 'rs-icon-btn', true));
    acts.appendChild(calBtn('↩', 'Rimuovi dall\'archivio di questa campagna', function () {
      rsRemoveNpcFromArchive(npc._id, false);
    }, 'rs-icon-btn danger', true));
    row.appendChild(acts);

    row.addEventListener('click', function (e) {
      e.stopPropagation();
      if (typeof caricaNpcDaArchivio === 'function') caricaNpcDaArchivio(npc);
    });

    rsAttachNpcRowDrag(row, npc, campId);
    return row;
  }

  function npcArchBuildCampaignCard(c, listContainer) {
    var color = c.color || CAL_COLORS[0];
    var lane = calNormLane(c.lane);
    var st = calNormStatus(c.status);
    var isExp = !!_npcArch.expanded[c.id];
    var archivedNpcs = npcArchListForCampaign(c.id);

    var card = h('div', {
      class: 'rs-npc-camp-card' + (isExp ? ' is-expanded' : '') + (st === 'conclusa' ? ' is-conclusa' : ''),
      'data-camp-id': c.id
    });
    card.style.setProperty('--camp-color', color);

    var head = h('div', { class: 'rs-camp-card-head' });
    head.appendChild(calLogoEl(c, 'sz-npc-card'));
    var titles = h('div', { class: 'rs-camp-card-titles' });
    var badges = h('div', { class: 'rs-camp-card-badges' });
    badges.appendChild(calBadgeLane(lane));
    badges.appendChild(calBadgeStatus(st));
    titles.appendChild(badges);
    titles.appendChild(h('h3', { class: 'rs-camp-card-name', text: c.title || 'Senza titolo' }));
    head.appendChild(titles);
    head.appendChild(h('span', { class: 'rs-npc-camp-chev', text: isExp ? '▾' : '▸', title: isExp ? 'Comprimi elenco NPC' : 'Espandi elenco NPC' }));
    card.appendChild(head);

    var meta = h('div', { class: 'rs-npc-camp-meta' });
    meta.appendChild(h('span', null, ['Master: ', h('b', { text: c.master || '—' })]));
    meta.appendChild(h('span', null, ['Sessioni: ', h('b', { text: calDone(c) + '/' + calPlanned(c) })]));
    meta.appendChild(h('span', { class: 'rs-npc-camp-count' + (archivedNpcs.length ? ' has-npcs' : '') }, [
      '📦 NPC: ',
      h('b', { text: String(archivedNpcs.length) })
    ]));
    card.appendChild(meta);

    if (isExp) {
      var body = h('div', { class: 'rs-npc-camp-body' });
      body.addEventListener('click', function (e) { e.stopPropagation(); });
      if (!archivedNpcs.length) {
        body.appendChild(h('div', {
          class: 'rs-npc-camp-empty',
          text: 'Nessun NPC archiviato qui. Trascina un NPC sopra questa card o clicca 📦 nell\'Archivio Personaggi.'
        }));
      } else {
        archivedNpcs.forEach(function (npc) {
          body.appendChild(npcArchBuildNpcRow(npc, c.id));
        });
      }
      card.appendChild(body);
    }

    card.addEventListener('click', function () {
      _npcArch.expanded[c.id] = !_npcArch.expanded[c.id];
      if (listContainer) {
        _npcArch.lastListScroll = listContainer.scrollTop;
        npcArchPaintCardsList(listContainer);
        npcArchRestoreScroll(listContainer);
      }
    });

    /* Drop target per Drag & Drop NPC */
    card.addEventListener('dragenter', function (e) {
      if (!_npcArch.dragNpcId && !(e.dataTransfer && e.dataTransfer.types)) return;
      e.preventDefault();
      var others = document.querySelectorAll('.rs-npc-camp-card.is-drag-over');
      for (var i = 0; i < others.length; i++) if (others[i] !== card) others[i].classList.remove('is-drag-over');
      card.classList.add('is-drag-over');
    });
    card.addEventListener('dragover', function (e) {
      if (!_npcArch.dragNpcId && !(e.dataTransfer && e.dataTransfer.types)) return;
      e.preventDefault();
      try { e.dataTransfer.dropEffect = 'move'; } catch (err) {}
      if (!card.classList.contains('is-drag-over')) card.classList.add('is-drag-over');
    });
    card.addEventListener('dragleave', function (e) {
      if (e.relatedTarget && card.contains(e.relatedTarget)) return;
      card.classList.remove('is-drag-over');
    });
    card.addEventListener('drop', function (e) {
      e.preventDefault();
      e.stopPropagation();
      card.classList.remove('is-drag-over');
      document.body.classList.remove('rs-npc-dragging-active');
      var nid = _npcArch.dragNpcId || '';
      if (!nid && e.dataTransfer) {
        try { nid = e.dataTransfer.getData('text/plain') || ''; } catch (err) {}
      }
      _npcArch.dragNpcId = '';
      _npcArch.dragFromCampId = '';
      if (nid) rsArchiveNpcToCampaign(nid, c.id);
    });

    return card;
  }

  function npcArchPaintCardsList(listEl) {
    if (!listEl) return;
    listEl.innerHTML = '';
    var all = calCampaignsArr();
    if (!all.length) {
      var empty = h('div', { class: 'rs-npc-camp-empty', style: 'padding:1.25rem 0.85rem;' });
      empty.appendChild(h('div', { style: 'font-size:1.5rem;margin-bottom:0.35rem;', text: '📅' }));
      empty.appendChild(h('div', { text: 'Nessuna campagna presente nel Calendario. Ogni nuova campagna creata comparirà qui automaticamente.' }));
      var goWrap = h('div', { style: 'margin-top:0.7rem;' });
      goWrap.appendChild(calBtn('📅 Apri Calendario', 'Vai alla sezione Calendario', function () { rsGo('calendario'); }, 'rs-btn gold sm', false));
      empty.appendChild(goWrap);
      listEl.appendChild(empty);
      return;
    }

    var q = String(_npcArch.search || '').trim().toLowerCase();
    var mFilter = String(_npcArch.filterMaster || '').trim().toLowerCase();
    var filtered = all.filter(function (c) {
      var st = calNormStatus(c.status);
      if (!_npcArch.showConcluse && st === 'conclusa') return false;
      if (mFilter && String(c.master || '').trim().toLowerCase() !== mFilter) return false;
      if (q && String(c.title || '').toLowerCase().indexOf(q) === -1) return false;
      return true;
    });

    if (!filtered.length) {
      var noMatch = h('div', { class: 'rs-npc-camp-empty', style: 'padding:1.15rem 0.8rem;' });
      noMatch.appendChild(h('div', { text: 'Nessuna campagna corrisponde ai filtri selezionati.' }));
      var resetWrap = h('div', { style: 'margin-top:0.6rem;' });
      resetWrap.appendChild(calBtn('Mostra tutte', 'Azzera i filtri del pannello campagne', function () {
        _npcArch.search = '';
        _npcArch.filterMaster = '';
        _npcArch.showConcluse = true;
        npcArchSavePrefs();
        npcArchRefreshSlotInPlace();
      }, 'rs-btn sm', false));
      noMatch.appendChild(resetWrap);
      listEl.appendChild(noMatch);
      return;
    }

    filtered.forEach(function (c) {
      listEl.appendChild(npcArchBuildCampaignCard(c, listEl));
    });
  }

  function rsToggleNpcCampaignPanel(forceState) {
    npcArchLoadLocalInit();
    _npcArch.panelOpen = (typeof forceState === 'boolean') ? forceState : !_npcArch.panelOpen;
    npcArchSavePrefs();
    npcArchRefreshSlotInPlace();
  }

  function rsBuildNpcCampaignSlot() {
    npcArchEnsureListeners();
    npcArchEnsureIds();
    var slot = h('aside', { id: 'rs-npc-camp-slot', class: 'rs-npc-camp-slot' });
    var counts = rsGetNpcArchiveCounts();

    if (!_npcArch.panelOpen) {
      var colWrap = h('div', { style: 'display:flex;justify-content:flex-end;' });
      var openBtn = h('button', {
        type: 'button',
        class: 'rs-npc-camp-collapsed-btn',
        title: 'Apri il pannello Archivio NPC per Campagna (puoi anche trascinarci sopra un NPC)'
      }, [
        h('span', { text: '📦' }),
        h('span', { class: 'rs-npc-camp-collapsed-badge', text: String(counts.archived) }),
        h('span', { class: 'rs-npc-camp-collapsed-lbl', text: 'Archivio Campagne' }),
        h('span', { style: 'font-size:11px;opacity:0.75;', text: '◂' })
      ]);
      openBtn.addEventListener('click', function () { rsToggleNpcCampaignPanel(true); });

      var hoverTimer = null;
      openBtn.addEventListener('dragenter', function (e) {
        if (!_npcArch.dragNpcId) return;
        e.preventDefault();
        openBtn.classList.add('is-drag-over');
        if (!hoverTimer) {
          hoverTimer = setTimeout(function () {
            hoverTimer = null;
            rsToggleNpcCampaignPanel(true);
          }, 260);
        }
      });
      openBtn.addEventListener('dragover', function (e) {
        if (!_npcArch.dragNpcId) return;
        e.preventDefault();
      });
      openBtn.addEventListener('dragleave', function (e) {
        if (e.relatedTarget && openBtn.contains(e.relatedTarget)) return;
        openBtn.classList.remove('is-drag-over');
        if (hoverTimer) { clearTimeout(hoverTimer); hoverTimer = null; }
      });
      colWrap.appendChild(openBtn);
      slot.appendChild(colWrap);
      return slot;
    }

    var panel = h('div', { class: 'rs-npc-camp-panel' });
    var nCamps = calCampaignsArr().length;
    var head = h('div', { class: 'rs-npc-arch-head' }, [
      h('div', { class: 'rs-npc-arch-head-left' }, [
        h('span', { class: 'rs-npc-arch-head-ico', text: '📦' }),
        h('div', { style: 'min-width:0;' }, [
          h('div', { class: 'rs-npc-arch-title', text: 'Archivio Campagne' }),
          h('div', { class: 'rs-npc-arch-sub', text: counts.archived + ' NPC archiviati · ' + nCamps + (nCamps === 1 ? ' campagna' : ' campagne') })
        ])
      ]),
      h('button', {
        type: 'button',
        class: 'rs-npc-arch-close',
        title: 'Chiudi pannello laterale per liberare spazio',
        text: 'Chiudi ▸',
        onclick: function () { rsToggleNpcCampaignPanel(false); }
      })
    ]);
    panel.appendChild(head);

    var controls = h('div', { class: 'rs-npc-arch-controls' });
    var searchWrap = h('div', { class: 'rs-npc-arch-search-wrap' });
    searchWrap.appendChild(h('span', { class: 'rs-npc-arch-search-ico', text: '🔍' }));
    var searchIn = h('input', {
      type: 'search',
      class: 'rs-in rs-npc-arch-search',
      placeholder: 'Cerca campagna per nome…',
      autocomplete: 'off',
      value: _npcArch.search || ''
    });
    searchWrap.appendChild(searchIn);
    controls.appendChild(searchWrap);

    var filterRow = h('div', { class: 'rs-npc-arch-filter-row' });
    var masterSel = h('select', { class: 'rs-in rs-npc-arch-master', title: 'Filtra campagne per Master' });
    npcArchPopulateMasterSelect(masterSel);
    var concluseBtn = h('button', { type: 'button', class: 'rs-npc-concluse-btn' });
    npcArchUpdateConcluseBtn(concluseBtn);
    filterRow.appendChild(masterSel);
    filterRow.appendChild(concluseBtn);
    controls.appendChild(filterRow);
    panel.appendChild(controls);

    var listEl = h('div', { class: 'rs-npc-arch-list' });
    npcArchPaintCardsList(listEl);
    panel.appendChild(listEl);
    npcArchRestoreScroll(listEl);

    searchIn.addEventListener('input', function () {
      _npcArch.search = searchIn.value;
      _npcArch.lastListScroll = 0;
      npcArchPaintCardsList(listEl);
    });
    masterSel.addEventListener('change', function () {
      _npcArch.filterMaster = masterSel.value;
      _npcArch.lastListScroll = 0;
      npcArchPaintCardsList(listEl);
    });
    concluseBtn.addEventListener('click', function () {
      _npcArch.showConcluse = !_npcArch.showConcluse;
      npcArchSavePrefs();
      npcArchUpdateConcluseBtn(concluseBtn);
      npcArchPaintCardsList(listEl);
    });

    slot.appendChild(panel);
    return slot;
  }

  function rsGetShowArchivedInMain() {
    npcArchLoadLocalInit();
    return !!_npcArch.showArchivedInMain;
  }
  function rsToggleShowArchivedInMain() {
    npcArchLoadLocalInit();
    _npcArch.showArchivedInMain = !_npcArch.showArchivedInMain;
    npcArchSavePrefs();
  }

  /* ---------- export globali ---------- */
  window.rsRenderSection = rsRenderSection;
  window.rsBuildChrome = buildChrome;
  window.rsRefreshChrome = rsRefreshChrome;
  window.rsGo = rsGo;
  window.rsBuildNpcCampaignSlot = rsBuildNpcCampaignSlot;
  window.rsSyncGeneratoreLayout = rsSyncGeneratoreLayout;
  window.rsToggleNpcCampaignPanel = rsToggleNpcCampaignPanel;
  window.rsOpenNpcArchiveModal = rsOpenNpcArchiveModal;
  window.rsAttachNpcRowDrag = rsAttachNpcRowDrag;
  window.rsAttachUnarchiveDropZone = rsAttachUnarchiveDropZone;
  window.rsGetNpcCampaignId = rsGetNpcCampaignId;
  window.rsGetNpcCampaignTitle = rsGetNpcCampaignTitle;
  window.rsGetNpcArchiveCounts = rsGetNpcArchiveCounts;
  window.rsGetShowArchivedInMain = rsGetShowArchivedInMain;
  window.rsToggleShowArchivedInMain = rsToggleShowArchivedInMain;
  window.rsOnNpcDeleted = rsOnNpcDeleted;
  window.rsExportPersonaggi = rsExportPersonaggi;
  window.rsSyncImportedPersonaggi = rsSyncImportedPersonaggi;
})();
