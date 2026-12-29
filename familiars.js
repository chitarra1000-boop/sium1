/* ============================================================
   FAMIGLI & ALBERO DELLE ABILITÀ (Skill Tree Interattivo)
   Modulo isolato additivo — Sezione Bestiario -> Tab "FAMIGLI"
   Nodo Firebase: familiars/<id>
   Include i 5 famigli del manuale (Bancho-Gama, Betobeto-kun,
   Kawawappa, Ko-Inari, Senryoka) con alberi completi Lv 1..17.
   ============================================================ */
(function () {
  'use strict';

  var LS_FAM_CACHE = 'mercante_familiars_cache_v1';
  var TIER_LEVELS = [1, 3, 5, 9, 13, 17];
  var ACTION_TYPES = ['Passiva', 'Azione', 'Azione Bonus', 'Reazione'];

  /* ---------- Safe localStorage ---------- */
  function safeLsGet(k) {
    try { return localStorage.getItem(k); } catch (e) { return null; }
  }
  function safeLsSet(k, v) {
    try { localStorage.setItem(k, v); } catch (e) { /* noop */ }
  }

  /* ---------- DOM & Role Helpers ---------- */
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

  function isDmUser() {
    try { return typeof isDM === 'function' && !!isDM(); } catch (e) { return false; }
  }
  function toast(msg, kind) {
    try { if (typeof notify === 'function') notify(msg, kind); } catch (e) { /* noop */ }
  }
  function validImgSrc(u) {
    if (!u || typeof u !== 'string') return false;
    var t = u.trim();
    return /^https?:\/\//i.test(t) || /^data:image\//i.test(t);
  }

  /* ---------- Compressione immagine locale via Canvas ---------- */
  function resizeFamiliarImage(file, cb) {
    if (!file) { cb(''); return; }
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var maxW = 520, maxH = 340;
        var w = img.naturalWidth || img.width || maxW;
        var h0 = img.naturalHeight || img.height || maxH;
        var sc = Math.min(1, maxW / w, maxH / h0);
        var cw = Math.max(1, Math.round(w * sc));
        var ch = Math.max(1, Math.round(h0 * sc));
        var cv = document.createElement('canvas');
        cv.width = cw;
        cv.height = ch;
        var ctx = cv.getContext('2d');
        if (!ctx) { cb(''); return; }
        ctx.fillStyle = '#141418';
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

  /* ============================================================
     5 FAMIGLI PREDEFINITI DAL MANUALE (con Alberi Lv 1..17)
     ============================================================ */
  function mkPresetNode(id, name, tier, actionType, prereqId, desc, warlockMode, otherPgMode) {
    var wMode = warlockMode || (tier === 1 ? 'auto_lv1' : (tier === 3 ? 'choice_lv3' : 'none'));
    var oMode = otherPgMode || (tier === 3 ? 'pg_lv15' : (tier === 5 ? 'pg_lv20' : 'none'));
    return {
      id: id,
      name: name,
      tier: tier,
      actionType: actionType,
      prereqId: prereqId || '',
      desc: desc,
      warlockRule: wMode,
      otherPgRule: oMode
    };
  }

  var PRESET_FAMILIARS = [
    {
      id: 'fam_bancho_gama',
      name: 'Bancho-Gama',
      creatureType: 'Mostruosità Piccola (Yokai)',
      accent: '#e67e22',
      glyph: '🐸',
      img: '',
      stats: 'CA 13 · PF 9 (2d6+2) · Vel. 9 m, Nuoto 9 m · Scurovisione 18 m',
      summary: 'Rospo yokai capobanda dalla pipa fumante e dallo sguardo spavaldo. Eccelle in mobilità acrobatica con la lingua, ordini tattici agli alleati e sbuffi infuocati.',
      order: 1,
      nodes: [
        mkPresetNode('bg_1', 'Spirito del Capobanda', 1, 'Passiva', '', 'Il famiglio ottiene +2 Dadi Vita e irradia spavalderia: conferisce vantaggio alle prove di Intimidazione quando assiste il suo padrone entro 3 m.'),
        mkPresetNode('bg_3a', 'Slancio Linguale', 3, 'Azione Bonus', 'bg_1', 'Estende la lingua ancorandola a una superficie o punto solido entro 9 m e si trascina fino a esso senza provocare attacchi d\'opportunità.'),
        mkPresetNode('bg_3b', 'Pipa Elementale I', 3, 'Passiva', 'bg_1', 'Uno spiritello di brace abita la pipa del Bancho-Gama: i suoi attacchi naturali infliggono +1d4 danni da fuoco aggiuntivi e illuminano di luce fioca entro 3 m.'),
        mkPresetNode('bg_5a', 'Ordine Perentorio', 5, 'Reazione', 'bg_3a', 'Quando un alleato entro 9 m inizia il turno o subisce un attacco, il rospo abbaia un comando tattico permettendogli di muoversi di 3 m o effettuare un attacco con arma come reazione.'),
        mkPresetNode('bg_5b', 'Cortina di Fumo Acre', 5, 'Azione', 'bg_3b', 'Espira una densa nube cinerea in una sfera di 3 m di raggio che oscura pesantemente l\'area fino all\'inizio del suo prossimo turno (1/riposo breve).'),
        mkPresetNode('bg_9a', 'Crescita del Boss', 9, 'Passiva', 'bg_5a', 'Cresce di stazza aumentando i Dadi Vita a d8, ottiene +2 alla CA naturale e la portata delle sue manovre con la lingua aumenta di 3 m.'),
        mkPresetNode('bg_9b', 'Presa Avvolgente', 9, 'Azione', 'bg_3a', 'Colpisce una creatura Media o inferiore entro 9 m con la lingua: con TS Forza fallito il bersaglio è tirato di 4,5 m verso il rospo ed è Afferrato.'),
        mkPresetNode('bg_13a', 'Autorità dell\'Oyabun', 13, 'Reazione', 'bg_9a', 'Con un ringhio imperioso impone Svantaggio al tiro per colpire di un nemico entro 9 m che sta attaccando un alleato.'),
        mkPresetNode('bg_13b', 'Pipa Elementale II', 13, 'Azione', 'bg_5b', 'Soffia dalla pipa un cono di braci ardenti di 4,5 m che infligge 4d6 danni da fuoco (TS Destrezza dimezza; 2/riposo breve).'),
        mkPresetNode('bg_17', 'Supremazia del Bancho', 17, 'Azione Bonus', 'bg_13a', 'Emette un ruggito di comando supremo (1/riposo lungo): fino a 3 alleati entro 12 m guadagnano PF temporanei pari al livello del padrone e possono compiere subito un attacco o movimento gratuito con +1d8 danni.')
      ]
    },
    {
      id: 'fam_betobeto_kun',
      name: 'Betobeto-kun',
      creatureType: 'Non Morto / Spirito Minuscolo (Yokai)',
      accent: '#8e6cff',
      glyph: '👣',
      img: '',
      stats: 'CA 14 · PF 7 (2d4+2) · Vel. 9 m · Scurovisione 36 m',
      summary: 'Spiritello notturno sferico e sorridente che tallona i viaggiatori nel buio imitando il suono dei loro passi. Maestro di furtività d\'ombra, posizionamento e terrore.',
      order: 2,
      nodes: [
        mkPresetNode('bb_1', 'Eco dei Passi', 1, 'Passiva', '', 'Ottiene +2 Dadi Vita e può riprodurre passi illusori fino a 18 m, distraendo le sentinelle e concedendo vantaggio ai tiri di Furtività fuori dal combattimento.'),
        mkPresetNode('bb_3a', 'Furtività d\'Ombra', 3, 'Azione Bonus', 'bb_1', 'Mentre si trova in condizioni di luce fioca o oscurità, Betobeto-kun può effettuare l\'azione Nascondersi come Azione Bonus.'),
        mkPresetNode('bb_3b', 'Sussurro Inquietante', 3, 'Azione', 'bb_1', 'Fissa una creatura entro 9 m facendo risuonare passi alle sue spalle: TS Saggezza o il bersaglio diventa Spaventato fino all\'inizio del prossimo turno.'),
        mkPresetNode('bb_5a', 'Crescita Umbratile', 5, 'Passiva', 'bb_3a', 'Cresce a taglia Piccola, i suoi Dadi Vita diventano d6 e i suoi attacchi effettuati dall\'ombra infliggono +1d6 danni necrotici.'),
        mkPresetNode('bb_5b', 'Ombra Pedinatrice', 5, 'Reazione', 'bb_3b', 'Quando un nemico entro 4,5 m si muove, Betobeto-kun scivola silenziosamente nella sua scia muovendosi fino alla propria velocità senza provocare attacchi d\'opportunità.'),
        mkPresetNode('bb_9a', 'Manto Crepuscolare', 9, 'Azione Bonus', 'bb_5a', 'Avvolge sé stesso e gli alleati entro 3 m in un velo di penombra per 1 minuto: concede mezza copertura contro attacchi a distanza (1/riposo breve).'),
        mkPresetNode('bb_9b', 'Seminare il Panico', 9, 'Azione', 'bb_5b', 'Sprigiona un\'ondata d\'angoscia in un cono di 4,5 m equivalente all\'incantesimo Paura (TS Saggezza; 1/riposo breve).'),
        mkPresetNode('bb_13a', 'Passo nel Vuoto', 13, 'Azione Bonus', 'bb_9a', 'Si teletrasporta fino a 18 m da uno spazio di luce fioca o oscurità a un altro spazio analogo visibile, portando con sé piccoli oggetti.'),
        mkPresetNode('bb_13b', 'Paranoia Crescente', 13, 'Passiva', 'bb_9b', 'Ogni creatura Spaventata da Betobeto-kun entro 12 m subisce 2d6 danni psichici all\'inizio del proprio turno e ha velocità dimezzata.'),
        mkPresetNode('bb_17', 'Eclissi Vivente', 17, 'Azione', 'bb_13b', 'Genera una sfera di oscurità soprannaturale di 6 m per 1 minuto (1/riposo lungo): il padrone e gli alleati vedono normalmente attraverso di essa mentre i nemici all\'interno sono Accecati.')
      ]
    },
    {
      id: 'fam_kawawappa',
      name: 'Kawawappa',
      creatureType: 'Fata / Spirito Piccolo (Yokai Fluviale)',
      accent: '#2ec4b6',
      glyph: '🐢',
      img: '',
      stats: 'CA 13 (carapace) · PF 10 (2d6+3) · Vel. 7,5 m, Nuoto 12 m · Anfibio',
      summary: 'Giovane spirito kappa dei torrenti con carapace corazzato e coppa craniale d\'acqua viva. Specializzato in lotta anfibia, controllo del terreno e protezione acquatica.',
      order: 3,
      nodes: [
        mkPresetNode('kw_1', 'Coppa del Fiume (Sara)', 1, 'Passiva', '', 'Ottiene +2 Dadi Vita ed è anfibio; finché la coppa craniale contiene acqua viva dispone di vantaggio alle prove di Atletica e ai tiri per resistere a spinte.'),
        mkPresetNode('kw_3a', 'Presa di Sumo Fluviale', 3, 'Azione', 'kw_1', 'Effettua un colpo in mischia avvolgente: se colpisce una creatura Media o inferiore infligge 1d6 + FOR danni contundenti e il bersaglio è automaticamente Afferrato.'),
        mkPresetNode('kw_3b', 'Getto Torrenziale', 3, 'Azione', 'kw_1', 'Scaglia un getto d\'acqua pressurizzata entro 9 m: 1d8 danni contundenti e spinge il bersaglio di 3 m con TS Forza fallito.'),
        mkPresetNode('kw_5a', 'Ritirata nel Carapace', 5, 'Reazione', 'kw_3a', 'Quando viene bersagliato da un attacco, si ritira parzialmente nel guscio ottenendo +4 alla CA contro quell\'attacco.'),
        mkPresetNode('kw_5b', 'Corrente Scivolosa', 5, 'Azione Bonus', 'kw_3b', 'Allaga un quadrato di 3 m entro 9 m rendendolo terreno difficile scivoloso: i nemici che vi entrano devono superare un TS Destrezza o cadere Proni.'),
        mkPresetNode('kw_9a', 'Crescita Corazzata', 9, 'Passiva', 'kw_5a', 'Cresce a taglia Media, aumenta i Dadi Vita a d8, può Afferrare creature fino alla taglia Grande e funge da cavalcatura acquatica veloce.'),
        mkPresetNode('kw_9b', 'Acqua Rigenerante', 9, 'Azione', 'kw_5b', 'Offre una stilla benedetta della propria coppa a un alleato a contatto, curandolo di 2d8 + bonus di competenza PF (1/riposo breve).'),
        mkPresetNode('kw_13a', 'Vortice del Torrente', 13, 'Azione', 'kw_9a', 'Genera un mulinello d\'acqua in un raggio di 4,5 m: i nemici fallendo un TS Forza subiscono 3d8 danni contundenti e vengono trascinati a contatto.'),
        mkPresetNode('kw_13b', 'Marea Protettiva', 13, 'Reazione', 'kw_9b', 'Alza una cortina d\'acqua attorno a un alleato entro 6 m riducendo i danni di un attacco o effetto ad area di 3d6.'),
        mkPresetNode('kw_17', 'Signore delle Rapide', 17, 'Azione', 'kw_13a', 'Scatena un\'onda fluviale in un cono di 9 m (1/riposo lungo): infligge 6d8 danni contundenti, getta Proni e Intralcia i nemici in bolle vorticose per 1 round.')
      ]
    },
    {
      id: 'fam_ko_inari',
      name: 'Ko-Inari',
      creatureType: 'Celestiale Minuscolo (Volpe Sacra)',
      accent: '#f4c430',
      glyph: '🦊',
      img: '',
      stats: 'CA 14 · PF 8 (2d4+3) · Vel. 12 m · Scurovisione 18 m',
      summary: 'Volpe celestiale messaggera dei santuari Inari. Supporta il gruppo tramite legami telepatici, zampate radiose e Sigilli Divini di benedizione o indebolimento.',
      order: 4,
      nodes: [
        mkPresetNode('ki_1', 'Messaggero I', 1, 'Passiva', '', 'Ottiene +2 Dadi Vita, sensi acuti e comunicazione telepatica costante con il padrone entro 30 m.'),
        mkPresetNode('ki_3a', 'Sigillo Divino I', 3, 'Azione Bonus', 'ki_1', 'Imprime un sigillo luminoso su un alleato entro 9 m conferendogli 1d6 + bonus competenza PF temporanei oppure +1d4 al prossimo Tiro Salvezza (usi pari al B.C. per riposo lungo).'),
        mkPresetNode('ki_3b', 'Zampa Radiosa', 3, 'Azione', 'ki_1', 'Cresce a taglia Piccola e incanala luce sacra nel morso/zampata, infliggendo 1d8 + SAG danni radiosi.'),
        mkPresetNode('ki_5a', 'Forma di Volpe Veloce', 5, 'Azione Bonus', 'ki_3a', 'Assume una silhouette di pura luce agile per 1 minuto: velocità 18 m, ignora il terreno difficile non magico e ottiene vantaggio in Acrobazia.'),
        mkPresetNode('ki_5b', 'Multiattacco Volpino', 5, 'Azione', 'ki_3b', 'Ko-Inari effettua due attacchi con Zampa Radiosa nello stesso turno.'),
        mkPresetNode('ki_9a', 'Sigillo Divino II (Fragilità)', 9, 'Azione Bonus', 'ki_5a', 'Può imprimere i propri Sigilli Divini anche sui nemici entro 9 m: con TS Carisma fallito sottraggono 1d4 ai tiri per colpire e TS fino al prossimo turno.'),
        mkPresetNode('ki_9b', 'Crescita Celestiale II', 9, 'Passiva', 'ki_5b', 'Cresce a taglia Media, i Dadi Vita aumentano a d8 e ogni Zampa Radiosa infligge +1d6 danni radiosi aggiuntivi.'),
        mkPresetNode('ki_13a', 'Messaggero III (Rete Sacra)', 13, 'Passiva', 'ki_9a', 'Collega telepaticamente l\'intero party entro 1 miglio e scherma i pensieri degli alleati collegati da qualsiasi lettura mentale.'),
        mkPresetNode('ki_13b', 'Fiamme Kitsunebi', 13, 'Azione', 'ki_9b', 'Evoca tre fuochi fatui celestiali e li scaglia fino a 18 m: ciascun globo infligge 2d6 danni radiosi o da fuoco (1/riposo breve).'),
        mkPresetNode('ki_17', 'Sigillo Divino III (Santuario)', 17, 'Azione Bonus', 'ki_13a', 'Raddoppia la potenza dei Sigilli Divini: bersaglia due creature contemporaneamente applicando Sigillo di Protezione (+2 CA e resistenza a un danno) o Sigillo di Debolezza.')
      ]
    },
    {
      id: 'fam_senryoka',
      name: 'Senryoka',
      creatureType: 'Non Morto Piccolo (Spirito d\'Armeria)',
      accent: '#63b3ed',
      glyph: '⚔️',
      img: '',
      stats: 'CA 14 (rottami) · PF 9 (2d6+2) · Vel. 9 m, Volo 6 m (fluttuare) · Immunità: Veleno',
      summary: 'Spirito collezionista condensato dall\'energia residua di antichi campi di battaglia. Custodisce un arsenale etereo nella propria sacca e scatena raffiche d\'armi.',
      order: 5,
      nodes: [
        mkPresetNode('sr_1', 'Sacca del Bottino I', 1, 'Passiva', '', 'Ottiene +2 Dadi Vita e una sacca extradimensionale in cui conserva fino a 6 armi o oggetti leggeri del campo di battaglia, porgendoli agli alleati entro 1,5 m.'),
        mkPresetNode('sr_3a', 'Passo Etereo I', 3, 'Azione Bonus', 'sr_1', 'Diventa semi-incorporeo fino a fine turno, attraversando creature e pareti sottili fino a 3 m senza provocare attacchi d\'opportunità.'),
        mkPresetNode('sr_3b', 'Lancio d\'Armeria', 3, 'Azione', 'sr_1', 'Estrae e scaglia un\'arma dalla sacca contro un bersaglio entro 12 m infliggendo 1d8 + DES danni perforanti o taglienti.'),
        mkPresetNode('sr_5a', 'Corazza di Reliquie', 5, 'Reazione', 'sr_3a', 'Assembla piastre e scudi spezzati riducendo di 1d10 + bonus competenza i danni subiti da sé o da un alleato adiacente.'),
        mkPresetNode('sr_5b', 'Raffica d\'Armi I', 5, 'Azione', 'sr_3b', 'Scatena una pioggia di lame raccolte in un cubo di 3 m entro 12 m: 2d6 danni taglienti magici (TS Destrezza dimezza; 1/riposo breve).'),
        mkPresetNode('sr_9a', 'Sacca del Bottino II', 9, 'Azione Bonus', 'sr_5a', 'Infonde energia spettrale in un\'arma estratta per un alleato, conferendole bonus +1 ai tiri per colpire e ai danni per 1 minuto.'),
        mkPresetNode('sr_9b', 'Passo Etereo II', 9, 'Passiva', 'sr_3a', 'Ottiene resistenza ai danni contundenti, perforanti e taglienti non magici e velocità di volo (fluttuare) pari a 12 m.'),
        mkPresetNode('sr_13a', 'Guardia d\'Armi Animate', 13, 'Azione Bonus', 'sr_9a', 'Fa orbitare due armi spettrali attorno a un alleato per 1 minuto: qualsiasi nemico che lo colpisce in mischia subisce 1d8 danni da forza.'),
        mkPresetNode('sr_13b', 'Raffica d\'Armi II', 13, 'Azione', 'sr_5b', 'Potenzia la Raffica d\'Armi a un cubo di 4,5 m per 4d8 danni: chi fallisce il TS è frastornato e subisce Svantaggio ai tiri per colpire fino al prossimo turno.'),
        mkPresetNode('sr_17', 'Etereo III (Mille Lame)', 17, 'Azione', 'sr_13b', 'Scivola tra Piano Materiale ed Etereo liberando l\'intero arsenale in 6 m di raggio (1/riposo lungo): 6d10 danni da forza/taglienti e teletrasporto finale in uno spazio libero.')
      ]
    }
  ];

  /* ============================================================
     STATO MODULO & SINCRONIZZAZIONE FIREBASE (familiars/<id>)
     ============================================================ */
  var _fam = {
    items: {},
    listening: false,
    cacheLoaded: false,
    seedAttempted: false,
    lastSig: '',
    refreshTimer: null,
    selectedId: '',
    search: '',
    classFilter: 'all', /* 'all' | 'tamer' | 'warlock' | 'other' */
    pinnedNodeId: '',
    hoveredNodeId: '',
    resizeCleanup: null
  };

  function computeFamSig(mapObj) {
    if (!mapObj || typeof mapObj !== 'object') return '';
    var ks = Object.keys(mapObj).sort();
    if (!ks.length) return '';
    var parts = [];
    for (var i = 0; i < ks.length; i++) {
      var f = mapObj[ks[i]] || {};
      var nLen = Array.isArray(f.nodes) ? f.nodes.length : (f.nodes && typeof f.nodes === 'object' ? Object.keys(f.nodes).length : 0);
      parts.push(ks[i] + ':' + (f.name || '') + ':' + (f.updatedAt || 0) + ':' + nLen + ':' + (f.img ? f.img.length : 0));
    }
    return parts.join('|');
  }

  function normalizeNodes(rawNodes) {
    var arr = [];
    if (Array.isArray(rawNodes)) arr = rawNodes.slice();
    else if (rawNodes && typeof rawNodes === 'object') {
      arr = Object.keys(rawNodes).map(function (k) { return rawNodes[k]; });
    }
    return arr.filter(function (n) { return n && typeof n === 'object' && n.name; }).map(function (n, idx) {
      var tier = Number(n.tier) || 1;
      if (TIER_LEVELS.indexOf(tier) === -1) tier = 1;
      return {
        id: n.id ? String(n.id) : ('nd_' + idx + '_' + Date.now()),
        name: String(n.name || '').trim(),
        tier: tier,
        actionType: ACTION_TYPES.indexOf(n.actionType) !== -1 ? n.actionType : 'Passiva',
        prereqId: n.prereqId ? String(n.prereqId) : '',
        desc: String(n.desc || '').trim(),
        warlockRule: n.warlockRule || (tier === 1 ? 'auto_lv1' : (tier === 3 ? 'choice_lv3' : 'none')),
        otherPgRule: n.otherPgRule || (tier === 3 ? 'pg_lv15' : (tier === 5 ? 'pg_lv20' : 'none'))
      };
    });
  }

  function normalizeFamiliar(id, raw) {
    var r = raw && typeof raw === 'object' ? raw : {};
    return {
      id: id,
      name: String(r.name || 'Famiglio').trim(),
      creatureType: String(r.creatureType || 'Spirito / Famiglio').trim(),
      accent: String(r.accent || '#D4AF37'),
      glyph: String(r.glyph || '🦊'),
      img: (r.img && validImgSrc(r.img)) ? String(r.img).trim() : '',
      stats: String(r.stats || '').trim(),
      summary: String(r.summary || '').trim(),
      order: r.order != null ? Number(r.order) : 999,
      nodes: normalizeNodes(r.nodes),
      updatedAt: r.updatedAt || 0
    };
  }

  function loadCacheOnce() {
    if (_fam.cacheLoaded) return;
    _fam.cacheLoaded = true;
    var raw = safeLsGet(LS_FAM_CACHE);
    if (raw) {
      try {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          _fam.items = parsed;
          _fam.lastSig = computeFamSig(parsed);
        }
      } catch (e) {}
    }
  }

  function effectiveFamiliarsMap() {
    loadCacheOnce();
    var keys = Object.keys(_fam.items || {});
    if (keys.length > 0) return _fam.items;
    /* Fallback immediato coi 5 famigli del manuale finché il nodo Firebase è vuoto */
    var fallback = {};
    PRESET_FAMILIARS.forEach(function (pf) {
      fallback[pf.id] = JSON.parse(JSON.stringify(pf));
    });
    return fallback;
  }

  function familiarsArray() {
    var src = effectiveFamiliarsMap();
    var list = Object.keys(src).map(function (id) {
      return normalizeFamiliar(id, src[id]);
    });
    list.sort(function (a, b) {
      if (a.order !== b.order) return a.order - b.order;
      return a.name.localeCompare(b.name, 'it', { sensitivity: 'base' });
    });
    return list;
  }

  function famGetCount() {
    famEnsureListeners();
    return familiarsArray().length;
  }

  function syncTabCounterDom() {
    var els = document.querySelectorAll('[data-fam-tab-count]');
    if (!els.length) return;
    var cnt = String(familiarsArray().length);
    for (var i = 0; i < els.length; i++) els[i].textContent = cnt;
  }

  function seedPresetFamiliarsToFirebase(forceMissing, cb) {
    if (!isDmUser() || typeof _db === 'undefined' || !_db) {
      if (cb) cb();
      return;
    }
    var upd = {};
    var now = Date.now();
    PRESET_FAMILIARS.forEach(function (pf) {
      if (forceMissing && _fam.items && _fam.items[pf.id]) return;
      var copy = JSON.parse(JSON.stringify(pf));
      copy.updatedAt = now;
      _fam.items[pf.id] = copy;
      upd[pf.id] = copy;
    });
    if (!Object.keys(upd).length) { if (cb) cb(); return; }
    _fam.lastSig = computeFamSig(_fam.items);
    safeLsSet(LS_FAM_CACHE, JSON.stringify(_fam.items));
    syncTabCounterDom();
    try {
      _db.ref('familiars').update(upd, function () { if (cb) cb(); });
    } catch (e) { if (cb) cb(); }
  }

  function scheduleFamUiRefresh() {
    clearTimeout(_fam.refreshTimer);
    _fam.refreshTimer = setTimeout(function () {
      syncTabCounterDom();
      try {
        if (typeof state === 'undefined' || !state) return;
        if (state.section !== 'bestiario' || state.bestTab !== 'famigli') return;
        if (document.querySelector('.fam-modal-backdrop')) return;
        var host = document.getElementById('fam-tab-root');
        if (host && typeof host._famRepaint === 'function') {
          host._famRepaint();
        }
      } catch (e) {}
    }, 120);
  }

  function famEnsureListeners() {
    loadCacheOnce();
    if (_fam.listening || typeof _db === 'undefined' || !_db) return;
    _fam.listening = true;
    try {
      _db.ref('familiars').on('value', function (snap) {
        var val = snap.val();
        var isEmpty = !val || (typeof val === 'object' && Object.keys(val).length === 0);
        if (isEmpty && isDmUser() && !_fam.seedAttempted) {
          _fam.seedAttempted = true;
          seedPresetFamiliarsToFirebase(false, function () {
            scheduleFamUiRefresh();
          });
          return;
        }
        var nextMap = val || {};
        var nextSig = computeFamSig(nextMap);
        _fam.items = nextMap;
        safeLsSet(LS_FAM_CACHE, JSON.stringify(_fam.items));
        syncTabCounterDom();
        if (nextSig === _fam.lastSig) return;
        _fam.lastSig = nextSig;
        scheduleFamUiRefresh();
      });
    } catch (e) {
      _fam.listening = false;
    }
  }

  function saveFamiliarRecord(famObj, cb) {
    if (!isDmUser() || !famObj || !famObj.id) return;
    /* Se il nodo Firebase era ancora vuoto (fallback attivo), persisti prima anche i preset non modificati */
    if (Object.keys(_fam.items || {}).length === 0) {
      PRESET_FAMILIARS.forEach(function (pf) {
        _fam.items[pf.id] = JSON.parse(JSON.stringify(pf));
      });
    }
    var toStore = JSON.parse(JSON.stringify(famObj));
    toStore.updatedAt = Date.now();
    _fam.items[toStore.id] = toStore;
    _fam.lastSig = computeFamSig(_fam.items);
    safeLsSet(LS_FAM_CACHE, JSON.stringify(_fam.items));
    syncTabCounterDom();
    if (typeof _db !== 'undefined' && _db) {
      try {
        _db.ref('familiars').update(_fam.items, function (err) {
          if (cb) cb(err);
        });
      } catch (e) { if (cb) cb(e); }
    } else if (cb) {
      cb(null);
    }
  }

  function deleteFamiliarRecord(famId, cb) {
    if (!isDmUser() || !famId) return;
    if (Object.keys(_fam.items || {}).length === 0) {
      PRESET_FAMILIARS.forEach(function (pf) {
        if (pf.id !== famId) _fam.items[pf.id] = JSON.parse(JSON.stringify(pf));
      });
      _fam.seedAttempted = true;
    } else {
      delete _fam.items[famId];
    }
    _fam.lastSig = computeFamSig(_fam.items);
    safeLsSet(LS_FAM_CACHE, JSON.stringify(_fam.items));
    syncTabCounterDom();
    if (typeof _db !== 'undefined' && _db) {
      try {
        _db.ref('familiars/' + famId).remove(function (err) {
          if (cb) cb(err);
        });
      } catch (e) { if (cb) cb(e); }
    } else if (cb) {
      cb(null);
    }
  }

  /* ============================================================
     REGOLE DI SBLOCCO PER TAMER / WARLOCK CATENA / ALTRI PG
     ============================================================ */
  var WARLOCK_RULE_OPTS = [
    { key: 'auto_lv1', label: 'Incluso (+3 DV + nodo Lv 1 automatico)' },
    { key: 'choice_lv3', label: 'Sceglibile (1 nodo Lv 3 a scelta · +3 DV)' },
    { key: 'none', label: 'Non accessibile (riservato al Tamer)' }
  ];

  var OTHER_PG_RULE_OPTS = [
    { key: 'pg_lv15', label: 'Sbloccabile al Lv 15 PG (1 nodo Lv 3 a scelta)' },
    { key: 'pg_lv20', label: 'Sbloccabile al Lv 20 PG (1 nodo Lv 5 a scelta)' },
    { key: 'base_lv1', label: 'Disponibile come tratto iniziale Lv 1' },
    { key: 'none', label: 'Non accessibile per Altri PG' }
  ];

  function isNodeAccessibleForMode(node, mode) {
    if (!node) return false;
    if (!mode || mode === 'all' || mode === 'tamer') return true;
    if (mode === 'warlock') {
      return node.warlockRule === 'auto_lv1' || node.warlockRule === 'choice_lv3';
    }
    if (mode === 'other') {
      return node.otherPgRule === 'pg_lv15' || node.otherPgRule === 'pg_lv20' || node.otherPgRule === 'base_lv1';
    }
    return true;
  }

  function formatWarlockUnlockText(node) {
    if (node.warlockRule === 'auto_lv1') return '✓ Sbloccato col Patto della Catena (+3 DV al famiglio + nodo Lv 1)';
    if (node.warlockRule === 'choice_lv3') return '✓ Sceglibile col Patto della Catena (+3 DV + 1 nodo Lv 3 a scelta)';
    return '✕ Non sbloccabile (oltre il limite del Patto della Catena)';
  }

  function formatOtherPgUnlockText(node) {
    if (node.otherPgRule === 'pg_lv15') return '✓ Sbloccabile al Lv 15 del PG (1 nodo Lv 3 a scelta)';
    if (node.otherPgRule === 'pg_lv20') return '✓ Sbloccabile al Lv 20 del PG (1 nodo Lv 5 a scelta)';
    if (node.otherPgRule === 'base_lv1') return '✓ Disponibile come capacità base del famiglio';
    return '✕ Non sbloccabile per Altri PG';
  }

  /* ============================================================
     BANNER / IMMAGINE CARD FAMIGLIO (leggero, statico, cachato)
     ============================================================ */
  var _famEmblemSvg =
    '<svg class="fam-emblem-svg" viewBox="0 0 100 100" width="76" height="76" aria-hidden="true">' +
      '<circle cx="50" cy="50" r="43" fill="none" stroke="currentColor" stroke-width="1.2" stroke-opacity="0.45"/>' +
      '<polygon points="50,14 82,50 50,86 18,50" fill="currentColor" fill-opacity="0.10" stroke="currentColor" stroke-width="1.3"/>' +
      '<circle cx="50" cy="50" r="17" fill="none" stroke="currentColor" stroke-width="1.1"/>' +
    '</svg>';

  function buildFamiliarBanner(fam, isHero) {
    var accent = fam.accent || '#D4AF37';
    var box = h('div', {
      class: 'fam-card-banner' + (isHero ? ' is-hero' : ''),
      style: '--fam-accent:' + accent + ';'
    });

    function mountFallback() {
      box.innerHTML = '';
      box.classList.remove('has-img');
      var emb = h('div', { class: 'fam-banner-emblem', html: _famEmblemSvg });
      var gl = h('span', { class: 'fam-banner-glyph', text: fam.glyph || '🦊' });
      box.appendChild(emb);
      box.appendChild(gl);
    }

    if (fam.img && validImgSrc(fam.img)) {
      box.classList.add('has-img');
      var im = h('img', { class: 'fam-banner-img', src: fam.img, alt: fam.name, loading: 'lazy' });
      im.addEventListener('error', mountFallback);
      box.appendChild(im);
      box.appendChild(h('div', { class: 'fam-banner-shade' }));
    } else {
      mountFallback();
    }
    return box;
  }

  /* ============================================================
     MODALI MASTER: CRUD FAMIGLIO & CRUD NODO ABILITÀ
     ============================================================ */
  function openFamiliarFormModal(existingFam, onSaved) {
    if (!isDmUser()) return;
    var isEdit = !!(existingFam && existingFam.id);
    var draft = {
      name: isEdit ? existingFam.name : '',
      creatureType: isEdit ? existingFam.creatureType : 'Spirito Piccolo (Yokai)',
      glyph: isEdit ? (existingFam.glyph || '🦊') : '🦊',
      accent: isEdit ? (existingFam.accent || '#D4AF37') : '#D4AF37',
      img: isEdit ? (existingFam.img || '') : '',
      stats: isEdit ? (existingFam.stats || '') : 'CA 13 · PF 8 (2d6+1) · Vel. 9 m',
      summary: isEdit ? (existingFam.summary || '') : ''
    };

    var bg = h('div', { class: 'fam-modal-backdrop' });
    bg.addEventListener('mousedown', function (e) { if (e.target === bg) bg.remove(); });
    var panel = h('div', { class: 'fam-modal-panel' });
    panel.appendChild(h('h3', { class: 'fam-modal-title', text: isEdit ? ('✎ Modifica ' + existingFam.name) : '+ Nuovo Famiglio' }));

    var nIn = h('input', { type: 'text', class: 'field', maxlength: '70', placeholder: 'Es. Ochimusha-kozo', value: draft.name });
    nIn.oninput = function () { draft.name = nIn.value; };
    panel.appendChild(h('div', { class: 'fam-f-row' }, [h('label', { class: 'field-label', text: 'Nome Famiglio' }), nIn]));

    var r1 = h('div', { class: 'fam-grid-3' });
    var typeIn = h('input', { type: 'text', class: 'field', placeholder: 'Es. Celestiale Minuscolo', value: draft.creatureType });
    typeIn.oninput = function () { draft.creatureType = typeIn.value; };

    var glyphIn = h('input', { type: 'text', class: 'field', maxlength: '4', value: draft.glyph, style: 'text-align:center;' });
    var colorIn = h('input', { type: 'color', value: draft.accent, style: 'width:100%;height:38px;border:1px solid var(--border-soft);border-radius:8px;background:var(--bg-base);cursor:pointer;padding:2px;' });
    r1.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Tipo Creatura & Taglia' }), typeIn]));
    r1.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Icona Fallback' }), glyphIn]));
    r1.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Colore Aura' }), colorIn]));
    panel.appendChild(r1);

    /* Image picker URL + upload locale canvas */
    var imgBox = h('div', { class: 'fam-img-picker' });
    var prevWrap = h('div', { class: 'fam-img-preview' });
    function paintPrev() {
      prevWrap.innerHTML = '';
      prevWrap.appendChild(buildFamiliarBanner({ name: draft.name || 'Anteprima', img: draft.img, glyph: draft.glyph, accent: draft.accent }, false));
    }
    glyphIn.oninput = function () { draft.glyph = glyphIn.value || '🦊'; paintPrev(); };
    colorIn.oninput = function () { draft.accent = colorIn.value; paintPrev(); };

    var urlIn = h('input', { type: 'text', class: 'field', placeholder: 'https://... URL immagine', value: /^https?:\/\//i.test(draft.img) ? draft.img : '' });
    var fileLbl = h('label', { class: 'btn-dark', style: 'padding:0.35rem 0.75rem;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:0.35rem;' }, [
      h('span', { text: '📁 Carica immagine locale' })
    ]);
    var fileIn = h('input', { type: 'file', accept: 'image/*', style: 'display:none;' });
    fileLbl.appendChild(fileIn);
    var clrBtn = h('button', { type: 'button', class: 'btn-dark', style: 'padding:0.35rem 0.7rem;font-size:12px;', text: '✕ Rimuovi' });
    var imgHint = h('div', { class: 'fam-mini-hint', text: 'URL https:// o upload compresso WebP/JPEG via canvas.' });

    urlIn.oninput = function () {
      var v = urlIn.value.trim();
      draft.img = (!v || validImgSrc(v)) ? v : '';
      paintPrev();
    };
    fileIn.onchange = function () {
      var f = fileIn.files && fileIn.files[0];
      if (!f) return;
      imgHint.textContent = 'Compressione immagine…';
      resizeFamiliarImage(f, function (dataUrl) {
        if (!dataUrl) { imgHint.textContent = 'Impossibile leggere il file.'; return; }
        draft.img = dataUrl;
        urlIn.value = '';
        imgHint.textContent = '✓ Immagine ottimizzata (' + Math.round(dataUrl.length / 1024) + ' KB).';
        paintPrev();
      });
    };
    clrBtn.onclick = function () { draft.img = ''; urlIn.value = ''; fileIn.value = ''; paintPrev(); };

    imgBox.appendChild(prevWrap);
    imgBox.appendChild(h('div', { style: 'display:flex;flex-direction:column;gap:0.45rem;flex:1;min-width:0;' }, [
      h('label', { class: 'field-label', style: 'margin:0;', text: 'Immagine Famiglio' }),
      urlIn,
      h('div', { style: 'display:flex;gap:0.45rem;flex-wrap:wrap;' }, [fileLbl, clrBtn]),
      imgHint
    ]));
    paintPrev();
    panel.appendChild(imgBox);

    var stIn = h('input', { type: 'text', class: 'field', placeholder: 'CA 14 · PF 9 (2d6+2) · Vel. 9 m, Volo 9 m', value: draft.stats });
    stIn.oninput = function () { draft.stats = stIn.value; };
    panel.appendChild(h('div', { class: 'fam-f-row' }, [h('label', { class: 'field-label', text: 'Statblock Base Sintetico' }), stIn]));

    var sumTa = h('textarea', { class: 'field', rows: '3', style: 'resize:vertical;', placeholder: 'Breve descrizione e ruolo tattico del famiglio…' });
    sumTa.value = draft.summary;
    sumTa.oninput = function () { draft.summary = sumTa.value; };
    panel.appendChild(h('div', { class: 'fam-f-row' }, [h('label', { class: 'field-label', text: 'Descrizione' }), sumTa]));

    var btns = h('div', { class: 'fam-modal-btns' });
    btns.appendChild(h('button', { type: 'button', class: 'btn-dark', text: 'Annulla', onclick: function () { bg.remove(); } }));
    btns.appendChild(h('button', {
      type: 'button',
      class: 'btn-gold',
      text: isEdit ? 'Salva Modifiche' : 'Crea Famiglio',
      onclick: function () {
        if (!draft.name.trim()) { toast('Inserisci il nome del famiglio.', 'err'); nIn.focus(); return; }
        var id = isEdit ? existingFam.id : ('fam_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6));
        var initialNodes = isEdit ? existingFam.nodes : [
          mkPresetNode('nd_root_' + Date.now(), 'Legame Spirituale I', 1, 'Passiva', '', 'Il famiglio ottiene +2 Dadi Vita e stabilisce la sintonia iniziale con il padrone.')
        ];
        var record = {
          id: id,
          name: draft.name.trim(),
          creatureType: draft.creatureType.trim() || 'Spirito / Famiglio',
          glyph: draft.glyph || '🦊',
          accent: draft.accent || '#D4AF37',
          img: draft.img || '',
          stats: draft.stats.trim(),
          summary: draft.summary.trim(),
          order: isEdit ? existingFam.order : (familiarsArray().length + 1),
          nodes: initialNodes
        };
        saveFamiliarRecord(record, function () {
          bg.remove();
          toast(isEdit ? 'Famiglio aggiornato.' : 'Nuovo famiglio creato!');
          if (onSaved) onSaved(record);
        });
      }
    }));
    panel.appendChild(btns);
    bg.appendChild(panel);
    document.body.appendChild(bg);
    setTimeout(function () { try { nIn.focus(); } catch (e) {} }, 20);
  }

  function openNodeFormModal(fam, existingNode, onSaved) {
    if (!isDmUser() || !fam) return;
    var isEdit = !!(existingNode && existingNode.id);
    var draft = {
      name: isEdit ? existingNode.name : '',
      tier: isEdit ? existingNode.tier : 3,
      actionType: isEdit ? existingNode.actionType : 'Passiva',
      prereqId: isEdit ? (existingNode.prereqId || '') : (fam.nodes[0] ? fam.nodes[0].id : ''),
      desc: isEdit ? existingNode.desc : '',
      warlockRule: isEdit ? existingNode.warlockRule : 'choice_lv3',
      otherPgRule: isEdit ? existingNode.otherPgRule : 'pg_lv15'
    };

    var bg = h('div', { class: 'fam-modal-backdrop' });
    bg.addEventListener('mousedown', function (e) { if (e.target === bg) bg.remove(); });
    var panel = h('div', { class: 'fam-modal-panel' });
    panel.appendChild(h('h3', { class: 'fam-modal-title', text: isEdit ? ('✎ Modifica Abilità: ' + existingNode.name) : ('+ Nuova Abilità per ' + fam.name) }));

    var nIn = h('input', { type: 'text', class: 'field', maxlength: '60', placeholder: 'Es. Slancio Linguale', value: draft.name });
    nIn.oninput = function () { draft.name = nIn.value; };
    panel.appendChild(h('div', { class: 'fam-f-row' }, [h('label', { class: 'field-label', text: 'Nome Abilità (mostrato sul nodo)' }), nIn]));

    var r1 = h('div', { class: 'fam-grid-3' });
    var tierSel = h('select', { class: 'field' });
    TIER_LEVELS.forEach(function (lv) {
      var op = h('option', { value: String(lv), text: 'Lv ' + lv });
      if (draft.tier === lv) op.selected = true;
      tierSel.appendChild(op);
    });

    var actSel = h('select', { class: 'field' });
    ACTION_TYPES.forEach(function (at) {
      var op = h('option', { value: at, text: at });
      if (draft.actionType === at) op.selected = true;
      actSel.appendChild(op);
    });

    var preSel = h('select', { class: 'field' });
    function populatePrereqOptions() {
      preSel.innerHTML = '';
      preSel.appendChild(h('option', { value: '', text: '— Nessun prerequisito —' }));
      (fam.nodes || []).forEach(function (nd) {
        if (isEdit && nd.id === existingNode.id) return;
        if (nd.tier <= draft.tier) {
          var op = h('option', { value: nd.id, text: '[Lv ' + nd.tier + '] ' + nd.name });
          if (draft.prereqId === nd.id) op.selected = true;
          preSel.appendChild(op);
        }
      });
    }
    populatePrereqOptions();
    preSel.onchange = function () { draft.prereqId = preSel.value; };

    var warSel = h('select', { class: 'field' });
    WARLOCK_RULE_OPTS.forEach(function (wo) {
      var op = h('option', { value: wo.key, text: wo.label });
      if (draft.warlockRule === wo.key) op.selected = true;
      warSel.appendChild(op);
    });
    warSel.onchange = function () { draft.warlockRule = warSel.value; };

    var othSel = h('select', { class: 'field' });
    OTHER_PG_RULE_OPTS.forEach(function (oo) {
      var op = h('option', { value: oo.key, text: oo.label });
      if (draft.otherPgRule === oo.key) op.selected = true;
      othSel.appendChild(op);
    });
    othSel.onchange = function () { draft.otherPgRule = othSel.value; };

    tierSel.onchange = function () {
      draft.tier = Number(tierSel.value) || 1;
      if (!isEdit) {
        draft.warlockRule = draft.tier === 1 ? 'auto_lv1' : (draft.tier === 3 ? 'choice_lv3' : 'none');
        draft.otherPgRule = draft.tier === 3 ? 'pg_lv15' : (draft.tier === 5 ? 'pg_lv20' : 'none');
        warSel.value = draft.warlockRule;
        othSel.value = draft.otherPgRule;
      }
      populatePrereqOptions();
      draft.prereqId = preSel.value;
    };
    actSel.onchange = function () { draft.actionType = actSel.value; };

    r1.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Fascia Livello Tamer' }), tierSel]));
    r1.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Tipo Azione' }), actSel]));
    r1.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Nodo Prerequisito' }), preSel]));
    panel.appendChild(r1);

    var r2 = h('div', { class: 'fam-grid-2', style: 'margin-top:0.65rem;' });
    r2.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Sblocco Warlock (Patto della Catena)' }), warSel]));
    r2.appendChild(h('div', null, [h('label', { class: 'field-label', text: 'Sblocco Altri PG' }), othSel]));
    panel.appendChild(r2);

    var descTa = h('textarea', { class: 'field', rows: '4', style: 'resize:vertical;', placeholder: 'Descrivi l\'effetto meccanico dell\'abilità…' });
    descTa.value = draft.desc;
    descTa.oninput = function () { draft.desc = descTa.value; };
    panel.appendChild(h('div', { class: 'fam-f-row', style: 'margin-top:0.65rem;' }, [
      h('label', { class: 'field-label', text: 'Descrizione Effetto' }),
      descTa
    ]));

    var btns = h('div', { class: 'fam-modal-btns' });
    if (isEdit) {
      var delB = h('button', {
        type: 'button',
        class: 'btn-blood',
        style: 'margin-right:auto;',
        text: '🗑 Elimina Nodo',
        onclick: function () {
          if (!confirm('Eliminare l\'abilità "' + existingNode.name + '" dall\'albero?')) return;
          var nextNodes = (fam.nodes || []).filter(function (x) { return x.id !== existingNode.id; }).map(function (x) {
            if (x.prereqId === existingNode.id) return Object.assign({}, x, { prereqId: '' });
            return x;
          });
          var updatedFam = Object.assign({}, fam, { nodes: nextNodes });
          saveFamiliarRecord(updatedFam, function () {
            if (_fam.pinnedNodeId === existingNode.id) _fam.pinnedNodeId = '';
            bg.remove();
            toast('Abilità rimossa dall\'albero.');
            if (onSaved) onSaved(updatedFam);
          });
        }
      });
      btns.appendChild(delB);
    }
    btns.appendChild(h('button', { type: 'button', class: 'btn-dark', text: 'Annulla', onclick: function () { bg.remove(); } }));
    btns.appendChild(h('button', {
      type: 'button',
      class: 'btn-gold',
      text: isEdit ? 'Salva Nodo' : '+ Aggiungi all\'Albero',
      onclick: function () {
        if (!draft.name.trim()) { toast('Inserisci il nome dell\'abilità.', 'err'); nIn.focus(); return; }
        var nodeObj = {
          id: isEdit ? existingNode.id : ('nd_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5)),
          name: draft.name.trim(),
          tier: draft.tier,
          actionType: draft.actionType,
          prereqId: draft.prereqId || '',
          desc: draft.desc.trim(),
          warlockRule: draft.warlockRule,
          otherPgRule: draft.otherPgRule
        };
        var nextNodes = (fam.nodes || []).slice();
        if (isEdit) {
          nextNodes = nextNodes.map(function (x) { return x.id === existingNode.id ? nodeObj : x; });
        } else {
          nextNodes.push(nodeObj);
        }
        var updatedFam = Object.assign({}, fam, { nodes: nextNodes });
        saveFamiliarRecord(updatedFam, function () {
          bg.remove();
          toast(isEdit ? 'Abilità aggiornata.' : 'Abilità aggiunta all\'albero!');
          if (onSaved) onSaved(updatedFam);
        });
      }
    }));
    panel.appendChild(btns);
    bg.appendChild(panel);
    document.body.appendChild(bg);
    setTimeout(function () { try { nIn.focus(); } catch (e) {} }, 20);
  }

  /* ============================================================
     SCHERMATA SKILL TREE INTERATTIVO (Linee SVG + Filtri + Tooltip)
     ============================================================ */
  var FILTER_MODES = [
    { key: 'all', label: '✦ Tutti', ruleDesc: 'Visualizzazione completa dell\'Albero delle Abilità: passa il cursore o clicca su un nodo per leggere descrizione, prerequisiti e regole di sblocco.' },
    { key: 'tamer', label: '🦊 Tamer', ruleDesc: 'Tamer: accede all\'intero Albero delle Abilità sbloccando progressivamente i nodi alle soglie Lv 1, Lv 3, Lv 5, Lv 9, Lv 13 e Lv 17.' },
    { key: 'warlock', label: '⛓ Warlock Catena', ruleDesc: 'Warlock — Patto della Catena: il famiglio ottiene +3 Dadi Vita (DV), sblocca il nodo di Lv 1 e può scegliere 1 nodo di Lv 3 (evidenziati in oro).' },
    { key: 'other', label: '🛡 Altri PG', ruleDesc: 'Altri PG (legame spirituale): sbloccano 1 nodo di Lv 3 al 15° livello del personaggio e 1 nodo di Lv 5 al 20° livello (evidenziati in oro).' }
  ];

  function cleanupTreeListeners() {
    if (_fam.resizeCleanup) {
      try { _fam.resizeCleanup(); } catch (e) {}
      _fam.resizeCleanup = null;
    }
  }

  function buildSkillTreeView(fam, repaintRoot) {
    cleanupTreeListeners();
    var D = isDmUser();
    var wrap = h('div', {
      class: 'fam-tree-view',
      style: '--fam-accent:' + (fam.accent || '#D4AF37') + ';'
    });

    /* Top bar: Ritorno + Hero Famiglio + Azioni Master */
    var topNav = h('div', { class: 'fam-tree-topnav' });
    topNav.appendChild(h('button', {
      type: 'button',
      class: 'btn-dark',
      text: '← Tutti i Famigli',
      onclick: function () {
        cleanupTreeListeners();
        _fam.selectedId = '';
        _fam.pinnedNodeId = '';
        _fam.hoveredNodeId = '';
        repaintRoot();
      }
    }));

    if (D) {
      var dmActs = h('div', { style: 'display:flex;gap:0.5rem;flex-wrap:wrap;' });
      dmActs.appendChild(h('button', {
        type: 'button',
        class: 'btn-dark',
        text: '✎ Modifica Famiglio',
        onclick: function () { openFamiliarFormModal(fam, function () { repaintRoot(); }); }
      }));
      dmActs.appendChild(h('button', {
        type: 'button',
        class: 'btn-gold',
        text: '+ Aggiungi Abilità',
        onclick: function () { openNodeFormModal(fam, null, function () { repaintRoot(); }); }
      }));
      topNav.appendChild(dmActs);
    }
    wrap.appendChild(topNav);

    /* Intestazione Famiglio */
    var hero = h('div', { class: 'panel-glass fam-tree-hero' });
    var heroThumb = h('div', { class: 'fam-tree-hero-thumb' }, [buildFamiliarBanner(fam, true)]);
    var heroInfo = h('div', { class: 'fam-tree-hero-info' }, [
      h('div', { class: 'fam-eyebrow', text: fam.creatureType }),
      h('h2', { class: 'fam-tree-title', text: fam.name }),
      fam.stats ? h('div', { class: 'fam-stat-strip', text: fam.stats }) : null,
      fam.summary ? h('p', { class: 'fam-tree-desc', text: fam.summary }) : null
    ]);
    hero.appendChild(heroThumb);
    hero.appendChild(heroInfo);
    wrap.appendChild(hero);

    /* Selettore filtro classe (Tutti / Tamer / Warlock Catena / Altri PG) */
    var filterWrap = h('div', { class: 'panel-glass fam-filter-bar' });
    var segRow = h('div', { class: 'fam-seg-row' });
    var ruleBanner = h('div', { class: 'fam-rule-banner' });
    var modeBtns = [];
    var nodeElsById = {};
    var nodeMap = {};
    (fam.nodes || []).forEach(function (nd) { nodeMap[nd.id] = nd; });

    /* SVG connector layer (creato solo quando un famiglio è aperto, pointer-events: none) */
    var stage = h('div', { class: 'fam-tree-stage' });
    var svgNS = 'http://www.w3.org/2000/svg';
    var svgEl = document.createElementNS(svgNS, 'svg');
    svgEl.setAttribute('class', 'fam-tree-svg');
    svgEl.setAttribute('aria-hidden', 'true');
    stage.appendChild(svgEl);

    /* Tooltip / Scheda dettaglio flottante */
    var tooltipHost = h('div', { class: 'fam-tooltip-card', style: 'display:none;' });
    stage.appendChild(tooltipHost);

    function applyFilterHighlight() {
      var curModeObj = FILTER_MODES[0];
      for (var i = 0; i < FILTER_MODES.length; i++) {
        if (FILTER_MODES[i].key === _fam.classFilter) curModeObj = FILTER_MODES[i];
      }
      ruleBanner.textContent = curModeObj.ruleDesc;
      modeBtns.forEach(function (mb) { mb.el.classList.toggle('is-active', mb.key === _fam.classFilter); });

      var filterActive = _fam.classFilter !== 'all';
      Object.keys(nodeElsById).forEach(function (nid) {
        var el = nodeElsById[nid];
        var nd = nodeMap[nid];
        var ok = isNodeAccessibleForMode(nd, _fam.classFilter);
        el.classList.toggle('is-gold-highlight', filterActive && ok);
        el.classList.toggle('is-gold-tamer', _fam.classFilter === 'tamer' && ok);
        el.classList.toggle('is-dimmed', filterActive && !ok);
      });
      drawSvgConnectors();
    }

    FILTER_MODES.forEach(function (fm) {
      var b = h('button', {
        type: 'button',
        class: 'fam-seg-btn' + (_fam.classFilter === fm.key ? ' is-active' : ''),
        text: fm.label,
        onclick: function () {
          _fam.classFilter = fm.key;
          applyFilterHighlight();
        }
      });
      modeBtns.push({ key: fm.key, el: b });
      segRow.appendChild(b);
    });
    filterWrap.appendChild(segRow);
    filterWrap.appendChild(ruleBanner);
    wrap.appendChild(filterWrap);

    /* Costruzione fasce di livello Lv 1, 3, 5, 9, 13, 17 */
    var bandsWrap = h('div', { class: 'fam-tree-bands' });

    function actionBadgeClass(act) {
      var low = String(act || '').toLowerCase();
      if (low.indexOf('bonus') !== -1) return 'act-bonus';
      if (low.indexOf('reazione') !== -1) return 'act-reaction';
      if (low.indexOf('azione') !== -1) return 'act-action';
      return 'act-passive';
    }

    function hideTooltipIfUnpinned() {
      if (_fam.pinnedNodeId) return;
      _fam.hoveredNodeId = '';
      tooltipHost.style.display = 'none';
      tooltipHost.classList.remove('is-pinned');
      drawSvgConnectors();
    }

    function showNodeTooltip(nd, anchorEl, pinned) {
      if (!nd || !anchorEl) return;
      tooltipHost.innerHTML = '';
      tooltipHost.classList.toggle('is-pinned', !!pinned);

      var head = h('div', { class: 'fam-tt-head' });
      var titleCol = h('div', { style: 'min-width:0;flex:1;' }, [
        h('div', { class: 'fam-tt-badges' }, [
          h('span', { class: 'fam-tt-tier', text: 'Lv ' + nd.tier }),
          h('span', { class: 'fam-tt-act ' + actionBadgeClass(nd.actionType), text: nd.actionType })
        ]),
        h('div', { class: 'fam-tt-name', text: nd.name })
      ]);
      head.appendChild(titleCol);
      if (pinned) {
        head.appendChild(h('button', {
          type: 'button',
          class: 'fam-tt-close',
          text: '✕',
          title: 'Chiudi scheda',
          onclick: function (e) {
            e.stopPropagation();
            _fam.pinnedNodeId = '';
            _fam.hoveredNodeId = '';
            Object.keys(nodeElsById).forEach(function (k) { nodeElsById[k].classList.remove('is-selected'); });
            tooltipHost.style.display = 'none';
            tooltipHost.classList.remove('is-pinned');
            drawSvgConnectors();
          }
        }));
      }
      tooltipHost.appendChild(head);

      var prereqNode = nd.prereqId ? nodeMap[nd.prereqId] : null;
      tooltipHost.appendChild(h('div', { class: 'fam-tt-prereq' }, [
        h('span', { class: 'fam-tt-k', text: 'Prerequisito: ' }),
        h('b', { text: prereqNode ? (prereqNode.name + ' (Lv ' + prereqNode.tier + ')') : 'Nessuno (nodo base)' })
      ]));

      if (nd.desc) {
        tooltipHost.appendChild(h('div', { class: 'fam-tt-desc', text: nd.desc }));
      }

      /* Riquadro livelli di sblocco per Tamer, Warlock Catena e Altri PG */
      var unlocks = h('div', { class: 'fam-tt-unlocks' });
      unlocks.appendChild(h('div', { class: 'fam-tt-unlock-title', text: 'Regole & Livelli di Sblocco' }));
      unlocks.appendChild(h('div', { class: 'fam-tt-unlock-row is-ok' }, [
        h('span', { class: 'fam-tt-role', text: '🦊 Tamer' }),
        h('span', { text: '✓ Sbloccabile dal Lv ' + nd.tier + ' Tamer (albero completo)' })
      ]));
      var wOk = isNodeAccessibleForMode(nd, 'warlock');
      unlocks.appendChild(h('div', { class: 'fam-tt-unlock-row ' + (wOk ? 'is-ok' : 'is-no') }, [
        h('span', { class: 'fam-tt-role', text: '⛓ Warlock Catena' }),
        h('span', { text: formatWarlockUnlockText(nd) })
      ]));
      var oOk = isNodeAccessibleForMode(nd, 'other');
      unlocks.appendChild(h('div', { class: 'fam-tt-unlock-row ' + (oOk ? 'is-ok' : 'is-no') }, [
        h('span', { class: 'fam-tt-role', text: '🛡 Altri PG' }),
        h('span', { text: formatOtherPgUnlockText(nd) })
      ]));
      tooltipHost.appendChild(unlocks);

      if (D && pinned) {
        var dmFoot = h('div', { class: 'fam-tt-dm-foot' });
        dmFoot.appendChild(h('button', {
          type: 'button',
          class: 'btn-dark',
          style: 'font-size:11.5px;padding:0.28rem 0.65rem;',
          text: '✎ Modifica Abilità',
          onclick: function (e) {
            e.stopPropagation();
            openNodeFormModal(fam, nd, function () { repaintRoot(); });
          }
        }));
        dmFoot.appendChild(h('button', {
          type: 'button',
          class: 'btn-blood',
          style: 'font-size:11.5px;padding:0.28rem 0.65rem;',
          text: '🗑 Elimina',
          onclick: function (e) {
            e.stopPropagation();
            if (!confirm('Eliminare l\'abilità "' + nd.name + '"?')) return;
            var nextNodes = (fam.nodes || []).filter(function (x) { return x.id !== nd.id; }).map(function (x) {
              return x.prereqId === nd.id ? Object.assign({}, x, { prereqId: '' }) : x;
            });
            saveFamiliarRecord(Object.assign({}, fam, { nodes: nextNodes }), function () {
              _fam.pinnedNodeId = '';
              toast('Abilità eliminata.');
              repaintRoot();
            });
          }
        }));
        tooltipHost.appendChild(dmFoot);
      } else if (!pinned) {
        tooltipHost.appendChild(h('div', { class: 'fam-tt-hint', text: D ? 'Clicca sul nodo per fissare la scheda o modificare' : 'Clicca/tocca il nodo per fissare la scheda' }));
      }

      tooltipHost.style.display = 'block';

      /* Posizionamento intelligente dentro lo stage */
      var stageRect = stage.getBoundingClientRect();
      var nodeRect = anchorEl.getBoundingClientRect();
      var ttW = tooltipHost.offsetWidth || 340;
      var ttH = tooltipHost.offsetHeight || 240;

      var centerX = (nodeRect.left - stageRect.left) + (nodeRect.width / 2);
      var leftPx = Math.max(10, Math.min(stageRect.width - ttW - 10, centerX - (ttW / 2)));
      var belowTop = (nodeRect.bottom - stageRect.top) + 12;
      var aboveTop = (nodeRect.top - stageRect.top) - ttH - 12;
      var topPx = (belowTop + ttH <= stageRect.height || aboveTop < 8) ? belowTop : aboveTop;

      tooltipHost.style.left = Math.round(leftPx) + 'px';
      tooltipHost.style.top = Math.max(8, Math.round(topPx)) + 'px';
    }

    TIER_LEVELS.forEach(function (lv) {
      var tierNodes = (fam.nodes || []).filter(function (nd) { return nd.tier === lv; });
      var band = h('div', { class: 'fam-tier-band', 'data-tier': String(lv) });
      band.appendChild(h('div', { class: 'fam-tier-badge' }, [
        h('span', { class: 'fam-tier-lv', text: 'Lv ' + lv })
      ]));

      var nodesRow = h('div', { class: 'fam-tier-nodes' });
      if (!tierNodes.length) {
        nodesRow.appendChild(h('span', { class: 'fam-tier-empty', text: 'Nessun nodo in questa fascia' }));
      } else {
        tierNodes.forEach(function (nd) {
          /* Ogni nodo mostra SOLO il nome dell'abilità (stile pulito ed elegante) */
          var nodeBtn = h('button', {
            type: 'button',
            class: 'fam-node' + (_fam.pinnedNodeId === nd.id ? ' is-selected' : ''),
            'data-node-id': nd.id,
            text: nd.name
          });

          nodeBtn.addEventListener('mouseenter', function () {
            if (_fam.pinnedNodeId) return;
            _fam.hoveredNodeId = nd.id;
            showNodeTooltip(nd, nodeBtn, false);
            drawSvgConnectors();
          });
          nodeBtn.addEventListener('mouseleave', function () {
            hideTooltipIfUnpinned();
          });
          nodeBtn.addEventListener('focus', function () {
            if (_fam.pinnedNodeId) return;
            _fam.hoveredNodeId = nd.id;
            showNodeTooltip(nd, nodeBtn, false);
            drawSvgConnectors();
          });
          nodeBtn.addEventListener('blur', function () {
            hideTooltipIfUnpinned();
          });
          nodeBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            if (_fam.pinnedNodeId === nd.id) {
              _fam.pinnedNodeId = '';
              nodeBtn.classList.remove('is-selected');
              tooltipHost.style.display = 'none';
              tooltipHost.classList.remove('is-pinned');
            } else {
              _fam.pinnedNodeId = nd.id;
              Object.keys(nodeElsById).forEach(function (k) {
                nodeElsById[k].classList.toggle('is-selected', k === nd.id);
              });
              showNodeTooltip(nd, nodeBtn, true);
            }
            drawSvgConnectors();
          });

          nodeElsById[nd.id] = nodeBtn;
          nodesRow.appendChild(nodeBtn);
        });
      }
      band.appendChild(nodesRow);
      bandsWrap.appendChild(band);
    });

    stage.appendChild(bandsWrap);
    stage.addEventListener('click', function (e) {
      if (_fam.pinnedNodeId && !tooltipHost.contains(e.target)) {
        _fam.pinnedNodeId = '';
        Object.keys(nodeElsById).forEach(function (k) { nodeElsById[k].classList.remove('is-selected'); });
        tooltipHost.style.display = 'none';
        tooltipHost.classList.remove('is-pinned');
        drawSvgConnectors();
      }
    });
    wrap.appendChild(stage);

    /* Disegno linee SVG curva Bézier tra prerequisito e nodo figlio */
    function drawSvgConnectors() {
      if (!stage.isConnected) return;
      while (svgEl.firstChild) svgEl.removeChild(svgEl.firstChild);
      var stRect = stage.getBoundingClientRect();
      if (!stRect.width || !stRect.height) return;
      svgEl.setAttribute('viewBox', '0 0 ' + Math.round(stRect.width) + ' ' + Math.round(stRect.height));

      var activeFocusId = _fam.pinnedNodeId || _fam.hoveredNodeId;
      var filterActive = _fam.classFilter !== 'all';

      (fam.nodes || []).forEach(function (nd) {
        if (!nd.prereqId || !nodeElsById[nd.prereqId] || !nodeElsById[nd.id]) return;
        var fromEl = nodeElsById[nd.prereqId];
        var toEl = nodeElsById[nd.id];
        var r1 = fromEl.getBoundingClientRect();
        var r2 = toEl.getBoundingClientRect();

        var x1 = (r1.left - stRect.left) + (r1.width / 2);
        var y1 = (r1.bottom - stRect.top);
        var x2 = (r2.left - stRect.left) + (r2.width / 2);
        var y2 = (r2.top - stRect.top);
        if (y2 < y1) {
          y1 = (r1.top - stRect.top) + (r1.height / 2);
          y2 = (r2.top - stRect.top) + (r2.height / 2);
        }
        var midY = y1 + (y2 - y1) * 0.5;
        var d = 'M ' + x1.toFixed(1) + ' ' + y1.toFixed(1) +
                ' C ' + x1.toFixed(1) + ' ' + midY.toFixed(1) + ', ' +
                        x2.toFixed(1) + ' ' + midY.toFixed(1) + ', ' +
                        x2.toFixed(1) + ' ' + y2.toFixed(1);

        var parentOk = isNodeAccessibleForMode(nodeMap[nd.prereqId], _fam.classFilter);
        var childOk = isNodeAccessibleForMode(nd, _fam.classFilter);
        var bothOk = parentOk && childOk;
        var isConnectedToFocus = activeFocusId && (nd.id === activeFocusId || nd.prereqId === activeFocusId);

        var path = document.createElementNS(svgNS, 'path');
        path.setAttribute('d', d);
        var cls = 'fam-svg-link';
        if (isConnectedToFocus) cls += ' is-focus';
        else if (filterActive && bothOk) cls += ' is-gold';
        else if (filterActive && !bothOk) cls += ' is-dim';
        path.setAttribute('class', cls);
        svgEl.appendChild(path);

        var dot = document.createElementNS(svgNS, 'circle');
        dot.setAttribute('cx', x2.toFixed(1));
        dot.setAttribute('cy', y2.toFixed(1));
        dot.setAttribute('r', isConnectedToFocus ? '4' : '3');
        dot.setAttribute('class', 'fam-svg-dot' + (isConnectedToFocus ? ' is-focus' : (filterActive && bothOk ? ' is-gold' : (filterActive && !bothOk ? ' is-dim' : ''))));
        svgEl.appendChild(dot);
      });
    }

    var resizeTimer = null;
    function onWinResize() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        if (!stage.isConnected) { cleanupTreeListeners(); return; }
        drawSvgConnectors();
      }, 80);
    }
    window.addEventListener('resize', onWinResize);
    var ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      try {
        ro = new ResizeObserver(onWinResize);
        ro.observe(bandsWrap);
      } catch (e) { ro = null; }
    }
    _fam.resizeCleanup = function () {
      window.removeEventListener('resize', onWinResize);
      if (ro) { try { ro.disconnect(); } catch (e) {} }
    };

    requestAnimationFrame(function () {
      applyFilterHighlight();
      if (_fam.pinnedNodeId && nodeMap[_fam.pinnedNodeId] && nodeElsById[_fam.pinnedNodeId]) {
        showNodeTooltip(nodeMap[_fam.pinnedNodeId], nodeElsById[_fam.pinnedNodeId], true);
      }
    });

    return wrap;
  }

  /* ============================================================
     GRIGLIA FAMIGLI + RENDER TAB NEL BESTIARIO
     ============================================================ */
  function buildFamiliarsGridView(repaintRoot) {
    cleanupTreeListeners();
    var D = isDmUser();
    var frag = h('div');

    /* Barra ricerca + azioni Master */
    var filterCard = h('div', { class: 'panel-glass', style: 'margin-bottom:1.1rem;' });
    var row = h('div', { class: 'flex flex-wrap items-end gap-4' });

    var sw = h('div', { style: 'flex:1 1 220px;min-width:180px;' });
    sw.appendChild(h('label', { class: 'field-label', text: 'Cerca famiglio' }));
    var searchIn = h('input', {
      type: 'text',
      class: 'field',
      placeholder: 'Cerca per nome, tipo creatura o tratto…',
      value: _fam.search
    });
    sw.appendChild(searchIn);
    row.appendChild(sw);

    if (D) {
      var dmBtns = h('div', { style: 'display:flex;gap:0.5rem;flex-wrap:wrap;' });
      if (Object.keys(_fam.items || {}).length === 0) {
        dmBtns.appendChild(h('button', {
          type: 'button',
          class: 'btn-dark',
          text: '📜 Salva i 5 Famigli del Manuale su Firebase',
          onclick: function () {
            seedPresetFamiliarsToFirebase(true, function () {
              toast('✓ I 5 famigli del manuale sono stati salvati su Firebase.');
              repaintRoot();
            });
          }
        }));
      }
      dmBtns.appendChild(h('button', {
        type: 'button',
        class: 'btn-gold',
        text: '+ Nuovo Famiglio',
        onclick: function () {
          openFamiliarFormModal(null, function (created) {
            _fam.selectedId = created.id;
            repaintRoot();
          });
        }
      }));
      row.appendChild(dmBtns);
    }
    filterCard.appendChild(row);
    frag.appendChild(filterCard);

    var counterEl = h('div', {
      style: 'padding-bottom:0.65rem;font-size:11px;color:var(--text-faint);letter-spacing:0.1em;text-transform:uppercase;'
    });
    var gridHost = h('div');
    frag.appendChild(counterEl);
    frag.appendChild(gridHost);

    function paintCards() {
      gridHost.innerHTML = '';
      var q = (_fam.search || '').trim().toLowerCase();
      var list = familiarsArray().filter(function (f) {
        if (!q) return true;
        var hay = (f.name + ' ' + f.creatureType + ' ' + f.summary + ' ' + f.stats).toLowerCase();
        return hay.indexOf(q) !== -1;
      });
      counterEl.textContent = list.length + (list.length === 1 ? ' famiglio disponibile' : ' famigli disponibili');

      if (!list.length) {
        var emp = h('div', { class: 'empty-state panel-glass' }, [
          h('div', { class: 'rune', text: '🦊' }),
          h('h2', { text: 'Nessun famiglio trovato' }),
          h('p', { text: q ? 'Nessun famiglio corrisponde alla ricerca.' : 'Aggiungi un famiglio o carica i 5 esempi del manuale.' })
        ]);
        if (D && !q) {
          emp.appendChild(h('button', {
            type: 'button',
            class: 'btn-gold',
            style: 'margin-top:0.75rem;',
            text: '📜 Precarica i 5 Famigli del Manuale',
            onclick: function () {
              seedPresetFamiliarsToFirebase(false, function () {
                toast('✓ Famigli del manuale caricati!');
                repaintRoot();
              });
            }
          }));
        }
        gridHost.appendChild(emp);
        return;
      }

      var grid = h('div', { class: 'fam-cards-grid' });
      var df = document.createDocumentFragment();

      list.forEach(function (fam) {
        var card = h('div', {
          class: 'panel-glass fam-card',
          style: '--fam-accent:' + (fam.accent || '#D4AF37') + ';'
        });

        var banner = buildFamiliarBanner(fam, false);
        banner.addEventListener('click', function () {
          _fam.selectedId = fam.id;
          _fam.pinnedNodeId = '';
          repaintRoot();
        });
        card.appendChild(banner);

        var body = h('div', { class: 'fam-card-body' });
        body.addEventListener('click', function () {
          _fam.selectedId = fam.id;
          _fam.pinnedNodeId = '';
          repaintRoot();
        });

        body.appendChild(h('div', { class: 'fam-card-type', text: fam.creatureType }));
        body.appendChild(h('div', { class: 'fam-card-name', text: fam.name }));
        if (fam.stats) body.appendChild(h('div', { class: 'fam-card-stats', text: fam.stats }));
        if (fam.summary) body.appendChild(h('p', { class: 'fam-card-summary', text: fam.summary }));
        body.appendChild(h('div', { class: 'fam-card-tree-cta' }, [
          h('span', { text: '🌿 Albero delle Abilità (' + (fam.nodes ? fam.nodes.length : 0) + ' nodi) →' })
        ]));
        card.appendChild(body);

        if (D) {
          var foot = h('div', { class: 'fam-card-foot' });
          foot.appendChild(h('button', {
            type: 'button',
            class: 'btn-dark',
            style: 'padding:0.28rem 0.68rem;font-size:12px;',
            text: '✎ Modifica',
            onclick: function (e) {
              e.stopPropagation();
              openFamiliarFormModal(fam, function () { repaintRoot(); });
            }
          }));
          foot.appendChild(h('button', {
            type: 'button',
            class: 'btn-blood',
            style: 'padding:0.28rem 0.62rem;font-size:12px;',
            text: '✕',
            title: 'Elimina famiglio',
            onclick: function (e) {
              e.stopPropagation();
              if (!confirm('Eliminare il famiglio "' + fam.name + '" e il suo albero abilità?')) return;
              deleteFamiliarRecord(fam.id, function () {
                toast('Famiglio eliminato.');
                repaintRoot();
              });
            }
          }));
          card.appendChild(foot);
        }

        df.appendChild(card);
      });

      grid.appendChild(df);
      gridHost.appendChild(grid);
    }

    var searchTimer = null;
    searchIn.addEventListener('input', function () {
      _fam.search = searchIn.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(paintCards, 100);
    });

    paintCards();
    return frag;
  }

  function famRenderTab() {
    famEnsureListeners();
    var root = h('section', { id: 'fam-tab-root', class: 'container-main pb-20', style: 'padding-top:1.75rem;' });

    function repaint() {
      root.innerHTML = '';
      if (_fam.selectedId) {
        var map = effectiveFamiliarsMap();
        var raw = map[_fam.selectedId];
        if (raw) {
          root.appendChild(buildSkillTreeView(normalizeFamiliar(_fam.selectedId, raw), repaint));
          return;
        }
        _fam.selectedId = '';
      }
      root.appendChild(buildFamiliarsGridView(repaint));
    }

    root._famRepaint = repaint;
    repaint();
    return root;
  }

  /* ---------- Export Globali ---------- */
  window.famEnsureListeners = famEnsureListeners;
  window.famGetCount = famGetCount;
  window.famRenderTab = famRenderTab;
})();
