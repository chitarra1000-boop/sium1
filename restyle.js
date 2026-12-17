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
    { id: 'master', cardId: 'b_master', title: 'STRUMENTI MASTER', glyph: '🛠️', sub: 'Generatore NPC, lanciatore dadi, statistiche & caos', section: 'cat_master' }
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
    emporio: 'compendio', bestiario: 'compendio', incantesimi: 'compendio', libri: 'compendio',
    mappa: 'atlante', storia: 'atlante', archivio: 'atlante',
    tavolo: 'tavolo', iniziativa: 'tavolo', schedepg: 'tavolo', scheda: 'tavolo', note: 'tavolo',
    generatore: 'master', dadi: 'master', caos: 'master',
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

  function cardTitle(cardId, def) { var c = UI.cards[cardId]; return (c && c.title) ? c.title : def; }
  function cardImg(cardId) { var c = UI.cards[cardId]; return (c && c.img) ? c.img : ''; }

  function isListPage() { return /^(home|cat_|razze$|classi$)/.test(state.section); }
  function isDocPage() { return /^(razza|classe|sottoclasse)$/.test(state.section); }
  function safeRerender() {
    try {
      if (isListPage()) { renderMain(); return; }
      if (isDocPage()) {
        if (Date.now() - _lastLocalWrite < 1800) return;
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
    ['races', 'classes', 'subclasses'].forEach(function (k) {
      _db.ref(k).on('value', function (snap) {
        DATA[k] = snap.val() || {};
        /* firma dei soli dati "card" (nome, immagine, classe): se cambia, la pagina va aggiornata subito anche in modalita' dettaglio */
        var m = DATA[k], sig = Object.keys(m).sort().map(function (id) { var d = m[id] || {}; return id + '|' + (d.name || '') + '|' + (d.img || '') + '|' + (d.classId || ''); }).join('~');
        var changed = _sigs[k] !== undefined && _sigs[k] !== sig; _sigs[k] = sig;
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
    return asArray(doc && doc.blocks).filter(function (b) { return b && b.type; }).map(function (b) {
      if (b.type === 'table') {
        var cols = asArray(b.cols).map(function (c) { return c == null ? '' : String(c); }); if (!cols.length) cols = ['Colonna 1', 'Colonna 2'];
        var rows = asArray(b.rows).map(function (r) { var a = asArray(r).map(function (c) { return c == null ? '' : String(c); }); while (a.length < cols.length) a.push(''); return a.slice(0, cols.length); });
        return { type: 'table', cols: cols, rows: rows };
      }
      return b;
    });
  }
  var _saveTimers = {};
  function saveBlocks(kind, id, blocks, immediate) {
    var key = kind + '/' + id;
    clearTimeout(_saveTimers[key]);
    var go = function () {
      _lastLocalWrite = Date.now();
      var clean = JSON.parse(JSON.stringify(blocks));
      _db.ref(key + '/blocks').set(clean.length ? clean : null);
    };
    if (immediate) go(); else _saveTimers[key] = setTimeout(go, 500);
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

  function editBlock(b, ctx, i) {
    var kindLbl = { title: 'Titolo', subtitle: 'Sottotitolo', text: 'Paragrafo', table: 'Tabella', image: 'Immagine' }[b.type] || b.type;
    var frame = h('div', { class: 'rs-edit-frame' });
    var bar = h('div', { class: 'rs-edit-bar' }, [h('span', { class: 'rs-edit-kind', text: kindLbl }), h('span', { class: 'rs-spacer' })]);
    bar.appendChild(h('button', { class: 'rs-btn sm', text: '↑', title: 'Sposta su', onclick: function () { ctx.move(i, -1); } }));
    bar.appendChild(h('button', { class: 'rs-btn sm', text: '↓', title: 'Sposta giù', onclick: function () { ctx.move(i, 1); } }));
    bar.appendChild(h('button', { class: 'rs-btn sm danger', text: '🗑', title: 'Elimina blocco', onclick: function () { if (confirm('Eliminare questo blocco?')) ctx.remove(i); } }));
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
      function paint() { pv.innerHTML = ''; if (u.value && validImg(u.value.trim())) pv.appendChild(h('img', { class: 'rs-b-img', src: u.value.trim(), style: 'max-height:260px;' })); }
      u.addEventListener('input', function () { b.url = u.value.trim(); paint(); ctx.save(); });
      cap.addEventListener('input', function () { b.caption = cap.value; ctx.save(); });
      frame.appendChild(u); frame.appendChild(cap); frame.appendChild(pv); paint();
    } else if (b.type === 'table') {
      var wrapT = h('div', { class: 'rs-table-wrap' }), tbl = h('table', { class: 'rs-table' });
      function build() {
        tbl.innerHTML = '';
        var th = h('thead'), trh = h('tr');
        b.cols.forEach(function (c, ci) {
          var ci_in = h('input', { type: 'text', value: c, placeholder: 'Colonna' }); ci_in.addEventListener('input', function () { b.cols[ci] = ci_in.value; ctx.save(); });
          var del = h('button', { class: 'rs-btn sm danger', text: '✕', title: 'Elimina colonna', style: 'margin-top:4px;', onclick: function () { if (b.cols.length <= 1) return; b.cols.splice(ci, 1); b.rows.forEach(function (r) { r.splice(ci, 1); }); ctx.save(true); build(); } });
          trh.appendChild(h('th', null, [ci_in, del]));
        });
        trh.appendChild(h('th', { text: '' })); th.appendChild(trh); tbl.appendChild(th);
        var tb = h('tbody');
        b.rows.forEach(function (r, ri) {
          var tr = h('tr');
          r.forEach(function (cv, ci) { var cin = h('input', { type: 'text', value: cv }); cin.addEventListener('input', function () { b.rows[ri][ci] = cin.value; ctx.save(); }); tr.appendChild(h('td', null, [cin])); });
          tr.appendChild(h('td', null, [h('button', { class: 'rs-btn sm danger', text: '✕', title: 'Elimina riga', onclick: function () { b.rows.splice(ri, 1); ctx.save(true); build(); } })]));
          tb.appendChild(tr);
        });
        tbl.appendChild(tb);
      }
      build(); wrapT.appendChild(tbl); frame.appendChild(wrapT);
      var tools = h('div', { class: 'rs-edit-bar', style: 'margin-top:0.55rem;margin-bottom:0;' });
      tools.appendChild(h('button', { class: 'rs-btn sm', text: '＋ Riga', onclick: function () { b.rows.push(b.cols.map(function () { return ''; })); ctx.save(true); build(); } }));
      tools.appendChild(h('button', { class: 'rs-btn sm', text: '＋ Colonna', onclick: function () { b.cols.push('Nuova'); b.rows.forEach(function (r) { r.push(''); }); ctx.save(true); build(); } }));
      tools.appendChild(h('button', { class: 'rs-btn sm', text: '⚡ Progressione livelli 1–20', title: 'Riempie la tabella con Livello / Bonus competenza / Privilegi', onclick: function () {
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

    var hero = h('div', { class: 'rs-doc-hero' });
    var hb = h('div', { class: 'rs-doc-hero-body' });
    hb.appendChild(h('div', null, [h('div', { class: 'rs-edit-kind', style: 'color:var(--gold);margin-bottom:0.3rem;', text: K.one }), h('h1', { class: 'rs-title rs-h1', text: doc.name })]));
    if (D) {
      var act = h('div', { style: 'display:flex;gap:0.5rem;flex-wrap:wrap;' });
      act.appendChild(h('button', { class: 'rs-btn', text: '✎ Nome e immagine', onclick: function () { editDocCard(kind, id); } }));
      act.appendChild(h('button', { class: 'rs-btn' + (state.rsEdit ? ' gold' : ''), text: state.rsEdit ? '✔ Fine modifica' : '✎ Modifica contenuto', onclick: function () { state.rsEdit = !state.rsEdit; renderMain(); } }));
      act.appendChild(h('button', { class: 'rs-btn danger', text: '🗑 Elimina', onclick: function () {
        var extra = (kind === 'classes' && sortedDocs('subclasses', function (s) { return s.classId === id; }).length) ? '\n\nATTENZIONE: verranno eliminate anche le sue sottoclassi.' : '';
        if (!confirm('Eliminare "' + doc.name + '"?' + extra)) return;
        if (kind === 'classes') sortedDocs('subclasses', function (s) { return s.classId === id; }).forEach(function (s) { _db.ref('subclasses/' + s.id).remove(); });
        _db.ref(kind + '/' + id).remove();
        state.rsEdit = false; backFn();
      } }));
      hb.appendChild(act);
    }
    hero.appendChild(hb); page.appendChild(hero);

    var blocks = normBlocks(doc);
    var editing = D && state.rsEdit;
    var blocksWrap = h('div', { class: 'rs-blocks' });
    var ctx = {
      save: function (imm) { saveBlocks(kind, id, blocks, imm); },
      move: function (i, d) { var j = i + d; if (j < 0 || j >= blocks.length) return; var t = blocks[i]; blocks[i] = blocks[j]; blocks[j] = t; saveBlocks(kind, id, blocks, true); paint(); },
      remove: function (i) { blocks.splice(i, 1); saveBlocks(kind, id, blocks, true); paint(); }
    };
    function paint() {
      blocksWrap.innerHTML = '';
      if (!blocks.length) blocksWrap.appendChild(h('div', { class: 'rs-empty', text: editing ? 'Nessun contenuto. Aggiungi il primo blocco qui sotto.' : 'Nessun contenuto ancora.' }));
      blocks.forEach(function (b, i) { blocksWrap.appendChild(h('div', { class: 'rs-block' }, [editing ? editBlock(b, ctx, i) : viewBlock(b)])); });
    }
    paint();
    /* layout: immagine a sinistra (intera, non ritagliata) + contenuti a destra */
    var layout = h('div', { class: 'rs-doc-layout' });
    var side = h('div', { class: 'rs-doc-side' });
    var figure = h('div', { class: 'rs-doc-figure' });
    if (doc.img && validImg(doc.img)) {
      var im = h('img', { src: doc.img, alt: doc.name, loading: 'lazy' });
      im.onerror = function () { figure.innerHTML = ''; figure.appendChild(h('div', { class: 'rs-doc-ph', style: artStyle(id), text: K.glyph })); };
      figure.appendChild(im);
    } else {
      figure.appendChild(h('div', { class: 'rs-doc-ph', style: artStyle(id), text: K.glyph }));
    }
    side.appendChild(figure);
    if (D) side.appendChild(h('button', { class: 'rs-btn sm', style: 'margin-top:0.6rem;width:100%;justify-content:center;', text: doc.img ? '✎ Cambia immagine' : '＋ Aggiungi immagine (URL)', onclick: function () { editDocCard(kind, id); } }));
    var mainCol = h('div', { class: 'rs-doc-main' });
    mainCol.appendChild(blocksWrap);
    layout.appendChild(side); layout.appendChild(mainCol);
    page.appendChild(layout);
    if (editing) {
      var add = h('div', { class: 'rs-addbar' }, [h('span', { text: 'Aggiungi blocco:' })]);
      [['title', 'Titolo'], ['subtitle', 'Sottotitolo'], ['text', 'Paragrafo'], ['table', 'Tabella'], ['image', 'Immagine']].forEach(function (t) {
        add.appendChild(h('button', { class: 'rs-btn sm', text: '＋ ' + t[1], onclick: function () {
          var nb = { type: t[0] };
          if (t[0] === 'table') { nb.cols = ['Colonna 1', 'Colonna 2']; nb.rows = [['', ''], ['', '']]; }
          else if (t[0] === 'image') { nb.url = ''; nb.caption = ''; } else nb.text = '';
          blocks.push(nb); saveBlocks(kind, id, blocks, true); paint();
        } }));
      });
      mainCol.appendChild(add);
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

  /* ---------- dispatcher ---------- */
  function rsRenderSection(sec) {
    try {
      if (sec === 'home') return renderHome();
      if (/^cat_/.test(sec)) return renderCategory(sec.slice(4));
      if (sec === 'razze') return renderDocList('races');
      if (sec === 'classi') return renderDocList('classes');
      if (sec === 'razza') return renderDoc('races');
      if (sec === 'classe') return renderDoc('classes');
      if (sec === 'sottoclasse') return renderDoc('subclasses');
    } catch (e) {
      return h('div', { style: 'padding:2rem;color:#ff9c9c;font-family:monospace;font-size:13px;', html: '<b>Errore pagina:</b><pre>' + esc(String(e && e.stack || e)) + '</pre>' });
    }
    return null;
  }

  /* ---------- strumenti admin (Impostazioni → account + schede) ---------- */
  function userKeyFor(username) { /* stessa logica di _schedaUserKey() per un username arbitrario */
    if (username === 'Matteo' || username === 'Matteo1') return 'Matteo1';
    if (username === 'Enri1') return 'Enrico';
    if (username === 'Luca1') return 'Luca';
    return username;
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

  /* ---------- export globali ---------- */
  window.rsRenderSection = rsRenderSection;
  window.rsBuildChrome = buildChrome;
  window.rsRefreshChrome = rsRefreshChrome;
  window.rsGo = rsGo;
})();
