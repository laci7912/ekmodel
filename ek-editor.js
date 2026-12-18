/* EK-modell szerkesztő – önálló modul.
 *
 * Beágyazás:
 *   <link rel="stylesheet" href="ek-editor.css">
 *   <div data-ek-editor style="height:100vh"></div>
 *   <script src="ek-editor.js" defer></script>
 *
 * Nem kell build, nem kell csomagkezelő, file:// alól is fut.
 * A komponens a saját felületét maga építi fel a data-ek-editor elem alá.
 */
(function () {
  "use strict";

  var NS = "http://www.w3.org/2000/svg";
  var CARDS = ["1", "N", "M"];
  var RCARDS = ["1", "\u221e"];        // relációs számosság: 1 : ∞ (egy a többhöz)
  var RTYPES = ["INT", "BIGINT", "SMALLINT", "VARCHAR(50)", "VARCHAR(100)",
    "VARCHAR(255)", "CHAR(1)", "TEXT", "DATE", "DATETIME", "TIME",
    "DECIMAL(10,2)", "FLOAT", "DOUBLE", "BOOLEAN"];
  var ATTR_KINDS = ["simple", "multi", "derived", "composite"];
  var ATTR_LABELS = { simple: "Egyszerű", multi: "Többértékű", derived: "Származtatott",
                      composite: "Összetett" };
  var MIN_ZOOM = 0.25, MAX_ZOOM = 3;
  var BASE_W = 132, BASE_H = 56, ATTR_H = 15;
  var R_HEAD = 32, R_ROW = 24, R_PAD = 6;   // R-vászon: tábla fejléc, sor, alsó margó
  var R_CLR = 14, R_STUB = 20;              // vonalvezetés: tábla körüli sáv, kifutó szakasz
  var R_BEND = 38;                          // kanyar költsége
  var R_CROSS = 26000;                      // keresztezés költsége (inkább kerüljön)
  var R_OVERLAP = 60000;                    // közös vonalra futás költsége hosszonként
  var R_NEAR = 45;                          // túl közeli párhuzamos futás költsége hosszonként
  var STORE_KEY = "ek-editor-v2";
  var STORE_R_KEY = "ek-editor-r-v1";
  var STORE_THEME_KEY = "ek-editor-theme";
  var STORE_SIDE_KEY = "ek-editor-side-scale";
  var STORE_SEC_KEY = "ek-editor-side-sec";
  var STORE_SIDE_W_KEY = "ek-editor-side-w";
  var SIDE_MIN = 0.6, SIDE_MAX = 1.6;
  var SIDE_W_DEFAULT = 300, SIDE_W_MIN = 170, SIDE_W_MAX = 640;
  var SIDE_CANVAS_MIN = 200;
  var instance = 0;

  // magyarázatok – ezek jelennek meg az elem fölé vive az egeret
  var LEGEND = [
    { key: "entity", label: "Egyed", icon: '<rect x="3" y="5" width="16" height="11" rx="1"/>' },
    { key: "weak", label: "Gyenge egyed",
      icon: '<rect x="2.5" y="4.5" width="17" height="12" rx="1"/>' +
            '<rect x="6" y="7.5" width="10" height="6" rx="0.5"/>' },
    { key: "attr", label: "Egyszerű attribútum", icon: '<ellipse cx="11" cy="10.5" rx="8" ry="5"/>' },
    { key: "multi", label: "Többértékű attribútum",
      icon: '<ellipse cx="11" cy="10.5" rx="8" ry="5"/><ellipse cx="11" cy="10.5" rx="5.5" ry="3"/>' },
    { key: "derived", label: "Származtatott attribútum",
      icon: '<ellipse cx="11" cy="10.5" rx="8" ry="5" stroke-dasharray="3 2.5"/>' },
    { key: "composite", label: "Összetett attribútum",
      icon: '<ellipse cx="11" cy="5.2" rx="5.4" ry="2.6"/>' +
            '<path d="M8.7 7.9L4.6 13.6M11 8.1v5.7M13.3 7.9l4.1 5.7"/>' +
            '<ellipse cx="4.2" cy="15.3" rx="2.7" ry="1.5"/>' +
            '<ellipse cx="11" cy="15.9" rx="2.7" ry="1.5"/>' +
            '<ellipse cx="17.8" cy="15.3" rx="2.7" ry="1.5"/>' },
    { key: "key", label: "Kulcsattribútum",
      icon: '<ellipse cx="11" cy="10.5" rx="8" ry="5" stroke="#ffb457"/>' +
            '<path d="M5 10.5h12" stroke="#ffb457"/>' },
    { key: "rel", label: "Kapcsolat", icon: '<polygon points="11,3.5 19,10.5 11,17.5 3,10.5"/>' },
    { key: "identifying", label: "Azonosító kapcsolat",
      icon: '<polygon points="11,3.5 19,10.5 11,17.5 3,10.5"/>' +
            '<polygon points="11,6 16,10.5 11,15 6,10.5" fill="none"/>' },
    { key: "partial", label: "Részleges részvétel", icon: '<path d="M3 10.5h16"/>' },
    { key: "total", label: "Teljes részvétel",
      icon: '<path d="M3 8.5h16"/><path d="M3 12.5h16"/>' },
    { key: "nary", label: "Háromágú kapcsolat",
      icon: '<polygon points="11,8 16,12 11,16 6,12"/>' +
            '<path d="M11 8V3"/><path d="M16 12h4"/><path d="M6 12H2"/>' }
  ];

  // R-vászon (relációs modell) jelmagyarázata
  var R_LEGEND = [
    { key: "rtable", label: "Tábla",
      icon: '<rect x="2.5" y="3.5" width="17" height="14" rx="1.5"/>' +
            '<path d="M2.5 8h17"/><path d="M8 8v9.5"/>' },
    { key: "rfield", label: "Mező (név és típus)",
      icon: '<rect x="2.5" y="5.5" width="17" height="10" rx="1.5"/>' +
            '<path d="M5.5 8.8h6M5.5 12.2h4M14.5 8.8h3M14.5 12.2h3"/>' },
    { key: "rpk", label: "Elsődleges kulcs (PK)",
      icon: '<circle cx="7" cy="10.5" r="3.2"/><path d="M10.2 10.5h8"/>' +
            '<path d="M15.5 10.5v3.2M18.4 10.5v2.2"/>' },
    { key: "rfk", label: "Idegen kulcs (FK)",
      icon: '<path d="M3 10.5h11"/><path d="M10.5 6.5l4 4-4 4"/>' +
            '<path d="M19 5v11"/>' },
    { key: "rrel", label: "Kapcsolat (1 : ∞, 1 : 1)",
      icon: '<path d="M3 10.5h16"/><path d="M9.5 6.5L5.5 10.5l4 4"/>' +
            '<path d="M19 10.5l-5-3.5M19 10.5l-5 3.5M19 10.5h-5"/>' },
    { key: "rcard", label: "Számosság (1 vagy ∞)",
      icon: '<path d="M2 7v7"/><path d="M9.5 10.5c1.4-2.4 3.8-2.4 3.8 0s-2.4 2.4-3.8 0' +
            'c-1.4-2.4-3.8-2.4-3.8 0s2.4 2.4 3.8 0z"/>' +
            '<path d="M16.5 7.5c2 1.8 2 4.2 0 6M19 6.5c3 2.6 3 5.4 0 8"/>' }
  ];

  // magyarázatok – ezek jelennek meg az elem fölé vive az egeret
  var TIPS = {
    rtable:    "<b>Tábla</b> – a relációs modell egy táblája (reláció).<br>A fejlécben a tábla neve, alatta a mezők neve és típusa.",
    rfield:    "<b>Mező</b> – a tábla egy oszlopa (attribútum).<br>Kattints rá a szerkesztéshez; dupla kattintással átnevezhető.",
    rpk:       "<b>Elsődleges kulcs (PK)</b> – egyedileg azonosítja a tábla sorait.<br>Aláhúzott név és PK jelzés.",
    rfk:       "<b>Idegen kulcs (FK)</b> – másik tábla kulcsára hivatkozó mező.<br>FK jelzés; a kapcsolat 1 : ∞.",
    rrel:      "<b>Kapcsolat</b> – két mező közötti viszony (idegen kulcs alapján).<br>A vonal a megadott mezőkből indul; a varjúláb (több ágú jel) a „több”, a nyíl az „egy” oldalt jelöli. 1 : 1 esetén csak a PK oldalon van nyíl, a másik oldalon sima vonal.",
    rcard:     "<b>Számosság</b> – 1 : ∞ (egy a többhöz) vagy 1 : 1.<br>Kattintással vált: 1 ↔ ∞; két PK mező között csak 1 : 1 lehet.",
    rlink:     "<b>Kapcsolat húzása</b> – fogd meg a mező melletti zöld pontot, és húzd a másik tábla egyik mezőjére.<br>A fejléc zöld pontjából indítva alapértelmezett mezőkkel jön létre a kapcsolat.",
    entity:    "<b>Egyed</b> – önállóan nyilvántartott dolog.<br>Téglalap.",
    weak:      "<b>Gyenge egyed</b> – más egyedtől függő egyed.<br>Dupla téglalap, azonosító kapcsolattal kötődik a szülőjéhez.",
    attr:      "<b>Egyszerű attribútum</b> – egy egyed tulajdonsága.<br>Ellipszis.",
    multi:     "<b>Többértékű attribútum</b> – egy egyedhez több érték tartozhat.<br>Dupla ellipszis (pl. telefonszám, több diploma).",
    derived:   "<b>Származtatott attribútum</b> – más adatokból kiszámítható.<br>Szaggatott ellipszis (pl. életkor a születésnapból).",
    composite: "<b>Összetett attribútum</b> – több alattribútumból áll (pl. cím: irányítószám, város, utca, házszám).<br>Egyszerű ellipszis, belőle alattribútumok ágaznak le. Az „+ Alattribútum” gombbal vehetsz fel részeket.",
    sub:       "<b>Alattribútum</b> – egy összetett attribútum része.<br>Kattints rá a szerkesztéshez; dupla kattintással átnevezhető.",
    key:       "<b>Kulcsattribútum</b> – egyedpéldány azonosítására szolgál.<br>Aláhúzott attribútum; gyenge egyednél részleges kulcs, ezért szaggatott aláhúzás.",
    rel:       "<b>Kapcsolat</b> – egyedek közötti kapcsolat.<br>Rombusz.",
    identifying:"<b>Azonosító kapcsolat</b> – gyenge egyed azonosításában részt vevő kapcsolat.<br>Dupla rombusz.",
    partial:   "<b>Részleges részvétel</b> – a kapcsolatban való részvétel nem kötelező.<br>Egy vonal.",
    total:     "<b>Teljes részvétel</b> – minden példánynak részt kell vennie a kapcsolatban.<br>Dupla vonal.",
    card:      "<b>Számosság</b> – hány példány kapcsolódhat. Kattintással vált: 1 → N → M.",
    nary:      "<b>Háromágú kapcsolat</b> – egy kapcsolathoz három egyed tartozik (pl. 1:N:M vagy N:M:P).<br>A gyémántból három vonal indul; a számosság vonalanként állítható."
  };

  var HINTS_EK = [
    '<kbd>dupla katt</kbd> vászon – új egyed<br>',
    '<kbd>dupla katt</kbd> elemre – átnevezés<br>',
    '<kbd>katt</kbd> az 1 / N / M címkére – váltás<br>',
    '<kbd>+ Alattribútum</kbd> – kijelölt attribútum részekre bontása<br>',
    '<kbd>húzás</kbd> zöld pontról – kapcsolat<br>',
    '<kbd>kapcsolat</kbd> kijelölése – 3. egyed hozzáadása<br>',
    '<kbd>Delete</kbd> – törlés<br>',
    '<kbd>szóköz</kbd>+húzás / <kbd>jobb gomb</kbd> – görgetés<br>',
    '<kbd>Ctrl</kbd>+<kbd>görgő</kbd> – nagyítás<br>',
    '<kbd>Ctrl</kbd>+<kbd>S</kbd> – mentés<br>',
    '<kbd>Esc</kbd> – kijelölés törlése'
  ].join("");
  var HINTS_R = [
    '<kbd>+ Tábla</kbd> – új tábla négy mezővel<br>',
    '<kbd>dupla katt</kbd> vászon – új tábla<br>',
    '<kbd>dupla katt</kbd> táblán / mezőn – átnevezés<br>',
    '<kbd>húzás</kbd> a fejlécen – tábla mozgatása<br>',
    '<kbd>húzás</kbd> zöld pontról – kapcsolat két mező között<br>',
    '<kbd>katt</kbd> az 1 / ∞ jelre – számosság váltása<br>',
    '<kbd>Delete</kbd> – törlés<br>',
    '<kbd>szóköz</kbd>+húzás / <kbd>jobb gomb</kbd> – görgetés<br>',
    '<kbd>Ctrl</kbd>+<kbd>görgő</kbd> – nagyítás<br>',
    '<kbd>Ctrl</kbd>+<kbd>S</kbd> – mentés<br>',
    '<kbd>Esc</kbd> – kijelölés törlése'
  ].join("");

  var TEMPLATE = [
    '<header>',
    '  <h1 data-act="view-toggle" title="Váltás: R-vászon (relációs modell)"><span class="hname">EK</span><span class="hsub">-vászon</span> <em>⇄</em></h1>',
    '  <span class="btnrow">',
    '  <button data-act="add-entity" data-only="ek" data-short="+Gy" class="on">+ Egyed</button>',
    '  <button data-act="add-attr" data-only="ek" data-short="+A">+ Attribútum</button>',
    '  <button data-act="add-sub" data-only="ek" data-short="+Al" title="A kijelölt attribútumot összetetté alakítja alattribútumokkal">+ Alattribútum</button>',
    '  <button data-act="add-table" data-only="r" data-short="+T" class="on" hidden>+ Tábla</button>',
    '  <button data-act="add-field" data-only="r" data-short="+M" hidden>+ Mező</button>',
    '  <button data-act="link" data-short="Kapcs.">Kapcsolat</button>',
    '  </span>',
    '  <span class="btnrow">',
    '  <span class="zoomlbl" data-role="zoom">100%</span>',
    '  <button data-act="zoom-in" title="Nagyítás">+</button>',
    '  <button data-act="zoom-out" title="Kicsinyítés">−</button>',
    '  <button data-act="theme" class="iconbtn theme-btn" title="Világos / sötét téma"></button>',
    '  </span>',
    '  <span class="spacer"></span>',
    '  <span class="btnrow">',
    '  <button data-act="save" data-short="Ment" title="Mentés a böngészőbe">Mentés</button>',
    '  <button data-act="load" data-short="Bet" title="Betöltés JSON fájlból">Betöltés</button>',
    '  <button data-act="download" data-short="Let" title="Mentés JSON fájlba">Letöltés</button>',
    '  <button data-act="export-svg" title="Világos SVG kép (feladatlaphoz)">SVG</button>',
    '  <button data-act="export-png" title="Világos PNG kép (feladatlaphoz)">PNG</button>',
    '  </span>',
    '  <input type="file" accept="application/json,.json" data-role="file">',
    '</header>',
    '<main>',
    '  <div data-role="canvas">',
    '    <svg data-role="svg">',
    '      <defs>',
    '        <pattern id="ek-grid-__ID__" width="20" height="20" patternUnits="userSpaceOnUse">',
    '          <path d="M20 0H0V20" class="grid" fill="none"/>',
    '        </pattern>',
    '      </defs>',
    '      <g data-role="world"></g>',
    '    </svg>',
    '    <div data-role="overlay" contenteditable="false" spellcheck="false"></div>',
    '    <div data-role="empty">Dupla kattintás a vászonra: új egyed.</div>',
    '  </div>',
    '  <div class="side-resizer" data-role="resizer" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Oldalsáv szélessége" title="Húzd az egérrel, vagy a ← / → nyilakkal állítsd (dupla kattintás: alapméret)"></div>',
    '  <aside>',
    '    <section class="side-sec" data-sec="props">',
    '      <h2 class="sec-head props-head">',
    '        <span class="fontctl" title="Oldalsáv betűmérete">',
    '          <span class="fontlbl" data-role="side-font">100%</span>',
    '          <button type="button" data-act="side-font-in" title="Nagyobb betű">+</button>',
    '          <button type="button" data-act="side-font-out" title="Kisebb betű">−</button>',
    '        </span>',
    '        <span class="props-title-row">',
    '          <button type="button" class="sec-toggle" data-act="sec-toggle" data-sec="props" aria-expanded="true" title="Be- / kicsukás"><span class="chev">▾</span><span class="sec-title">Tulajdonságok</span></button>',
    '        </span>',
    '      </h2>',
    '      <div class="sec-body" data-role="props"></div>',
    '    </section>',
    '    <section class="side-sec" data-sec="legend">',
    '      <h2 class="sec-head"><button type="button" class="sec-toggle" data-act="sec-toggle" data-sec="legend" aria-expanded="true" title="Be- / kicsukás"><span class="chev">▾</span><span class="sec-title">Jelmagyarázat</span></button></h2>',
    '      <div class="sec-body legend" data-role="legend"></div>',
    '    </section>',
    '    <section class="side-sec" data-sec="status">',
    '      <h2 class="sec-head"><button type="button" class="sec-toggle" data-act="sec-toggle" data-sec="status" aria-expanded="true" title="Be- / kicsukás"><span class="chev">▾</span><span class="sec-title">Állapot</span></button></h2>',
    '      <div class="sec-body hint" data-role="status">–</div>',
    '    </section>',
    '    <section class="side-sec" data-sec="hint">',
    '      <h2 class="sec-head"><button type="button" class="sec-toggle" data-act="sec-toggle" data-sec="hint" aria-expanded="true" title="Be- / kicsukás"><span class="chev">▾</span><span class="sec-title">Súgó</span></button></h2>',
    '      <div class="sec-body hint" data-role="hint"></div>',
    '    </section>',
    '  </aside>',
    '</main>',
    '<div data-role="tip"></div>'
  ].join("\n");

  function mk(tag, attrs, parent) {
    var el = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) if (attrs[k] !== undefined) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function fmt(n) { return Math.round(n * 100) / 100; }

  // pont–szakasz távolság
  function segDistPoint(px, py, s) {
    var vx = s.x2 - s.x1, vy = s.y2 - s.y1;
    var L2 = vx * vx + vy * vy;
    if (!L2) return Math.hypot(px - s.x1, py - s.y1);
    var t = ((px - s.x1) * vx + (py - s.y1) * vy) / L2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (s.x1 + vx * t), py - (s.y1 + vy * t));
  }

  // ellipszis támaszpontja adott irányban (a középponttól mért távolság)
  function ellSupport(rx, ry, ux, uy) {
    var a = ux / rx, b = uy / ry;
    return 1 / (Math.hypot(a, b) || 1e-6);
  }

  function EKEditor(root) {
    var self = this;
    this.root = root;
    this.id = ++instance;

    root.classList.add("ek-app");
    root.innerHTML = TEMPLATE.replace(/__ID__/g, String(this.id));
    if (!root.getAttribute("style") && !root.style.height) root.style.height = "100%";

    this.svg    = root.querySelector('[data-role="svg"]');
    this.world  = root.querySelector('[data-role="world"]');
    this.canvas = root.querySelector('[data-role="canvas"]');
    this.overlay= root.querySelector('[data-role="overlay"]');
    this.empty  = root.querySelector('[data-role="empty"]');
    this.props  = root.querySelector('[data-role="props"]');
    this.status = root.querySelector('[data-role="status"]');
    this.zoomLbl= root.querySelector('[data-role="zoom"]');
    this.legend = root.querySelector('[data-role="legend"]');
    this.hintBox= root.querySelector('[data-role="hint"]');
    this.tip    = root.querySelector('[data-role="tip"]');
    this.gridId = "ek-grid-" + this.id;
    this.view = "ek";            // 'ek' (egyed-kapcsolat) | 'r' (relációs)

    this.state = {
      entities: [], edges: [], nextId: 1,
      zoom: 1, px: 0, py: 0,
      theme: "dark",
      selected: null,          // {kind:'entity'|'attr'|'edge', id, owner}
      mode: "select",          // 'select' | 'link'
      drag: null,
      spaceDown: false,
      lastTap: null
    };
    // R-vászon állapota (külön modell és külön nézet)
    this.rstate = {
      tables: [], edges: [], nextId: 1,
      zoom: 1, px: 0, py: 0,
      selected: null,          // {kind:'rtable'|'rfield'|'redge', id, owner}
      mode: "select",
      drag: null,
      lastTap: null
    };

    this.initSide();
    this.bindUI();
    this.bindCanvas();
    this.bindSideResizer();
    this.bindTips();

    var savedTheme = null;
    try { savedTheme = localStorage.getItem(STORE_THEME_KEY); } catch (err) {}
    this.setTheme(savedTheme === "light" ? "light" : "dark", true);

    var saved = this.load(true);
    if (!saved) this.seed();
    this.loadR(true);
    this.select(null);
  }

  /* ------------------------------------------------------------------ */
  /* oldalsáv: betűméret és összecsukható blokkok                        */
  /* ------------------------------------------------------------------ */
  EKEditor.prototype.initSide = function () {
    var sc = 1;
    try {
      var raw = localStorage.getItem(STORE_SIDE_KEY);
      if (raw !== null) {
        var v = parseFloat(raw);
        if (isFinite(v)) sc = clamp(v, SIDE_MIN, SIDE_MAX);
      }
    } catch (err) {}
    this.sideScale = sc;

    var sw = null;
    try {
      var rawW = localStorage.getItem(STORE_SIDE_W_KEY);
      if (rawW !== null) {
        var wv = parseFloat(rawW);
        if (isFinite(wv)) sw = clamp(wv, SIDE_W_MIN, SIDE_W_MAX);
      }
    } catch (err) {}
    this.sideW = sw;

    var col = null;
    try {
      var rawc = localStorage.getItem(STORE_SEC_KEY);
      if (rawc) col = JSON.parse(rawc);
    } catch (err) { col = null; }
    var narrow = this.isNarrow();
    // telefonos nézetben első használatkor a nem szerkesztő blokkok csukva
    if ((!col || typeof col !== "object") && narrow) {
      col = { legend: true, status: true, hint: true };
    }
    col = col || {};
    this.sideCollapsed = {
      props: !!col.props,
      legend: !!col.legend,
      status: !!col.status,
      hint: !!col.hint
    };
    this.applySideScale();
    this.applySideSections();
    this.applySideWidth();
  };

  EKEditor.prototype.isNarrow = function () {
    try {
      return !!(window.matchMedia && window.matchMedia("(max-width:700px)").matches);
    } catch (err) { return false; }
  };

  EKEditor.prototype.applySideWidth = function () {
    if (this.sideW === null || this.sideW === undefined) {
      this.root.style.removeProperty("--side-w");
    } else {
      this.root.style.setProperty("--side-w", Math.round(this.sideW) + "px");
    }
  };

  EKEditor.prototype.sideWidthLimits = function () {
    var main = this.root.querySelector("main");
    var mainW = main ? main.getBoundingClientRect().width : 0;
    var max = mainW > 0
      ? Math.max(SIDE_W_MIN, Math.min(SIDE_W_MAX, mainW - SIDE_CANVAS_MIN))
      : SIDE_W_MAX;
    return { min: Math.min(SIDE_W_MIN, max), max: max };
  };

  EKEditor.prototype.clampSideWidth = function () {
    if (this.sideW === null || this.sideW === undefined || this.isNarrow()) return;
    var lim = this.sideWidthLimits();
    if (this.sideW < lim.min || this.sideW > lim.max) {
      this.sideW = clamp(this.sideW, lim.min, lim.max);
      this.applySideWidth();
    }
  };

  // Az oldalsáv húzásakor a vászon szélessége változik. Az ábra előbb a
  // vászonnal együtt tolódik (balra, ha az oldalsáv szélesedik), amíg a
  // széle el nem éri a margót; ha így nem fér el, automatikusan kicsinyítjük,
  // hogy ne vágódjon le.
  EKEditor.prototype.adjustViewOnResize = function (oldW, newW) {
    var dw = newW - oldW;
    if (!isFinite(dw) || Math.abs(dw) < 0.5) return false;
    var s = this.viewState();
    var b = this.view === "r" ? this.boundsR() : this.bounds();
    if (!b) return false;
    var W = newW, pad = 24, z = s.zoom;
    var px0 = s.px, py0 = s.py;
    var left = px0 + b.minX * z, right = px0 + b.maxX * z;
    if (dw < 0) {
      // balra tolás a bal szélső margóig
      var dx = Math.min(0, Math.max(dw, pad - left));
      s.px = px0 + dx;
      right += dx;
      if (right > W - pad && b.maxX > b.minX) {
        var z2 = clamp(+Math.min(z, (W - pad * 2) / (b.maxX - b.minX)).toFixed(3),
                       MIN_ZOOM, MAX_ZOOM);
        if (z2 < z) {
          var midY = (b.minY + b.maxY) / 2, cx = (b.minX + b.maxX) / 2;
          var cyScreen = py0 + midY * z;
          s.zoom = z2;
          // ha a legkisebb nagyításnál sem fér el, a bal szélhez igazítjuk
          s.px = (b.maxX - b.minX) * z2 > W - pad * 2
            ? pad - b.minX * z2
            : W / 2 - cx * z2;
          s.py = cyScreen - midY * z2;
        }
      }
    } else {
      // jobbra tolás a jobb szélső margóig (nagyobb vászonnál)
      var dxr = Math.max(0, Math.min(dw, (W - pad) - right));
      s.px = px0 + dxr;
    }
    return s.px !== px0 || s.py !== py0 || s.zoom !== z;
  };

  // A vászon és az oldalsáv közötti húzó jel: a jelre kattintva egérrel
  // (megfogva) jobbra-balra húzható, vagy a ← / → nyilakkal állítható.
  // A beállítás a böngészőben megmarad.
  EKEditor.prototype.bindSideResizer = function () {
    var self = this, rz = this.root.querySelector('[data-role="resizer"]');
    var aside = this.root.querySelector("aside");
    if (!rz || !aside) return;
    var start = null;

    function persist() {
      try {
        if (self.sideW !== null && self.sideW !== undefined)
          localStorage.setItem(STORE_SIDE_W_KEY, String(self.sideW));
      } catch (err) {}
    }
    function setWidth(w, redraw) {
      var lim = self.sideWidthLimits();
      var oldW = self.svg.getBoundingClientRect().width;
      self.sideW = Math.round(clamp(w, lim.min, lim.max));
      self.applySideWidth();
      var newW = self.svg.getBoundingClientRect().width;
      var moved = self.adjustViewOnResize(oldW, newW);
      if (redraw || moved) self.render();
    }
    function currentWidth() {
      return aside.getBoundingClientRect().width || self.sideW || SIDE_W_DEFAULT;
    }
    function move(ev) {
      if (!start) return;
      setWidth(start.w - (ev.clientX - start.x), false);
    }
    function end() {
      if (!start) return;
      start = null;
      self.root.classList.remove("resizing");
      rz.classList.remove("dragging");
      persist();
      self.render();
    }

    rz.addEventListener("pointerdown", function (ev) {
      if (ev.button !== undefined && ev.button !== 0) return;
      start = { x: ev.clientX, w: currentWidth() };
      self.root.classList.add("resizing");
      rz.classList.add("dragging");
      try { rz.focus({ preventScroll: true }); } catch (err) { try { rz.focus(); } catch (e2) {} }
      try { rz.setPointerCapture(ev.pointerId); } catch (err) {}
      ev.preventDefault();
      ev.stopPropagation();
    });
    rz.addEventListener("pointermove", move);
    rz.addEventListener("pointerup", end);
    rz.addEventListener("pointercancel", end);
    window.addEventListener("pointermove", function (ev) { if (start) move(ev); });
    window.addEventListener("pointerup", function () { if (start) end(); });
    window.addEventListener("pointercancel", function () { if (start) end(); });

    // billentyűzet: ← szélesíti az oldalsávot (a jel balra mozdul),
    // → szűkíti; Shift nagyobb lépés; Home visszaállítja az alapméretet
    rz.addEventListener("keydown", function (ev) {
      var step = ev.shiftKey ? 50 : 10;
      if (ev.key === "ArrowLeft") {
        ev.preventDefault(); ev.stopPropagation();
        setWidth(currentWidth() + step, true); persist();
      } else if (ev.key === "ArrowRight") {
        ev.preventDefault(); ev.stopPropagation();
        setWidth(currentWidth() - step, true); persist();
      } else if (ev.key === "Home") {
        ev.preventDefault(); ev.stopPropagation();
        setWidth(SIDE_W_DEFAULT, true); persist();
      }
    });

    rz.addEventListener("dblclick", function () {
      setWidth(SIDE_W_DEFAULT, true);
      persist();
    });
  };

  EKEditor.prototype.applySideScale = function () {
    this.root.style.setProperty("--side-scale", String(this.sideScale));
    var lbl = this.root.querySelector('[data-role="side-font"]');
    if (lbl) lbl.textContent = Math.round(this.sideScale * 100) + "%";
  };

  EKEditor.prototype.setSideScale = function (v) {
    this.sideScale = clamp(Math.round(v * 100) / 100, SIDE_MIN, SIDE_MAX);
    this.applySideScale();
    try { localStorage.setItem(STORE_SIDE_KEY, String(this.sideScale)); } catch (err) {}
  };

  EKEditor.prototype.applySideSections = function () {
    var secs = this.root.querySelectorAll("aside .side-sec");
    for (var i = 0; i < secs.length; i++) {
      var key = secs[i].getAttribute("data-sec");
      var on = !!this.sideCollapsed[key];
      secs[i].classList.toggle("collapsed", on);
      var btn = secs[i].querySelector(".sec-toggle");
      if (btn) btn.setAttribute("aria-expanded", on ? "false" : "true");
    }
  };

  EKEditor.prototype.toggleSideSection = function (key) {
    if (!key || !(key in this.sideCollapsed)) return;
    this.sideCollapsed[key] = !this.sideCollapsed[key];
    this.applySideSections();
    try { localStorage.setItem(STORE_SEC_KEY, JSON.stringify(this.sideCollapsed)); } catch (err) {}
  };

  /* ------------------------------------------------------------------ */
  /* modell                                                              */
  /* ------------------------------------------------------------------ */
  EKEditor.prototype.viewState = function () {
    return this.view === "r" ? this.rstate : this.state;
  };
  EKEditor.prototype.uid = function () { return "n" + (this.state.nextId++); };
  EKEditor.prototype.uidR = function () { return "r" + (this.rstate.nextId++); };
  EKEditor.prototype.ent = function (id) {
    var list = this.state.entities;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  };
  EKEditor.prototype.edge = function (id) {
    var list = this.state.edges;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  };
  EKEditor.prototype.isSel = function (kind, id, owner) {
    var s = this.viewState().selected;
    return !!s && s.kind === kind && s.id === id &&
      (owner === undefined || s.owner === owner);
  };
  EKEditor.prototype.entWidth = function (ent) {
    return clamp(String(ent.name || "").length * 8.2 + 28, BASE_W, 260);
  };
  // ellipszis támaszpontja adott irányban (a középponttól mért távolság)
  function ellSupport(rx, ry, ux, uy) {
    var a = ux / rx, b = uy / ry;
    return 1 / (Math.hypot(a, b) || 1e-6);
  }

  // Az entitás attribútumainak alap elrendezése (összetett attribútumok
  // alattribútumai nélkül) + az elrendezéshez tartozó akadályok.
  EKEditor.prototype._attrBaseInfo = function (ent) {
    var out = [], n = ent.attrs.length, i, j;
    if (!n) return { lay: out, segs: [], boxes: [], attrSegs: [] };
    var self = this, TAU = Math.PI * 2;

    var sizes = [];
    for (i = 0; i < n; i++) {
      sizes.push({
        rx: clamp(String(ent.attrs[i].name || "").length * 5.2 + 18, 42, 108),
        ry: ATTR_H
      });
    }

    // előnyben részesített irány: a legnagyobb üres ív közepe
    var dirs = this.edgeAngles(ent).sort(function (a, b) { return a - b; });
    var pref = -Math.PI / 2;
    if (dirs.length) {
      var bestGap = -1;
      for (i = 0; i < dirs.length; i++) {
        var a1 = dirs[i];
        var a2 = (i === dirs.length - 1) ? dirs[0] + TAU : dirs[i + 1];
        var w = a2 - a1;
        if (w > bestGap) { bestGap = w; pref = a1 + w / 2; }
      }
    }

    // a kapcsolatvonalak szakaszai (gyémánt → entitás doboza)
    var segs = [];
    for (i = 0; i < this.state.edges.length; i++) {
      var ed = this.state.edges[i], ends = this.edgeEnds(ed), pts = [];
      for (j = 0; j < ends.length; j++) {
        var ep = this.ent(ends[j].id);
        if (ep) pts.push(ep);
      }
      if (pts.length < 2) continue;
      var ec = this.edgeCenter(ed);
      for (j = 0; j < pts.length; j++) {
        var dx = pts[j].x - ec.x, dy = pts[j].y - ec.y;
        var L = Math.hypot(dx, dy) || 1;
        var to = this.boxExit(pts[j], -dx / L, -dy / L);
        segs.push({ x1: ec.x, y1: ec.y, x2: to.x, y2: to.y });
      }
    }

    // a többi entitás doboza
    var boxes = [];
    for (i = 0; i < this.state.entities.length; i++) {
      var oe = this.state.entities[i];
      if (oe.id === ent.id) continue;
      boxes.push({
        id: oe.id, x: oe.x, y: oe.y,
        rx: this.entWidth(oe) / 2 + 8, ry: BASE_H / 2 + 8
      });
    }

    // jelöltek: 6°-onként, kifelé növekvő gyűrűkön. Mindig a legbelső
    // olyan helyet vesszük, ahol nincs átfedés és nem fut rá vonalra.
    var S = 60, RINGS = 9, RSTEP = 26;
    var angleOrder = [];
    for (i = 0; i < S; i++) {
      var an = -Math.PI / 2 + i * TAU / S;
      var dd = Math.abs(an - pref) % TAU;
      if (dd > Math.PI) dd = TAU - dd;
      angleOrder.push({ a: an, d: dd });
    }
    angleOrder.sort(function (a, b) { return a.d - b.d; });

    var placed = [];
    var order = [];
    for (i = 0; i < n; i++) order.push(i);
    order.sort(function (a, b) { return sizes[b].rx - sizes[a].rx; });

    function hits(cand, sup) {
      var q, o;
      for (q = 0; q < placed.length; q++) {
        o = placed[q];
        if (Math.abs(cand.x - o.x) < cand.rx + o.rx + 16 &&
            Math.abs(cand.y - o.y) < cand.ry + o.ry + 14) return true;
      }
      for (q = 0; q < segs.length; q++) {
        if (segDistPoint(cand.x, cand.y, segs[q]) < sup + 30) return true;
      }
      for (q = 0; q < boxes.length; q++) {
        o = boxes[q];
        if (Math.abs(cand.x - o.x) < o.rx + cand.rx + 10 &&
            Math.abs(cand.y - o.y) < o.ry + cand.ry + 10) return true;
      }
      return false;
    }

    for (var oi = 0; oi < order.length; oi++) {
      var k = order[oi], sz = sizes[k];
      var found = null, last = null;
      for (var ring = 0; !found && ring < RINGS; ring++) {
        for (var ai = 0; ai < angleOrder.length; ai++) {
          var ang = angleOrder[ai].a;
          var ux = Math.cos(ang), uy = Math.sin(ang);
          var sup = ellSupport(sz.rx, sz.ry, ux, uy);
          var minR = Math.max(
            this.boxExitDist(ent, ux, uy) + sup + 40,
            BASE_H / 2 + sup + 52
          );
          var r = minR + ring * RSTEP;
          var cand = {
            x: ent.x + ux * r, y: ent.y + uy * r,
            rx: sz.rx, ry: sz.ry, ang: ang
          };
          last = cand;
          if (!hits(cand, sup)) { found = cand; break; }
        }
      }
      placed.push(found || last);
      out[k] = placed[placed.length - 1];
    }

    // a fő attribútumok összekötő szakaszai (a doboz szélétől az ellipszisig)
    var attrSegs = [];
    for (i = 0; i < out.length; i++) {
      var lo = out[i];
      if (!lo) continue;
      var adx = lo.x - ent.x, ady = lo.y - ent.y;
      var aL = Math.hypot(adx, ady) || 1;
      var aux = adx / aL, auy = ady / aL;
      var ast = this.boxExit(ent, aux, auy);
      var asup = ellSupport(lo.rx, lo.ry, aux, auy);
      var aend = Math.max(1, Math.hypot(lo.x - ast.x, lo.y - ast.y) - asup);
      attrSegs.push({
        attr: lo, x1: ast.x, y1: ast.y,
        x2: ast.x + aux * aend, y2: ast.y + auy * aend
      });
    }
    return { lay: out, segs: segs, boxes: boxes, attrSegs: attrSegs };
  };

  EKEditor.prototype.attrLayoutBase = function (ent) {
    return this._attrBaseInfo(ent).lay;
  };

  EKEditor.prototype.attrLayout = function (ent) {
    // Ha egyetlen összetett attribútum sincs a modellben, elég az alap.
    var ents = this.state.entities, i, j, anySubs = false;
    for (i = 0; i < ents.length && !anySubs; i++) {
      var ats = ents[i].attrs || [];
      for (j = 0; j < ats.length; j++) {
        var a0 = ats[j];
        if (a0 && a0.kind === "composite" &&
            Array.isArray(a0.subs) && a0.subs.length) { anySubs = true; break; }
      }
    }
    if (!anySubs) return this._attrBaseInfo(ent).lay;

    // Minden entitás alap-elrendezése; az alattribútumok az összes entitás
    // attribútumát és a korábban elhelyezett alattribútumokat is kerülik.
    var infos = [], allOvals = [], allAttrSegs = [], allSubSegs = [], placedSubs = [];
    for (i = 0; i < ents.length; i++) infos.push(this._attrBaseInfo(ents[i]));
    for (i = 0; i < ents.length; i++) {
      var layI = infos[i].lay;
      for (j = 0; j < layI.length; j++) if (layI[j]) allOvals.push(layI[j]);
      for (j = 0; j < infos[i].attrSegs.length; j++) allAttrSegs.push(infos[i].attrSegs[j]);
    }
    for (i = 0; i < ents.length; i++) {
      this._placeSubs(ents[i], infos[i], allOvals, placedSubs, allAttrSegs, allSubSegs);
    }
    for (i = 0; i < ents.length; i++) if (ents[i] === ent) return infos[i].lay;
    return this._attrBaseInfo(ent).lay;
  };

  // Egy entitás összetett attribútumainak alattribútumai: a szülő külső
  // (az entitástól elfelé eső) oldalán legyezőszerűen, minden más elemet
  // (ellipszist, entitásdobozt, kapcsolat- és összekötő vonalat) kerülve.
  EKEditor.prototype._placeSubs = function (ent, info, allOvals, placedSubs,
                                            allAttrSegs, allSubSegs) {
    var out = info.lay, n = out.length, i;
    if (!n) return;
    var hasSubs = false;
    for (i = 0; i < n; i++) {
      var ca0 = ent.attrs[i];
      if (ca0 && ca0.kind === "composite" &&
          Array.isArray(ca0.subs) && ca0.subs.length) { hasSubs = true; break; }
    }
    if (!hasSubs) return;

    var segs = info.segs, boxes = info.boxes;
    var ownW = this.entWidth(ent) / 2, ownH = BASE_H / 2;
    var entBox = {
      minX: ent.x - ownW, maxX: ent.x + ownW,
      minY: ent.y - ownH, maxY: ent.y + ownH
    };

    // szakasz metsz-e ellipszist (a szakaszt a tengelyekkel normálva
    // a középponttól mért legkisebb távolságot keressük)
    function segEll(seg, o, pad) {
      var rx = o.rx + (pad || 0), ry = o.ry + (pad || 0);
      var ax = (seg.x1 - o.x) / rx, ay = (seg.y1 - o.y) / ry;
      var bx = (seg.x2 - o.x) / rx, by = (seg.y2 - o.y) / ry;
      var dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
      var t = L2 ? clamp(-(ax * dx + ay * dy) / L2, 0, 1) : 0;
      var qx = ax + dx * t, qy = ay + dy * t;
      return qx * qx + qy * qy < 1;
    }
    function nearOval(cx, cy, rx, ry, o) {
      return Math.abs(cx - o.x) < rx + o.rx + 16 &&
             Math.abs(cy - o.y) < ry + o.ry + 14;
    }
    function subHits(cx, cy, rx, ry, parentLay) {
      var q, o;
      for (q = 0; q < allOvals.length; q++) {
        o = allOvals[q];
        if (o === parentLay) continue;
        if (nearOval(cx, cy, rx, ry, o)) return true;
      }
      for (q = 0; q < placedSubs.length; q++) {
        if (nearOval(cx, cy, rx, ry, placedSubs[q])) return true;
      }
      for (q = 0; q < boxes.length; q++) {
        o = boxes[q];
        if (Math.abs(cx - o.x) < rx + o.rx + 8 &&
            Math.abs(cy - o.y) < ry + o.ry + 8) return true;
      }
      if (Math.abs(cx - ent.x) < rx + ownW + 12 &&
          Math.abs(cy - ent.y) < ry + ownH + 12) return true;
      var candO = { x: cx, y: cy, rx: rx, ry: ry };
      for (q = 0; q < segs.length; q++) {
        if (segEll(segs[q], candO, 14)) return true;
      }
      for (q = 0; q < allAttrSegs.length; q++) {
        if (segEll(allAttrSegs[q], candO, 10)) return true;
      }
      for (q = 0; q < allSubSegs.length; q++) {
        if (segEll(allSubSegs[q], candO, 8)) return true;
      }
      return false;
    }
    function subConnector(parent, child, vx, vy) {
      var p0 = ellSupport(parent.rx, parent.ry, vx, vy);
      var p1 = ellSupport(child.rx, child.ry, vx, vy);
      return {
        x1: parent.x + vx * p0, y1: parent.y + vy * p0,
        x2: child.x - vx * p1, y2: child.y - vy * p1
      };
    }
    // az összekötő szakasz nem futhat rá semmilyen más elemre
    function connFree(seg, parentLay) {
      var q, po;
      for (q = 0; q < allOvals.length; q++) {
        po = allOvals[q];
        if (po === parentLay) continue;
        if (segEll(seg, po, 6)) return false;
      }
      for (q = 0; q < placedSubs.length; q++) {
        if (segEll(seg, placedSubs[q], 6)) return false;
      }
      for (q = 0; q < boxes.length; q++) {
        var bx = boxes[q];
        if (segHitsBox(seg, {
          minX: bx.x - bx.rx + 8, maxX: bx.x + bx.rx - 8,
          minY: bx.y - bx.ry + 8, maxY: bx.y + bx.ry - 8
        }, 8)) return false;
      }
      if (segHitsBox(seg, entBox, 6)) return false;
      for (q = 0; q < segs.length; q++) {
        if (segCross(seg, segs[q])) return false;
      }
      for (q = 0; q < allAttrSegs.length; q++) {
        if (segCross(seg, allAttrSegs[q])) return false;
      }
      for (q = 0; q < allSubSegs.length; q++) {
        if (segCross(seg, allSubSegs[q])) return false;
      }
      return true;
    }

    var RING_S = [0, 24, 48, 72, 96, 124, 156, 192, 232, 280, 336, 400];
    var OFF_S = [0];
    for (var od = 10; od <= 180; od += 10) OFF_S.push(od, -od);
    for (i = 0; i < n; i++) {
      var ca = ent.attrs[i], cl = out[i];
      if (!ca || !cl || ca.kind !== "composite" ||
          !Array.isArray(ca.subs) || !ca.subs.length) continue;
      var m = ca.subs.length;
      var phi = typeof cl.ang === "number"
        ? cl.ang : Math.atan2(cl.y - ent.y, cl.x - ent.x);
      var stepDeg = m > 1 ? Math.min(50, 150 / (m - 1)) : 0;
      var subOut = [];
      for (var si = 0; si < m; si++) {
        var sub = ca.subs[si];
        // az alattribútum ugyanolyan méretű és formájú, mint egy attribútum
        var srx = clamp(String(sub.name || "").length * 5.2 + 18, 42, 108);
        var sry = ATTR_H;
        var ideal = (si - (m - 1) / 2) * stepDeg * Math.PI / 180;
        var foundS = null, foundSeg = null, lastS = null, lastSeg = null;
        for (var ri = 0; !foundS && ri < RING_S.length; ri++) {
          for (var oi = 0; !foundS && oi < OFF_S.length; oi++) {
            var a = phi + ideal + OFF_S[oi] * Math.PI / 180;
            var vx2 = Math.cos(a), vy2 = Math.sin(a);
            var ds = ellSupport(cl.rx, cl.ry, vx2, vy2) +
                     ellSupport(srx, sry, vx2, vy2) + 18 + RING_S[ri];
            var candS = {
              x: cl.x + vx2 * ds, y: cl.y + vy2 * ds,
              rx: srx, ry: sry
            };
            var cseg = subConnector(cl, candS, vx2, vy2);
            lastS = candS; lastSeg = cseg;
            if (subHits(candS.x, candS.y, srx, sry, cl)) continue;
            if (!connFree(cseg, cl)) continue;
            // az új összekötő vonal ne fusson rá korábbi alattribútumra,
            // és a korábbi összekötő vonalak ne fussanak rá az újra
            var bad = false, qi;
            for (qi = 0; qi < allSubSegs.length && !bad; qi++) {
              if (segEll(allSubSegs[qi], candS, 8)) bad = true;
              else if (segCross(cseg, allSubSegs[qi])) bad = true;
            }
            if (bad) continue;
            foundS = candS; foundSeg = cseg;
          }
        }
        var chosen = foundS || lastS;
        placedSubs.push(chosen);
        allSubSegs.push(foundSeg || lastSeg);
        subOut.push(chosen);
      }
      cl.subs = subOut;
    }
  };

  // az entitásra futó kapcsolatvonalak iránya (radián)
  EKEditor.prototype.edgeAngles = function (ent) {
    var out = [], i, j;
    for (i = 0; i < this.state.edges.length; i++) {
      var e = this.state.edges[i], ends = this.edgeEnds(e), own = false;
      for (j = 0; j < ends.length; j++) if (ends[j].id === ent.id) own = true;
      if (!own) continue;
      var c = this.edgeCenter(e);
      var dx = c.x - ent.x, dy = c.y - ent.y;
      if (Math.hypot(dx, dy) > 1) out.push(Math.atan2(dy, dx));
    }
    return out;
  };

  EKEditor.prototype.bounds = function () {
    var s = this.state, minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, i;
    if (!s.entities.length) return null;
    for (i = 0; i < s.entities.length; i++) {
      var e = s.entities[i], w = this.entWidth(e) / 2;
      minX = Math.min(minX, e.x - w); maxX = Math.max(maxX, e.x + w);
      minY = Math.min(minY, e.y - BASE_H / 2);
      var lay = this.attrLayout(e);
      for (var j = 0; j < lay.length; j++) {
        minX = Math.min(minX, lay[j].x - lay[j].rx);
        maxX = Math.max(maxX, lay[j].x + lay[j].rx);
        minY = Math.min(minY, lay[j].y - lay[j].ry);
        maxY = Math.max(maxY, lay[j].y + lay[j].ry);
        if (lay[j].subs) for (var z = 0; z < lay[j].subs.length; z++) {
          var sl = lay[j].subs[z];
          minX = Math.min(minX, sl.x - sl.rx);
          maxX = Math.max(maxX, sl.x + sl.rx);
          minY = Math.min(minY, sl.y - sl.ry);
          maxY = Math.max(maxY, sl.y + sl.ry);
        }
      }
      maxY = Math.max(maxY, e.y + BASE_H / 2);
    }
    return { minX: minX, minY: minY, maxX: maxX, maxY: maxY };
  };

  /* ------------------------------------------------------------------ */
  /* koordináták                                                         */
  /* ------------------------------------------------------------------ */
  EKEditor.prototype.toWorld = function (clientX, clientY) {
    var ctm = this.world.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    var p = this.svg.createSVGPoint();
    p.x = clientX; p.y = clientY;
    var q = p.matrixTransform(ctm.inverse());
    return { x: q.x, y: q.y };
  };
  EKEditor.prototype.toLocal = function (x, y) {
    var ctm = this.world.getScreenCTM();
    if (!ctm) return { x: 0, y: 0, scale: 1 };
    var r = this.svg.getBoundingClientRect();
    return {
      x: x * ctm.a + y * ctm.c + ctm.e - r.left,
      y: x * ctm.b + y * ctm.d + ctm.f - r.top,
      scale: Math.hypot(ctm.a, ctm.b) || 1
    };
  };
  EKEditor.prototype.hitEntity = function (clientX, clientY) {
    var p = this.toWorld(clientX, clientY), list = this.state.entities;
    for (var i = list.length - 1; i >= 0; i--) {
      var e = list[i];
      if (Math.abs(p.x - e.x) <= this.entWidth(e) / 2 && Math.abs(p.y - e.y) <= BASE_H / 2) return e;
    }
    return null;
  };

  /* ------------------------------------------------------------------ */
  /* rajzolás                                                            */
  /* ------------------------------------------------------------------ */
  EKEditor.prototype.render = function () {
    if (this.view === "r") { this.renderR(); return; }
    var s = this.state, world = this.world, i;
    clear(world);
    world.setAttribute("transform",
      "translate(" + s.px + "," + s.py + ") scale(" + s.zoom + ")");

    mk("rect", {
      x: -8000, y: -8000, width: 16000, height: 16000,
      fill: "url(#" + this.gridId + ")", "pointer-events": "none"
    }, world);

    for (i = 0; i < s.edges.length; i++) this.drawEdge(s.edges[i]);
    for (i = 0; i < s.entities.length; i++) this.drawEntity(s.entities[i]);

    this.empty.style.display = s.entities.length ? "none" : "flex";
    this.zoomLbl.textContent = Math.round(s.zoom * 100) + "%";
    var extra = s.selected ? " · kijelölve: " +
      ({ entity: "egyed", attr: "attribútum", sub: "alattribútum", edge: "kapcsolat" })[s.selected.kind] : "";
    this.status.textContent = s.entities.length + " egyed · " +
      s.edges.length + " kapcsolat" + extra;
  };

  EKEditor.prototype.drawEdge = function (e) {
    var ends = this.edgeEnds(e), ents = [], i;
    for (i = 0; i < ends.length; i++) {
      var en = this.ent(ends[i].id);
      if (!en) return;                  // hiányos kapcsolat – nem rajzoljuk
      ents.push(en);
    }
    if (ents.length < 2) return;

    var selected = this.isSel("edge", e.id);
    var g = mk("g", { class: "edge" + (selected ? " sel" : "") }, this.world);
    g.addEventListener("pointerdown", function (ev) {
      ev.stopPropagation();
      this.select({ kind: "edge", id: e.id });
    }.bind(this));

    var nary = ents.length > 2;
    var c = this.edgeCenter(e), cx = c.x, cy = c.y;
    var deg = nary ? 0 :
      Math.atan2(ents[1].y - ents[0].y, ents[1].x - ents[0].x) * 180 / Math.PI;

    // ágak: kétágúnál a gyémánt középpontjából, háromágúnál a csúcsokból
    var spokes = [];
    if (nary) {
      // a rombusz négy csúcsa (tengelyre igazított)
      var verts = [
        { x: cx, y: cy - 34, ux: 0, uy: -1 },   // felső
        { x: cx + 34, y: cy, ux: 1, uy: 0 },    // jobb
        { x: cx, y: cy + 34, ux: 0, uy: 1 },    // alsó
        { x: cx - 34, y: cy, ux: -1, uy: 0 }    // bal
      ];
      var dirs = [];
      for (i = 0; i < ents.length; i++) {
        var ddx = ents[i].x - cx, ddy = ents[i].y - cy;
        var dl = Math.hypot(ddx, ddy) || 1;
        dirs.push({ ux: ddx / dl, uy: ddy / dl });
      }
      var pick = this.assignVertices(dirs, verts);
      for (i = 0; i < ents.length; i++) {
        var v = verts[pick[i]];
        var ex = ents[i].x - v.x, ey = ents[i].y - v.y;
        var el = Math.hypot(ex, ey) || 1;
        var vux = ex / el, vuy = ey / el;
        spokes.push({
          end: ends[i], ent: ents[i],
          ux: vux, uy: vuy,
          from: { x: v.x, y: v.y },
          to: this.boxExit(ents[i], -vux, -vuy),
          ang: Math.atan2(vuy, vux)
        });
      }
    } else {
      for (i = 0; i < ents.length; i++) {
        // az irány a gyémánt tényleges helyéből számol – így a párhuzamos
        // (ugyanazokat az entitásokat kötő) kapcsolatok vonalai is külön
        // futnak, metszés nélkül
        var dx = ents[i].x - cx, dy = ents[i].y - cy;
        var len = Math.hypot(dx, dy) || 1;
        var ux = dx / len, uy = dy / len;
        var to = this.boxExit(ents[i], -ux, -uy);
        var reach = Math.min(34, Math.max(0, len - 40));
        spokes.push({
          end: ends[i], ent: ents[i], ux: ux, uy: uy,
          from: { x: cx + ux * reach, y: cy + uy * reach },
          to: to,
          ang: Math.atan2(dy, dx)
        });
      }
    }

    // fő vonalak: a gyémánt csúcsától / belsejétől a dobozok széléig
    for (i = 0; i < spokes.length; i++) {
      mk("line", {
        class: "edge-line", x1: spokes[i].from.x, y1: spokes[i].from.y,
        x2: spokes[i].to.x, y2: spokes[i].to.y
      }, g);
      mk("line", {
        class: "hit", x1: spokes[i].from.x, y1: spokes[i].from.y,
        x2: spokes[i].to.x, y2: spokes[i].to.y,
        "stroke-width": 18, "data-kind": "edge", "data-id": e.id,
        "data-tip": "rel"
      }, g);
    }

    // teljes részvétel: az ág megduplázása a teljes részvételű oldalon
    for (i = 0; i < spokes.length; i++) {
      var sp = spokes[i];
      if (sp.end.part !== "total") continue;
      var back = this.arrowAt(e, i) ? 17 : 0;
      var eB = { x: sp.to.x - sp.ux * back, y: sp.to.y - sp.uy * back };
      var sx = -sp.uy * 6.5, sy = sp.ux * 6.5;
      // a dupla vonal pontosan a gyémánt határától indul
      var exit = nary
        ? { x: sp.from.x + sx, y: sp.from.y + sy }
        : this.diamondEdgeExit(cx, cy, sp.ux, sp.uy, sx, sy, deg);
      if (Math.hypot(eB.x - exit.x, eB.y - exit.y) > 8) {
        mk("line", {
          class: "part-line",
          x1: exit.x, y1: exit.y,
          x2: eB.x + sx, y2: eB.y + sy
        }, g);
      }
    }

    // gyémánt – üres, csak a kapcsolat jelölése; azonosító kapcsolatnál dupla
    mk("polygon", {
      class: "rel-box",
      points: "0,-34 34,0 0,34 -34,0",
      transform: "translate(" + cx + "," + cy + ") rotate(" + deg + ")",
      "data-kind": "edge", "data-id": e.id,
      "data-tip": e.identifying ? "identifying" : (nary ? "nary" : "rel")
    }, g);
    if (e.identifying) {
      mk("polygon", {
        class: "rel-inner",
        points: "0,-25 25,0 0,25 -25,0",
        transform: "translate(" + cx + "," + cy + ") rotate(" + deg + ")"
      }, g);
    }

    // nyilak: a második entitásnál (egyirányú), vagy mindkét entitásnál.
    // Automatikus nyíl nincs – a felhasználó állítja az oldalsávon.
    if (!nary) {
      var amode = this.arrowMode(e);
      if (amode === "to" || amode === "both") this.drawArrow(g, spokes[1]);
      if (amode === "both") this.drawArrow(g, spokes[0]);
    }

    // kapcsolat neve: a gyémánt belsejében, vízszintesen, középre igazítva
    // (mint az entitás neve a téglalapban); hosszú név esetén zsugorodik
    if (e.name) {
      var rt = mk("text", {
        class: "rel-name", x: cx, y: cy
      }, g);
      rt.textContent = e.name;
      this.fitRelName(rt, e.name, !!e.identifying);
    }

    // teljes részvétel: kattintható sáv a dupla vonal fölött
    for (i = 0; i < spokes.length; i++) {
      if (spokes[i].end.part === "total")
        this.drawPartMark(g, spokes[i].to, spokes[i].ux, spokes[i].uy);
    }

    // 1 / N / M jelölés: az ág felezőjén
    for (i = 0; i < spokes.length; i++) {
      var s2 = spokes[i];
      var mid = {
        x: (s2.from.x + s2.to.x) / 2,
        y: (s2.from.y + s2.to.y) / 2
      };
      this.drawCard(g, e, s2.end.key, mid, s2.ang);
    }
  };

  // hány kapcsolat köti össze ugyanazt a két entitást, és ezek közül hányadik.
  // A forward jelzi, hogy az él a "kisebb id → nagyobb id" irányban fut-e;
  // így a fordítottan felvett kapcsolat is ugyanarra a vonalra kerül.
  EKEditor.prototype.pairInfo = function (e) {
    var ends = this.edgeEnds(e);
    if (ends.length !== 2) return null;
    var k1 = ends[0].id, k2 = ends[1].id;
    var lo = k1 < k2 ? k1 : k2, hi = k1 < k2 ? k2 : k1;
    var idx = -1, count = 0, i;
    for (i = 0; i < this.state.edges.length; i++) {
      var o = this.state.edges[i], oe = this.edgeEnds(o);
      if (oe.length !== 2) continue;
      var a1 = oe[0].id, a2 = oe[1].id;
      var a = a1 < a2 ? a1 : a2, b = a1 < a2 ? a2 : a1;
      if (a !== lo || b !== hi) continue;
      if (o.id === e.id) idx = count;
      count++;
    }
    if (count < 2) return null;
    return { idx: idx, count: count, forward: k1 === lo };
  };

  // a kapcsolat gyémántjának középpontja (a rajzolással azonos módon).
  // Ha két kapcsolat ugyanazt a két entitást köti össze, a gyémántok a
  // vonal mentén, egymástól elkülönítve helyezkednek el – így nem fedik
  // egymást, és nem keletkezik plusz metszés sem.
  EKEditor.prototype.edgeCenter = function (e) {
    var ends = this.edgeEnds(e), pts = [], i;
    for (i = 0; i < ends.length; i++) {
      var en = this.ent(ends[i].id);
      if (en) pts.push(en);
    }
    if (!pts.length) return { x: 0, y: 0 };
    var ox = +e.ox || 0, oy = +e.oy || 0;
    if (pts.length === 2) {
      var a = pts[0], b = pts[1];
      var dx = b.x - a.x, dy = b.y - a.y;
      var len = Math.hypot(dx, dy) || 1;
      var ux = dx / len, uy = dy / len;
      var pA = this.boxExit(a, ux, uy), pB = this.boxExit(b, -ux, -uy);
      var mx = (pA.x + pB.x) / 2, my = (pA.y + pB.y) / 2;

      // Párhuzamos kapcsolat (ugyanaz a két entitás): a gyémántok a vonal
      // MENTÉN helyezkednek el, így a két ág egy vonalra esik, és nem
      // keletkezik kereszteződés. Ha a vonal rövid, merőlegesen tolunk.
      var pi = this.pairInfo(e);
      if (pi) {
        var span = Math.hypot(pB.x - pA.x, pB.y - pA.y);
        // a gyémántok a két doboz közti szabad szakaszon, egyenletesen
        // oszlanak el; mindegyik legalább 44 px-re legyen a dobozoktól
        var margin = 44 / span;
        if (span > 120 && margin < 0.4) {
          var tmin = margin, tmax = 1 - margin;
          var t = tmin + (tmax - tmin) * (pi.idx + 0.5) / pi.count;
          if (!pi.forward) t = 1 - t;
          return { x: pA.x + (pB.x - pA.x) * t + ox,
                   y: pA.y + (pB.y - pA.y) * t + oy };
        }
        // nagyon rövid vonal: merőleges eltolás
        var off = (pi.idx - (pi.count - 1) / 2) * 84;
        mx += -uy * off; my += ux * off;
      }
      return { x: mx + ox, y: my + oy };
    }
    var sx = 0, sy = 0;
    for (i = 0; i < pts.length; i++) { sx += pts[i].x; sy += pts[i].y; }
    return { x: sx / pts.length + ox, y: sy / pts.length + oy };
  };

  // háromágú kapcsolat: melyik entitás melyik rombusz-csúcshoz csatlakozzon.
  // A négy csúcsból annyit használunk, amennyi entitás van; a legkisebb
  // szögeltérést adó hozzárendelést választjuk (brute force, max 24 eset).
  EKEditor.prototype.assignVertices = function (dirs, verts) {
    var n = dirs.length, m = verts.length;
    var va = verts.map(function (v) { return Math.atan2(v.uy, v.ux); });
    var ea = dirs.map(function (d) { return Math.atan2(d.uy, d.ux); });
    var best = null, bestCost = Infinity, used = [], pick = [];

    function diff(a, b) {
      var d = Math.abs(a - b) % (Math.PI * 2);
      return d > Math.PI ? Math.PI * 2 - d : d;
    }
    function rec(i, cost) {
      if (cost >= bestCost) return;
      if (i === n) { bestCost = cost; best = pick.slice(); return; }
      for (var v = 0; v < m; v++) {
        if (used[v]) continue;
        used[v] = 1; pick[i] = v;
        rec(i + 1, cost + diff(ea[i], va[v]));
        used[v] = 0;
      }
    }
    rec(0, 0);
    return best || [];
  };

  // a dupla vonal kezdete: hol metszi a megduplázott (eltolt) egyenes a gyémánt élét.
  // A rombuszt forgatással rajzoljuk, ezért lokális koordinátában vizsgálunk.
  EKEditor.prototype.diamondEdgeExit = function (cx, cy, ux, uy, sx, sy, deg) {
    var rad = -deg * Math.PI / 180;
    var cos = Math.cos(rad), sin = Math.sin(rad);
    function inside(px, py) {
      var dx = px - cx, dy = py - cy;
      var lx = dx * cos - dy * sin;
      var ly = dx * sin + dy * cos;
      return Math.abs(lx) / 34 + Math.abs(ly) / 34 <= 1;
    }
    var t = 0;
    for (; t < 90; t += 0.75) {
      if (!inside(cx + ux * t + sx, cy + uy * t + sy)) break;
    }
    return { x: cx + ux * t + sx, y: cy + uy * t + sy };
  };

  // teljes részvétel jelölése: kattintható sáv a dupla vonal fölött
  EKEditor.prototype.drawPartMark = function (g, p, ux, uy) {
    mk("line", {
      class: "hit", x1: p.x, y1: p.y,
      x2: p.x - ux * 18, y2: p.y - uy * 18,
      "stroke-width": 12, "data-tip": "total"
    }, g);
  };

  // A kapcsolat nevének a gyémántba igazítása. A szöveg a rombusz közepén,
  // vízszintesen áll; a beírt körhöz méretezzük, hogy bármilyen állásban
  // (és azonosító kapcsolat belső gyémántjában is) elférjen. Ha hosszú,
  // a betűmérete csökken, végső esetben „…”-ra rövidül.
  EKEditor.prototype.fitRelName = function (t, text, identifying) {
    var R = identifying ? 25 : 34;
    var safe = R / Math.SQRT2 * 0.88;
    var fs = 12, minFs = 7.5;
    function allow(f) {
      var hh = f * 0.66;   // a betű befoglaló magasságának fele (származékkal)
      return 2 * Math.sqrt(Math.max(1, safe * safe - hh * hh));
    }
    function measure() {
      try { return t.getComputedTextLength(); } catch (e) { return 0; }
    }
    function setSize(f) {
      t.style.fontSize = f + "px";
      var len = measure();
      return len || String(t.textContent).length * f * 0.6;
    }
    var len = setSize(fs);
    while (fs > minFs && len > allow(fs)) {
      fs = Math.max(minFs, fs - 0.5);
      len = setSize(fs);
    }
    if (len > allow(fs)) {
      var s = String(text);
      while (s.length > 1) {
        s = s.slice(0, -1);
        t.textContent = s + "…";
        len = measure() || t.textContent.length * fs * 0.6;
        if (len <= allow(fs)) break;
      }
    }
  };

  // a doboz azon pontja, ahol a (ux,uy) irányú félegyenes kilép
  EKEditor.prototype.boxExit = function (ent, ux, uy) {
    var hw = this.entWidth(ent) / 2, hh = BASE_H / 2;
    if (ent.weak) { hw += 5; hh += 5; }   // a dupla téglalap külső vonaláig
    var tx = Math.abs(ux) > 1e-6 ? hw / Math.abs(ux) : Infinity;
    var ty = Math.abs(uy) > 1e-6 ? hh / Math.abs(uy) : Infinity;
    var d = Math.min(tx, ty);
    if (!isFinite(d)) d = hw;
    return { x: ent.x + ux * d, y: ent.y + uy * d };
  };

  // ugyanaz, csak a távolság (a körkörös attribútum-elrendezéshez)
  EKEditor.prototype.boxExitDist = function (ent, ux, uy) {
    var hw = this.entWidth(ent) / 2, hh = BASE_H / 2;
    if (ent.weak) { hw += 5; hh += 5; }
    var tx = Math.abs(ux) > 1e-6 ? hw / Math.abs(ux) : Infinity;
    var ty = Math.abs(uy) > 1e-6 ? hh / Math.abs(uy) : Infinity;
    var d = Math.min(tx, ty);
    return isFinite(d) ? d : hw;
  };

  // teljes részvétel: e.aPart / e.bPart / e.cPart === 'total'
  // (kényelmi segédek; a rajzolás az edgeEnds() part mezőjét használja)
  EKEditor.prototype.isTotal = function (e, end) {
    return (end === "a" ? e.aPart : end === "b" ? e.bPart : e.cPart) === "total";
  };

  EKEditor.prototype.isMany = function (card) {
    return card === "N" || card === "M";
  };

  // a kapcsolat végpontjai: a, b és opcionálisan c (háromágú kapcsolat)
  EKEditor.prototype.edgeEnds = function (e) {
    var out = [];
    var def = { a: "1", b: "N", c: "M" };
    ["a", "b", "c"].forEach(function (k) {
      var id = e[k];
      if (!id) return;
      out.push({
        key: k, id: id,
        card: e[k + "Card"] || def[k],
        part: e[k + "Part"] === "total" ? "total" : "partial"
      });
    });
    return out;
  };

  EKEditor.prototype.isNary = function (e) {
    return !!e.c;
  };

  // Nyíl beállítása: "none" | "to" (a második entitás felé) | "both" (mindkét
  // irányba). Automatikus nyíl nincs – a számosságtól függetlenül a felhasználó
  // állítja. Régi fájlokból érkező logikai érték (true = a második felé) is működik.
  // Háromágú kapcsolatnál nincs kitüntetett irány, ezért ott mindig "none".
  EKEditor.prototype.arrowMode = function (e) {
    if (!e || this.isNary(e)) return "none";
    var a = e.arrow;
    if (a === "both") return "both";
    if (a === true || a === "to" || a === "yes" || a === "one") return "to";
    return "none";
  };

  // van-e nyíl az i-edik ág entitás felőli végén
  EKEditor.prototype.arrowAt = function (e, i) {
    if (this.isNary(e)) return false;
    var m = this.arrowMode(e);
    if (m === "both") return i === 0 || i === 1;
    if (m === "to") return i === 1;
    return false;
  };

  EKEditor.prototype.hasArrow = function (e) {
    return this.arrowMode(e) !== "none";
  };

  // nyílhegy a megadott ág entitás felőli végére (a vonal irányában)
  EKEditor.prototype.drawArrow = function (g, sp) {
    var tip = sp.to;
    var bx = tip.x - sp.ux * 17, by = tip.y - sp.uy * 17;
    var px = -sp.uy * 7, py = sp.ux * 7;
    return mk("polygon", {
      class: "arrow-head",
      points: tip.x + "," + tip.y + " " +
              (bx + px) + "," + (by + py) + " " +
              (bx - px) + "," + (by - py)
    }, g);
  };

  EKEditor.prototype.drawCard = function (g, e, end, p, ang) {
    var nx = -Math.sin(ang), ny = Math.cos(ang);
    if (ny > 0) { nx = -nx; ny = -ny; }
    var key = end + "Card";
    var t = mk("text", {
      class: "card-lbl",
      x: p.x + nx * 16,
      y: p.y + ny * 16,
      "data-kind": "card", "data-id": e.id, "data-end": end,
      "data-tip": "card"
    }, g);
    t.textContent = e[key] || ({ a: "1", b: "N", c: "M" })[end];
    t.addEventListener("pointerdown", function (ev) {
      ev.stopPropagation();
      var i = CARDS.indexOf(e[key] || CARDS[0]);
      e[key] = CARDS[(i + 1) % CARDS.length];
      this.touch();
      this.render();
      this.renderProps();
    }.bind(this));
  };

  EKEditor.prototype.drawEntity = function (ent) {
    var w = this.entWidth(ent), h = BASE_H, lay = this.attrLayout(ent), i;
    var selected = this.isSel("entity", ent.id);

    for (i = 0; i < lay.length; i++) {
      var dx = lay[i].x - ent.x, dy = lay[i].y - ent.y;
      var dl = Math.hypot(dx, dy) || 1;
      var st = this.boxExit(ent, dx / dl, dy / dl);
      // a vonalat az ellipszis széléig húzzuk, ne a közepéig
      var back = ellSupport(lay[i].rx, lay[i].ry, dx / dl, dy / dl);
      mk("line", {
        class: "edge-line",
        x1: st.x, y1: st.y,
        x2: lay[i].x - (dx / dl) * back, y2: lay[i].y - (dy / dl) * back
      }, this.world);
      // összetett attribútum: vonalak a szülőtől az alattribútumokig
      if (lay[i].subs) for (var si0 = 0; si0 < lay[i].subs.length; si0++) {
        var sl0 = lay[i].subs[si0];
        var sx = sl0.x - lay[i].x, sy = sl0.y - lay[i].y;
        var sL = Math.hypot(sx, sy) || 1;
        var sux = sx / sL, suy = sy / sL;
        var sp = ellSupport(lay[i].rx, lay[i].ry, sux, suy);
        var ss = ellSupport(sl0.rx, sl0.ry, sux, suy);
        mk("line", {
          class: "sub-line",
          x1: lay[i].x + sux * sp, y1: lay[i].y + suy * sp,
          x2: sl0.x - sux * ss, y2: sl0.y - suy * ss
        }, this.world);
      }
    }

    for (i = 0; i < ent.attrs.length; i++) {
      var at = ent.attrs[i], p = lay[i];
      var selA = this.isSel("attr", at.id, ent.id);
      var kind = at.kind || "simple";
      var ga = mk("g", {
        class: "attr" + (at.key ? " key" : "") +
               (at.key && ent.weak ? " wkey" : "") +
               (kind !== "simple" ? " " + kind : "") + (selA ? " sel" : ""),
        "data-tip": at.key ? "key" : kind
      }, this.world);
      mk("ellipse", { class: "attr-outer", cx: p.x, cy: p.y, rx: p.rx, ry: p.ry }, ga);
      // csak a többértékű attribútum kap dupla ellipszist
      if (kind === "multi") {
        mk("ellipse", {
          class: "attr-inner", cx: p.x, cy: p.y,
          rx: p.rx - 3.5, ry: p.ry - 3.5
        }, ga);
      }
      mk("text", { x: p.x, y: p.y }, ga).textContent = at.name;
      var ha = mk("ellipse", {
        class: "hit", cx: p.x, cy: p.y, rx: p.rx + 4, ry: p.ry + 4,
        "data-kind": "attr", "data-id": at.id, "data-owner": ent.id
      }, ga);
      (function (attr, owner) {
        ha.addEventListener("pointerdown", function (ev) {
          ev.stopPropagation();
          if (this.isDouble("attr", attr.id)) { this.editAttr(owner, attr); return; }
          this.select({ kind: "attr", id: attr.id, owner: owner.id });
        }.bind(this));
        ha.addEventListener("dblclick", function (ev) {
          ev.stopPropagation();
          this.editAttr(owner, attr);
        }.bind(this));
      }).call(this, at, ent);

      // összetett attribútum alattribútumai
      if (kind === "composite" && lay[i].subs && Array.isArray(at.subs)) {
        for (var sj = 0; sj < at.subs.length; sj++) {
          var sattr = at.subs[sj], spl = lay[i].subs[sj];
          if (!spl) continue;
          var selS = this.isSel("sub", sattr.id, ent.id);
          var gs = mk("g", {
            class: "attr sub" + (selS ? " sel" : ""),
            "data-tip": "sub"
          }, this.world);
          mk("ellipse", {
            class: "attr-outer", cx: spl.x, cy: spl.y, rx: spl.rx, ry: spl.ry
          }, gs);
          mk("text", { x: spl.x, y: spl.y }, gs).textContent = sattr.name;
          var hs = mk("ellipse", {
            class: "hit", cx: spl.x, cy: spl.y, rx: spl.rx + 4, ry: spl.ry + 4,
            "data-kind": "sub", "data-id": sattr.id, "data-owner": ent.id
          }, gs);
          (function (sub, parentAt, owner) {
            hs.addEventListener("pointerdown", function (ev) {
              ev.stopPropagation();
              if (this.isDouble("sub", sub.id)) {
                this.editSub(owner, parentAt, sub); return;
              }
              this.select({ kind: "sub", id: sub.id, owner: owner.id, parent: parentAt.id });
            }.bind(this));
            hs.addEventListener("dblclick", function (ev) {
              ev.stopPropagation();
              this.editSub(owner, parentAt, sub);
            }.bind(this));
          }).call(this, sattr, at, ent);
        }
      }
    }

    var ge = mk("g", {
      class: "ent" + (ent.weak ? " weak" : "") + (selected ? " sel" : ""),
      "data-tip": ent.weak ? "weak" : "entity"
    }, this.world);
    if (ent.weak) {
      mk("rect", {
        class: "ent-outer", x: ent.x - w / 2 - 5, y: ent.y - h / 2 - 5,
        width: w + 10, height: h + 10, rx: 3
      }, ge);
    }
    mk("rect", {
      class: "ent-rect", x: ent.x - w / 2, y: ent.y - h / 2,
      width: w, height: h, rx: 3
    }, ge);
    mk("text", { x: ent.x, y: ent.y }, ge).textContent = ent.name;
    var he = mk("rect", {
      class: "hit", x: ent.x - w / 2, y: ent.y - h / 2, width: w, height: h,
      "data-kind": "entity", "data-id": ent.id
    }, ge);
    he.addEventListener("pointerdown", function (ev) {
      this.startDrag(ev, ent);
    }.bind(this));
    he.addEventListener("dblclick", function (ev) {
      ev.stopPropagation(); this.select({ kind: "entity", id: ent.id }); this.editEntity(ent);
    }.bind(this));

    if (this.state.mode === "link") {
      var handle = mk("circle", {
        class: "link-handle", cx: ent.x, cy: ent.y, r: 9,
        fill: "#7ee787", stroke: "#04212e", "stroke-width": 2
      }, this.world);
      handle.addEventListener("pointerdown", function (ev) {
        ev.stopPropagation(); this.startLink(ent, ev);
      }.bind(this));
    }
  };

  /* ------------------------------------------------------------------ */
  /* interakció                                                          */
  /* ------------------------------------------------------------------ */
  EKEditor.prototype.isDouble = function (kind, id) {
    var vs = this.viewState();
    var now = Date.now(), last = vs.lastTap;
    vs.lastTap = { kind: kind, id: id, t: now };
    return !!last && last.kind === kind && last.id === id && now - last.t < 380;
  };

  EKEditor.prototype.select = function (sel) {
    this.viewState().selected = sel;
    this.renderProps();
    this.render();
  };

  EKEditor.prototype.startDrag = function (ev, ent) {
    if (ev.button !== 0 || this.state.spaceDown) return;
    if (this.state.mode === "link") { this.startLink(ent, ev); return; }
    ev.stopPropagation();
    if (this.isDouble("entity", ent.id)) {
      this.select({ kind: "entity", id: ent.id });
      this.editEntity(ent);
      return;
    }
    this.select({ kind: "entity", id: ent.id });
    var p = this.toWorld(ev.clientX, ev.clientY);
    this.state.drag = {
      kind: "move", ent: ent,
      dx: ent.x - p.x, dy: ent.y - p.y, moved: false
    };
    this.capture(ev);
  };

  EKEditor.prototype.startLink = function (a, ev) {
    if (this.state.spaceDown) return;
    ev.stopPropagation();
    this.select({ kind: "entity", id: a.id });
    this.state.drag = { kind: "link", a: a, x: a.x, y: a.y };
    this.capture(ev);
  };

  EKEditor.prototype.capture = function (ev) {
    try { this.svg.setPointerCapture(ev.pointerId); } catch (err) { /* nem támogatott */ }
  };

  EKEditor.prototype.bindCanvas = function () {
    var self = this;
    function vs() { return self.viewState(); }

    this.svg.addEventListener("pointerdown", function (ev) {
      var s = vs();
      if (self.state.spaceDown || ev.button === 1 || ev.button === 2) {
        s.drag = { kind: "pan", sx: ev.clientX, sy: ev.clientY, px: s.px, py: s.py };
        self.canvas.classList.add("panning");
        ev.preventDefault();
        return;
      }
      if (ev.button === 0 && !ev.target.closest("[data-kind]")) self.select(null);
    });
    this.svg.addEventListener("contextmenu", function (ev) { ev.preventDefault(); });

    this.svg.addEventListener("pointermove", function (ev) {
      var s = vs(), d = s.drag;
      if (!d) return;
      if (d.kind === "move") {
        var p = self.toWorld(ev.clientX, ev.clientY);
        d.ent.x = fmt(p.x + d.dx);
        d.ent.y = fmt(p.y + d.dy);
        d.moved = true;
        self.render();
      } else if (d.kind === "rmove") {
        var pm = self.toWorld(ev.clientX, ev.clientY);
        d.table.x = fmt(pm.x + d.dx);
        d.table.y = fmt(pm.y + d.dy);
        d.moved = true;
        self.render();
      } else if (d.kind === "link") {
        var q = self.toWorld(ev.clientX, ev.clientY);
        d.x = q.x; d.y = q.y;
        self.drawPreview();
      } else if (d.kind === "rlink") {
        var qr = self.toWorld(ev.clientX, ev.clientY);
        d.x = qr.x; d.y = qr.y;
        self.drawPreviewR();
      } else if (d.kind === "pan") {
        s.px = d.px + (ev.clientX - d.sx);
        s.py = d.py + (ev.clientY - d.sy);
        self.render();
      }
    });

    this.svg.addEventListener("pointerup", function (ev) { self.endDrag(ev); });
    this.svg.addEventListener("pointercancel", function (ev) { self.endDrag(ev); });
    window.addEventListener("pointerup", function (ev) { self.endDrag(ev); });
    this.svg.addEventListener("pointerleave", function (ev) {
      var d = self.viewState().drag;
      if (d && (d.kind === "link" || d.kind === "rlink")) self.endDrag(ev);
    });

    this.svg.addEventListener("dblclick", function (ev) {
      if (ev.target.closest("[data-kind]")) return;
      var p = self.toWorld(ev.clientX, ev.clientY);
      if (self.view === "r") self.addTable(p.x, p.y);
      else self.addEntity(p.x, p.y);
    });

    this.svg.addEventListener("wheel", function (ev) {
      var s = vs();
      if (ev.ctrlKey || ev.metaKey) {
        ev.preventDefault();
        var r = self.svg.getBoundingClientRect();
        self.zoomAt(ev.deltaY < 0 ? 1.12 : 1 / 1.12, ev.clientX - r.left, ev.clientY - r.top);
        return;
      }
      ev.preventDefault();
      if (ev.shiftKey) s.px -= ev.deltaY;
      else { s.px -= ev.deltaX; s.py -= ev.deltaY; }
      self.render();
    }, { passive: false });
  };

  EKEditor.prototype.endDrag = function (ev) {
    if (this.view === "r") { this.endDragR(ev); return; }
    var s = this.state, d = s.drag;
    this.canvas.classList.remove("panning");
    if (!d) return;
    if (d.kind === "link") {
      var target = this.hitEntity(ev.clientX, ev.clientY);
      if (target && target.id !== d.a.id) {
        s.edges.push({
          id: this.uid(), a: d.a.id, b: target.id,
          aCard: "1", bCard: "N", name: "",
          aPart: "partial", bPart: "partial",
          arrow: "none"
        });
        this.setMode("select");
      }
      var preview = this.world.querySelector("#ek-preview-" + this.id);
      if (preview && preview.parentNode) preview.parentNode.removeChild(preview);
    }
    if (d.moved) this.touch();
    s.drag = null;
    this.render();
  };

  EKEditor.prototype.drawPreview = function () {
    var d = this.state.drag;
    if (!d || d.kind !== "link") return;
    var old = this.world.querySelector("#ek-preview-" + this.id);
    if (old && old.parentNode) old.parentNode.removeChild(old);
    mk("line", {
      id: "ek-preview-" + this.id,
      x1: d.a.x, y1: d.a.y, x2: d.x, y2: d.y,
      stroke: "#7ee787", "stroke-width": 2,
      "stroke-dasharray": "6 5", "pointer-events": "none"
    }, this.world);
  };

  EKEditor.prototype.hitFieldAt = function (clientX, clientY) {
    var p = this.toWorld(clientX, clientY), list = this.rstate.tables, i, j;
    for (i = list.length - 1; i >= 0; i--) {
      var t = list[i], b = this.tableBox(t);
      if (p.x < b.minX || p.x > b.maxX || p.y < b.minY || p.y > b.maxY) continue;
      var top = t.y + R_HEAD, idx = Math.floor((p.y - top) / R_ROW);
      if (idx < 0 || idx >= t.fields.length) return { table: t, field: null };
      for (j = 0; j < t.fields.length; j++) if (j === idx) return { table: t, field: t.fields[j] };
    }
    return null;
  };

  EKEditor.prototype.endDragR = function (ev) {
    var rs = this.rstate, d = rs.drag;
    this.canvas.classList.remove("panning");
    if (!d) return;
    if (d.kind === "rlink") {
      var ta = d.a, fa = this.rFieldOf(ta, d.aField);
      var hit = this.hitFieldAt(ev.clientX, ev.clientY);
      var target = hit ? hit.table : this.hitTable(ev.clientX, ev.clientY);
      if (target && target.id !== ta.id) {
        var tb = target, fb;
        if (d.fromHeader) {
          fa = this.rDefField(ta, "one", tb) || fa;
          fb = this.rDefField(tb, "many", ta);
        } else {
          fa = fa || this.rDefField(ta, "one", tb);
          fb = (hit && hit.table.id === tb.id && hit.field)
            ? hit.field : this.rDefField(tb, "many", ta);
        }
        if (fa && fb) {
          var aCard = "1", bCard = "\u221e";
          // két PK mező között csak 1 : 1 kapcsolat lehet
          if (fa.pk && fb.pk) { aCard = "1"; bCard = "1"; }
          else if (fa.fk && !fb.fk) { aCard = "\u221e"; bCard = "1"; }
          var dup = null, k;
          for (k = 0; k < rs.edges.length; k++) {
            var o = rs.edges[k];
            if (o.a === ta.id && o.aField === fa.id &&
                o.b === tb.id && o.bField === fb.id) { dup = o; break; }
          }
          if (dup) {
            this.setMode("select");
            this.select({ kind: "redge", id: dup.id });
          } else {
            rs.edges.push({
              id: this.uidR(), a: ta.id, aField: fa.id, b: tb.id, bField: fb.id,
              aCard: aCard, bCard: bCard
            });
            this.touch();
            this.setMode("select");
          }
        } else {
          this.flash("Mindkét táblának kell legalább egy mezője a kapcsolathoz.");
        }
      }
      var preview = this.world.querySelector("#ek-preview-" + this.id);
      if (preview && preview.parentNode) preview.parentNode.removeChild(preview);
    }
    if (d.moved) this.touch();
    rs.drag = null;
    this.render();
  };

  EKEditor.prototype.drawPreviewR = function () {
    var d = this.rstate.drag;
    if (!d || d.kind !== "rlink") return;
    var old = this.world.querySelector("#ek-preview-" + this.id);
    if (old && old.parentNode) old.parentNode.removeChild(old);
    mk("line", {
      id: "ek-preview-" + this.id,
      x1: d.sx, y1: d.sy, x2: d.x, y2: d.y,
      stroke: "#7ee787", "stroke-width": 2,
      "stroke-dasharray": "6 5", "pointer-events": "none"
    }, this.world);
  };

  /* ------------------------------------------------------------------ */
  /* szerkesztés                                                         */
  /* ------------------------------------------------------------------ */
  EKEditor.prototype.openOverlay = function (x, y, w, h, value, done) {
    var p = this.toLocal(x, y);
    var o = this.overlay;
    this.overlayDone = done;
    o.style.display = "block";
    o.style.left = p.x + "px";
    o.style.top = p.y + "px";
    o.style.width = Math.max(70, w * p.scale) + "px";
    o.style.height = Math.max(26, h * p.scale) + "px";
    o.textContent = value;
    o.contentEditable = "true";
    o.focus();
    var range = document.createRange();
    range.selectNodeContents(o);
    var sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  };

  EKEditor.prototype.closeOverlay = function (commit) {
    var o = this.overlay;
    if (o.style.display === "none") return;
    var val = o.textContent, done = this.overlayDone;
    o.style.display = "none";
    o.contentEditable = "false";
    o.textContent = "";
    this.overlayDone = null;
    if (commit && done) done(val);
  };

  EKEditor.prototype.editEntity = function (ent) {
    var w = this.entWidth(ent);
    this.openOverlay(ent.x - w / 2, ent.y - BASE_H / 2, w, BASE_H, ent.name, function (val) {
      ent.name = (val || "").trim() || "Egyed";
      this.touch();
      this.render();
      this.renderProps();
    }.bind(this));
  };

  EKEditor.prototype.editAttr = function (ent, at) {
    var idx = ent.attrs.indexOf(at), lay = this.attrLayout(ent)[idx];
    if (!lay) return;
    this.openOverlay(lay.x - lay.rx, lay.y - lay.ry, lay.rx * 2, lay.ry * 2, at.name, function (val) {
      at.name = (val || "").trim() || "attribútum";
      this.touch();
      this.render();
      this.renderProps();
    }.bind(this));
  };

  EKEditor.prototype.editSub = function (ent, at, sub) {
    var idx = ent.attrs.indexOf(at), lay = this.attrLayout(ent)[idx];
    if (!lay || !lay.subs) return;
    var si = at.subs.indexOf(sub), sl = lay.subs[si];
    if (!sl) return;
    this.openOverlay(sl.x - sl.rx, sl.y - sl.ry, sl.rx * 2, sl.ry * 2, sub.name, function (val) {
      sub.name = (val || "").trim() || "alattribútum";
      this.touch();
      this.render();
      this.renderProps();
    }.bind(this));
  };

  // Egy szakasz metszi-e a (pad-dal kibővített) téglalapot (Liang–Barsky)
  function segHitsBox(s, box, pad) {
    var minX = box.minX - pad, maxX = box.maxX + pad;
    var minY = box.minY - pad, maxY = box.maxY + pad;
    var x1 = s.x1, y1 = s.y1, dx = s.x2 - s.x1, dy = s.y2 - s.y1;
    var t0 = 0, t1 = 1;
    function clip(p, q) {
      if (p === 0) return q >= 0;
      var r = q / p;
      if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
      else { if (r < t0) return false; if (r < t1) t1 = r; }
      return true;
    }
    return clip(-dx, x1 - minX) && clip(dx, maxX - x1) &&
           clip(-dy, y1 - minY) && clip(dy, maxY - y1);
  }

  // Ütközés az új entitás befoglaló doboza és a meglévő elemek között:
  // entitásdobozok (attribútumokkal), gyémántok és a meglévő vonalak.
  EKEditor.prototype.boxHitsObstacles = function (box, obs, gap) {
    var i, b, c, nx, ny;
    for (i = 0; i < obs.boxes.length; i++) {
      b = obs.boxes[i];
      if (box.minX < b.maxX + gap && box.maxX > b.minX - gap &&
          box.minY < b.maxY + gap && box.maxY > b.minY - gap) return true;
    }
    for (i = 0; i < obs.circles.length; i++) {
      c = obs.circles[i];
      nx = Math.max(box.minX, Math.min(c.x, box.maxX));
      ny = Math.max(box.minY, Math.min(c.y, box.maxY));
      if (Math.hypot(c.x - nx, c.y - ny) < c.r + gap) return true;
    }
    for (i = 0; i < obs.segs.length; i++) {
      if (segHitsBox(obs.segs[i], box, gap * 0.6)) return true;
    }
    return false;
  };

  // Szabad hely keresése egy új entitásnak a kért pont (wx, wy) közelében:
  // először a látható vásznon belül próbálunk helyet találni, majd ha ott
  // nincs, a legközelebbi szabad helyet adjuk vissza (inView = false).
  EKEditor.prototype.findFreeSpot = function (e, wx, wy) {
    var self = this, i, gap = 26;
    var obs = { boxes: [], circles: [], segs: this.allSegments() };
    for (i = 0; i < this.state.entities.length; i++) {
      obs.boxes.push(this.nodeBox(this.state.entities[i]));
    }
    for (i = 0; i < this.state.edges.length; i++) {
      var c = this.edgeCenter(this.state.edges[i]);
      obs.circles.push({ x: c.x, y: c.y, r: 38 });
    }
    var r = this.svg.getBoundingClientRect();
    var p1 = this.toWorld(r.left, r.top), p2 = this.toWorld(r.left + r.width, r.top + r.height);
    var view = {
      minX: Math.min(p1.x, p2.x), minY: Math.min(p1.y, p2.y),
      maxX: Math.max(p1.x, p2.x), maxY: Math.max(p1.y, p2.y)
    };
    var margin = 10;

    function test(x, y) {
      e.x = x; e.y = y;
      var box = self.nodeBox(e);
      if (self.boxHitsObstacles(box, obs, gap)) return null;
      var inView = box.minX >= view.minX + margin && box.maxX <= view.maxX - margin &&
                   box.minY >= view.minY + margin && box.maxY <= view.maxY - margin;
      return { x: x, y: y, inView: inView };
    }

    var hit = test(wx, wy);
    if (hit) return hit;

    // a látható terület átlója + a kért pont távolsága a nézettől: ezen túl
    // már nem lehet a nézetbe eső jelölt
    var diag = Math.hypot(view.maxX - view.minX, view.maxY - view.minY);
    var corners = [
      [view.minX, view.minY], [view.maxX, view.minY],
      [view.maxX, view.maxY], [view.minX, view.maxY]
    ];
    var maxR = diag;
    for (i = 0; i < corners.length; i++) {
      maxR = Math.max(maxR, Math.hypot(corners[i][0] - wx, corners[i][1] - wy));
    }
    maxR = Math.min(5000, maxR + 100);

    var bestAny = null, bestIn = null, rad, k, count, ang, x, y, res;
    for (rad = 48; rad <= maxR; rad += 48) {
      count = Math.max(12, Math.round(2 * Math.PI * rad / 48));
      for (k = 0; k < count; k++) {
        ang = -Math.PI / 2 + k * (2 * Math.PI / count);
        x = wx + Math.cos(ang) * rad;
        y = wy + Math.sin(ang) * rad;
        res = test(x, y);
        if (!res) continue;
        if (res.inView) { bestIn = res; break; }
        if (!bestAny) bestAny = res;
      }
      if (bestIn) break;
    }
    if (bestIn) return bestIn;
    if (bestAny) return bestAny;
    e.x = wx; e.y = wy;
    return { x: wx, y: wy, inView: false };
  };

  EKEditor.prototype.addEntity = function (wx, wy) {
    var e = {
      id: this.uid(), name: "Egyed",
      x: fmt(wx === undefined ? 240 : wx),
      y: fmt(wy === undefined ? 180 : wy),
      weak: false,
      attrs: [
        { id: this.uid(), name: "id", key: true, kind: "simple" },
        { id: this.uid(), name: "név", key: false, kind: "simple" }
      ]
    };
    // ne kerüljön rá meglévő elemre; ha a látható vásznon nincs szabad hely,
    // a legközelebbi szabad pontra tesszük, és kicsinyítjük a nézetet
    var spot = this.findFreeSpot(e, e.x, e.y);
    e.x = fmt(spot.x); e.y = fmt(spot.y);
    this.state.entities.push(e);
    this.touch();
    this.select({ kind: "entity", id: e.id });
    if (!spot.inView) this.fit();
    this.editEntity(e);
    return e;
  };

  EKEditor.prototype.addAttrToSelected = function () {
    var s = this.state.selected;
    var ent = s && s.kind === "attr" ? this.ent(s.owner)
            : s && s.kind === "entity" ? this.ent(s.id) : null;
    if (!ent) { this.flash("Előbb jelölj ki egy egyedet."); return; }
    var at = { id: this.uid(), name: "attribútum", key: false, kind: "simple" };
    ent.attrs.push(at);
    this.touch();
    this.select({ kind: "attr", id: at.id, owner: ent.id });
    setTimeout(function () { this.editAttr(ent, at); }.bind(this), 0);
  };

  // a következő alattribútum alapértelmezett neve (alattribútum1, ...)
  EKEditor.prototype.nextSubName = function (at) {
    var used = {}, i;
    for (i = 0; i < (at.subs || []).length; i++) used[at.subs[i].name] = true;
    var n = (at.subs || []).length + 1;
    while (used["alattribútum" + n]) n++;
    return "alattribútum" + n;
  };
  // az attribútum összetetté alakítása és `count` alattribútum hozzáadása
  EKEditor.prototype.addSubs = function (owner, at, count) {
    at.kind = "composite";
    if (!Array.isArray(at.subs)) at.subs = [];
    for (var i = 0; i < count; i++) {
      at.subs.push({ id: this.uid(), name: this.nextSubName(at) });
    }
    return at.subs;
  };
  // "Alattribútum" gomb: elsőre összetetté alakít 2 alattribútummal,
  // utána kattintásonként egy újat ad hozzá
  EKEditor.prototype.addSubToSelected = function () {
    var s = this.state.selected, owner = null, at = null, i;
    if (s && (s.kind === "attr" || s.kind === "sub")) {
      owner = this.ent(s.owner);
      if (owner) {
        var pid = s.kind === "attr" ? s.id : s.parent;
        for (i = 0; i < owner.attrs.length; i++) {
          if (owner.attrs[i].id === pid) { at = owner.attrs[i]; break; }
        }
      }
    }
    if (!owner || !at) { this.flash("Előbb jelölj ki egy attribútumot."); return; }
    var first = at.kind !== "composite" || !Array.isArray(at.subs) || !at.subs.length;
    this.addSubs(owner, at, first ? 2 : 1);
    this.touch();
    this.select({ kind: "attr", id: at.id, owner: owner.id });
  };
  EKEditor.prototype.removeSub = function (ent, at, subId) {
    if (!ent || !at || !Array.isArray(at.subs)) return false;
    var out = at.subs.filter(function (x) { return x.id !== subId; });
    if (out.length === at.subs.length) return false;
    at.subs = out;
    if (!out.length) {
      delete at.subs;
      if (at.kind === "composite") at.kind = "simple";
    }
    return true;
  };

  EKEditor.prototype.deleteSelected = function () {
    if (this.view === "r") { this.deleteSelectedR(); return; }
    var s = this.state.selected, i;
    if (!s) return;
    if (s.kind === "entity") {
      this.state.entities = this.state.entities.filter(function (e) { return e.id !== s.id; });
      // háromágú kapcsolatnál a maradék két ág alkothat tovább kapcsolatot
      this.state.edges.forEach(function (e) { this.removeEnd(e, s.id); }.bind(this));
      this.state.edges = this.state.edges.filter(function (e) {
        return !!e.a && !!e.b;
      });
    } else if (s.kind === "attr") {
      var ent = this.ent(s.owner);
      if (ent) ent.attrs = ent.attrs.filter(function (a) { return a.id !== s.id; });
    } else if (s.kind === "sub") {
      var entS = this.ent(s.owner), atS = null, iS;
      if (entS) for (iS = 0; iS < entS.attrs.length; iS++) {
        if (entS.attrs[iS].id === s.parent) { atS = entS.attrs[iS]; break; }
      }
      this.removeSub(entS, atS, s.id);
    } else if (s.kind === "edge") {
      this.state.edges = this.state.edges.filter(function (e) { return e.id !== s.id; });
    }
    this.touch();
    this.select(null);
  };

  // egy végpont kivétele: a maradék ágak lépnek a helyére (a, b, c sorrend)
  EKEditor.prototype.removeEnd = function (e, id) {
    var keys = ["a", "b", "c"].filter(function (k) { return e[k]; });
    var hit = keys.filter(function (k) { return e[k] !== id; });
    if (hit.length === keys.length) return;      // nem érinti
    var vals = hit.map(function (k) {
      return { id: e[k], card: e[k + "Card"], part: e[k + "Part"] };
    });
    delete e.a; delete e.b; delete e.c;
    delete e.aCard; delete e.bCard; delete e.cCard;
    delete e.aPart; delete e.bPart; delete e.cPart;
    ["a", "b", "c"].forEach(function (k, i) {
      if (!vals[i]) return;
      e[k] = vals[i].id;
      if (vals[i].card) e[k + "Card"] = vals[i].card;
      if (vals[i].part) e[k + "Part"] = vals[i].part;
    });
  };

  // a harmadik ág eltávolítása (a kapcsolat kétágúvá válik)
  EKEditor.prototype.dropThird = function (e) {
    delete e.c; delete e.cCard; delete e.cPart;
  };

  // harmadik entitás hozzákapcsolása a kijelölt kapcsolathoz
  EKEditor.prototype.addThird = function (entId) {
    var s = this.state.selected, e = s && s.kind === "edge" ? this.edge(s.id) : null;
    if (!e || !entId) return;
    if (entId === e.a || entId === e.b) { this.flash("Ez az egyed már része a kapcsolatnak."); return; }
    e.c = entId;
    e.cCard = e.cCard || "M";
    e.cPart = e.cPart === "total" ? "total" : "partial";
    e.arrow = "none";   // háromágú kapcsolatnál nincs nyíl
    this.touch(); this.render(); this.renderProps();
  };

  EKEditor.prototype.setMode = function (mode) {
    this.viewState().mode = mode;
    var btn = this.root.querySelector('[data-act="link"]');
    if (btn) btn.classList.toggle("on", mode === "link");
    this.canvas.classList.toggle("pan", mode === "link");
    this.render();
  };

  /* ------------------------------------------------------------------ */
  /* nézet                                                               */
  /* ------------------------------------------------------------------ */
  EKEditor.prototype.zoomAt = function (factor, cx, cy) {
    var s = this.viewState();
    var r = this.svg.getBoundingClientRect();
    var before = this.toWorld(r.left + cx, r.top + cy);
    s.zoom = clamp(+(s.zoom * factor).toFixed(3), MIN_ZOOM, MAX_ZOOM);
    s.px = cx - before.x * s.zoom;
    s.py = cy - before.y * s.zoom;
    this.render();
  };

  EKEditor.prototype.fit = function () {
    var s = this.viewState();
    var b = this.view === "r" ? this.boundsR() : this.bounds();
    if (!b) { s.zoom = 1; s.px = 0; s.py = 0; this.render(); return; }
    var r = this.svg.getBoundingClientRect(), pad = 48;
    var z = Math.min(
      (r.width - pad * 2) / Math.max(1, b.maxX - b.minX),
      (r.height - pad * 2) / Math.max(1, b.maxY - b.minY),
      1.4
    );
    s.zoom = clamp(+z.toFixed(3), MIN_ZOOM, MAX_ZOOM);
    s.px = r.width / 2 - ((b.minX + b.maxX) / 2) * s.zoom;
    s.py = r.height / 2 - ((b.minY + b.maxY) / 2) * s.zoom;
    this.render();
  };

  EKEditor.prototype.zoomCenter = function (factor) {
    var r = this.svg.getBoundingClientRect();
    this.zoomAt(factor, r.width / 2, r.height / 2);
  };

  /* ------------------------------------------------------------------ */
  /* automatikus elrendezés                                              */
  /* ------------------------------------------------------------------ */
  // Az entitás körüli szükséges hely: a doboz + a körbe rendezett
  // attribútumok legtávolabbi pontja.
  EKEditor.prototype.nodeRadius = function (ent) {
    var r = Math.hypot(this.entWidth(ent) / 2, BASE_H / 2) + 12;
    var lay = this.attrLayout(ent), i, z;
    for (i = 0; i < lay.length; i++) {
      var dx = lay[i].x - ent.x, dy = lay[i].y - ent.y;
      r = Math.max(r, Math.hypot(dx, dy) +
        Math.hypot(lay[i].rx, lay[i].ry) + 8);
      if (lay[i].subs) for (z = 0; z < lay[i].subs.length; z++) {
        var sl = lay[i].subs[z];
        r = Math.max(r, Math.hypot(sl.x - ent.x, sl.y - ent.y) +
          Math.hypot(sl.rx, sl.ry) + 8);
      }
    }
    return r;
  };

  // irányított terület (metszésvizsgálathoz)
  function orient(ax, ay, bx, by, cx, cy) {
    return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  }
  // két szakasz valódi metszése – a közös végpontokat / érintést nem számoljuk
  function segCross(a, b) {
    var d1 = orient(b.x1, b.y1, b.x2, b.y2, a.x1, a.y1);
    var d2 = orient(b.x1, b.y1, b.x2, b.y2, a.x2, a.y2);
    var d3 = orient(a.x1, a.y1, a.x2, a.y2, b.x1, b.y1);
    var d4 = orient(a.x1, a.y1, a.x2, a.y2, b.x2, b.y2);
    return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) &&
           ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
  }

  // A kapcsolatvonalak tényleges szakaszai (pontosan úgy, ahogy rajzolódnak).
  EKEditor.prototype.edgeSegments = function () {
    var out = [], i, j;
    for (i = 0; i < this.state.edges.length; i++) {
      var e = this.state.edges[i], ends = this.edgeEnds(e), ents = [];
      for (j = 0; j < ends.length; j++) {
        var en = this.ent(ends[j].id);
        if (!en) break;
        ents.push(en);
      }
      if (ents.length < 2) continue;
      var c = this.edgeCenter(e), cx = c.x, cy = c.y;
      if (ents.length > 2) {
        var verts = [
          { x: cx, y: cy - 34 },
          { x: cx + 34, y: cy },
          { x: cx, y: cy + 34 },
          { x: cx - 34, y: cy }
        ];
        var dirs = [];
        for (j = 0; j < ents.length; j++) {
          var ddx = ents[j].x - cx, ddy = ents[j].y - cy;
          var dl = Math.hypot(ddx, ddy) || 1;
          dirs.push({ ux: ddx / dl, uy: ddy / dl });
        }
        var pick = this.assignVertices(dirs, verts);
        for (j = 0; j < ents.length; j++) {
          var v = verts[pick[j]];
          var ex = ents[j].x - v.x, ey = ents[j].y - v.y;
          var el = Math.hypot(ex, ey) || 1;
          var to = this.boxExit(ents[j], -ex / el, -ey / el);
          out.push({ edge: i, x1: v.x, y1: v.y, x2: to.x, y2: to.y });
        }
      } else {
        for (j = 0; j < ents.length; j++) {
          var dx = ents[j].x - cx, dy = ents[j].y - cy;
          var len = Math.hypot(dx, dy) || 1;
          var ux = dx / len, uy = dy / len;
          var t2 = this.boxExit(ents[j], -ux, -uy);
          var reach = Math.min(34, Math.max(0, len - 40));
          out.push({
            edge: i, x1: cx + ux * reach, y1: cy + uy * reach,
            x2: t2.x, y2: t2.y
          });
        }
      }
    }
    return out;
  };

  // Minden vonal a vásznon: kapcsolatvonalak + attribútum-vonalak.
  // A metszésvizsgálat ezeken fut, mert a valódi ábrán mindegyik látszik.
  EKEditor.prototype.allSegments = function () {
    var out = this.edgeSegments(), i, j, lay;
    for (i = 0; i < this.state.entities.length; i++) {
      var e = this.state.entities[i];
      lay = this.attrLayout(e);
      for (j = 0; j < lay.length; j++) {
        var dx = lay[j].x - e.x, dy = lay[j].y - e.y;
        var L = Math.hypot(dx, dy) || 1;
        var ux = dx / L, uy = dy / L;
        var st = this.boxExit(e, ux, uy);
        var D = Math.hypot(lay[j].x - st.x, lay[j].y - st.y);
        var sup = ellSupport(lay[j].rx, lay[j].ry, ux, uy);
        var end = Math.max(1, D - sup);
        out.push({
          owner: e.id, attr: true,
          x1: st.x, y1: st.y,
          x2: st.x + ux * end, y2: st.y + uy * end
        });
        if (lay[j].subs) for (var z = 0; z < lay[j].subs.length; z++) {
          var sl = lay[j].subs[z];
          var sx = sl.x - lay[j].x, sy = sl.y - lay[j].y;
          var sL = Math.hypot(sx, sy) || 1;
          var sux = sx / sL, suy = sy / sL;
          var sp = ellSupport(lay[j].rx, lay[j].ry, sux, suy);
          var ss = ellSupport(sl.rx, sl.ry, sux, suy);
          out.push({
            owner: e.id, attr: true, sub: true,
            x1: lay[j].x + sux * sp, y1: lay[j].y + suy * sp,
            x2: sl.x - sux * ss, y2: sl.y - suy * ss
          });
        }
      }
    }
    return out;
  };

  // A teljes ábra arányos, átfedés- és metszésmentes elrendezése.
  // Több jelölt elrendezést készítünk (erő-alapú és körre helyezett),
  // mindegyiket ütközés-mentesítjük, majd a legjobb mérőszámút tartjuk meg
  // (elsődleges szempont: minél kevesebb vonalmetszés).
  EKEditor.prototype.arrange = function () {
    var s = this.state, ents = s.entities, n = ents.length, i, j;
    if (!n) return;
    var self = this;
    var R = ents.map(function (e) { return self.nodeRadius(e); });

    // a gyémántok korábbi eltolása ne öröklődjön
    for (i = 0; i < s.edges.length; i++) { s.edges[i].ox = 0; s.edges[i].oy = 0; }

    // kapcsolatok: ágankénti párok (a sorrend-optimalizáláshoz)
    var links = [], seen = {};
    for (i = 0; i < s.edges.length; i++) {
      var ends = this.edgeEnds(s.edges[i]), idx = [];
      for (j = 0; j < ends.length; j++) {
        var ix = ents.indexOf(this.ent(ends[j].id));
        if (ix >= 0) idx.push(ix);
      }
      if (idx.length < 2) continue;
      for (j = 0; j < idx.length; j++) {
        for (var k = j + 1; k < idx.length; k++) {
          var key = Math.min(idx[j], idx[k]) + "-" + Math.max(idx[j], idx[k]);
          if (seen[key]) continue;
          seen[key] = 1;
          links.push([idx[j], idx[k]]);
        }
      }
    }

    var origin = { x: ents[0].x, y: ents[0].y };
    var candidates = [];

    // 1–2 entitásnál nincs értelme körre/erőre rendezni: egyszerű,
    // vízszintes, arányos elhelyezés a legjobb
    if (n <= 2) {
      var gapX = n === 2 ? R[0] + R[1] + 90 : 0;
      var flat = [];
      for (i = 0; i < n; i++) {
        flat.push({ x: (i - (n - 1) / 2) * gapX, y: 0 });
      }
      for (i = 0; i < n; i++) {
        ents[i].x = Math.round(flat[i].x / 10) * 10;
        ents[i].y = Math.round(flat[i].y / 10) * 10;
      }
      this.separateNodes();
      this.touch(); this.render(); this.fit();
      this.flash("Kész: az ábra arányosan elrendezve.");
      return;
    }

    /* ---------- A) erő-alapú elrendezés ------------------------------- */
    candidates.push(this.layoutForce(R, links));

    /* ---------- B) körre helyezés, optimalizált sorrenddel ------------ */
    candidates.push(this.layoutCircle(R, links, 0));
    candidates.push(this.layoutCircle(R, links, 1));
    candidates.push(this.layoutCircle(R, links, 2));

    /* ---------- C) csillag: a legnagyobb fokszámú entitás középen ----- */
    candidates.push(this.layoutStar(R, links, 0));
    candidates.push(this.layoutStar(R, links, 1));
    candidates.push(this.layoutStar(R, links, 2));

    /* ---------- választás: legkevesebb metszés, átfedésmentes -------- */
    var self2 = this;
    function snapshot() {
      return ents.map(function (e) { return { x: e.x, y: e.y }; });
    }
    function restore(snap) {
      for (var q = 0; q < n; q++) { ents[q].x = snap[q].x; ents[q].y = snap[q].y; }
    }
    function scoreNow() { return self2.layoutScore(); }
    function better(a, b) {
      if (!b) return true;
      // az átfedésmentesség elsődleges: csak azonos átfedés-osztályon belül
      // számít a metszésszám
      var oa = Math.round(a.overlap / 40), ob = Math.round(b.overlap / 40);
      if (oa !== ob) return oa < ob;
      if (a.cross !== b.cross) return a.cross < b.cross;
      return a.cost < b.cost;
    }

    var bestPos = null, bestScore = null;
    for (var ci = 0; ci < candidates.length; ci++) {
      var pos = candidates[ci];
      if (!pos || pos.length !== n) continue;
      for (i = 0; i < s.edges.length; i++) { s.edges[i].ox = 0; s.edges[i].oy = 0; }
      for (i = 0; i < n; i++) {
        ents[i].x = Math.round(pos[i].x / 10) * 10;
        ents[i].y = Math.round(pos[i].y / 10) * 10;
      }
      this.separateNodes();
      var sc = scoreNow();
      if (better(sc, bestScore)) {
        bestScore = sc;
        bestPos = snapshot();
      }
    }
    if (bestPos) restore(bestPos);

    /* ---------- finomítás: pozíciócsere + lokális keresés ------------- */
    var cur = { x: 0, y: 0 }, best = bestScore || scoreNow();
    for (var pass = 0; pass < 4; pass++) {
      var improved = false;

      // 1) két entitás helyének felcserélése, ha kevesebb lesz a metszés
      for (i = 0; i < n; i++) {
        for (j = i + 1; j < n; j++) {
          var xi = ents[i].x, yi = ents[i].y;
          ents[i].x = ents[j].x; ents[i].y = ents[j].y;
          ents[j].x = xi; ents[j].y = yi;
          var t = scoreNow();
          if (better(t, best)) { best = t; improved = true; }
          else {
            xi = ents[i].x; yi = ents[i].y;
            ents[i].x = ents[j].x; ents[i].y = ents[j].y;
            ents[j].x = xi; ents[j].y = yi;
          }
        }
      }

      // 2) kis elmozdítás minden irányban
      var steps = [40, 20, 10], dirs = [];
      for (i = 0; i < 8; i++) dirs.push(i * Math.PI / 4);
      for (i = 0; i < n; i++) {
        var ox0 = ents[i].x, oy0 = ents[i].y, found = false;
        for (var di = 0; di < dirs.length && !found; di++) {
          for (var si = 0; si < steps.length && !found; si++) {
            ents[i].x = ox0 + Math.round(Math.cos(dirs[di]) * steps[si]);
            ents[i].y = oy0 + Math.round(Math.sin(dirs[di]) * steps[si]);
            var tt = scoreNow();
            if (better(tt, best)) { best = tt; improved = true; found = true; }
          }
        }
        if (!found) { ents[i].x = ox0; ents[i].y = oy0; }
      }

      // 3) ütközésmentesítés, majd csak akkor tartjuk meg, ha nem ront
      var before = snapshot(), beforeScore = best;
      this.separateNodes();
      var after = scoreNow();
      if (after.cross > beforeScore.cross) {
        restore(before);
        // próbáljunk finomabban: csak a szükséges elmozdítást
        this.separateNodes();
      } else {
        best = after;
      }
      if (after.cross > beforeScore.cross && pass > 0) break;
      if (!improved) break;
    }

    // utolsó ellenőrzés: ha maradt átfedés, mindenképp válasszuk szét
    if (scoreNow().overlap > 0.5) this.separateNodes();

    this.touch();
    this.render();
    this.fit();
    this.flash("Kész: az ábra arányosan elrendezve.");
  };

  // Erő-alapú jelölt: a kapcsolatok összehúzzák, a sugarak szétnyomják.
  EKEditor.prototype.layoutForce = function (R, links) {
    var ents = this.state.entities, n = ents.length, i, j;
    var pos = [], GA = Math.PI * (3 - Math.sqrt(5)), big = 0;
    for (i = 0; i < n; i++) big = Math.max(big, R[i]);
    big = Math.max(150, big * 1.2);
    for (i = 0; i < n; i++) {
      var a0 = i * GA, rr = big * Math.sqrt(i + 0.55) * 1.5;
      pos.push({ x: Math.cos(a0) * rr, y: Math.sin(a0) * rr });
    }
    var pad = 34, margin = 152;
    function relax(steps, pull) {
      for (var st = 0; st < steps; st++) {
        for (i = 0; i < n; i++) {
          for (j = i + 1; j < n; j++) {
            var dx = pos[j].x - pos[i].x, dy = pos[j].y - pos[i].y;
            var d = Math.hypot(dx, dy);
            if (d < 1e-4) { dx = 1; dy = 0.3; d = 1.04; }
            var need = R[i] + R[j] + pad;
            if (d < need) {
              var f = (need - d) / d * 0.5;
              pos[i].x -= dx * f; pos[i].y -= dy * f;
              pos[j].x += dx * f; pos[j].y += dy * f;
            }
          }
        }
        for (i = 0; i < links.length; i++) {
          var ia = links[i][0], ib = links[i][1];
          var vx = pos[ib].x - pos[ia].x, vy = pos[ib].y - pos[ia].y;
          var ld = Math.hypot(vx, vy) || 1;
          var want = R[ia] + R[ib] + margin;
          var g = (ld - want) * pull / ld;
          pos[ia].x += vx * g; pos[ia].y += vy * g;
          pos[ib].x -= vx * g; pos[ib].y -= vy * g;
        }
        var sx = 0, sy = 0;
        for (i = 0; i < n; i++) { sx += pos[i].x; sy += pos[i].y; }
        sx /= n; sy /= n;
        for (i = 0; i < n; i++) { pos[i].x -= sx; pos[i].y -= sy; }
      }
    }
    relax(260, 0.09);
    relax(120, 0.03);
    return pos;
  };

  // Csillag-elrendezés: a legnagyobb fokszámú entitás a középpontba kerül,
  // a szomszédai körülötte, a többiek a külső gyűrűn. Ez a tipikus EK-alak
  // (központi "törzs" + köré csoportosuló entitások) esetén sok metszést
  // megszüntet.
  EKEditor.prototype.layoutStar = function (R, links, variant) {
    var ents = this.state.entities, n = ents.length, i, j;
    if (n < 3) return null;

    var deg = [], adj = [];
    for (i = 0; i < n; i++) { deg.push(0); adj.push([]); }
    for (i = 0; i < links.length; i++) {
      adj[links[i][0]].push(links[i][1]);
      adj[links[i][1]].push(links[i][0]);
      deg[links[i][0]]++; deg[links[i][1]]++;
    }
    // a legnagyobb fokszámúak közül választunk (variánsonként másikat)
    var byDeg = [];
    for (i = 0; i < n; i++) byDeg.push(i);
    byDeg.sort(function (a, b) { return deg[b] - deg[a]; });
    var center = byDeg[variant % Math.min(3, n)];

    // BFS-szintek a középponttól
    var level = [], queue = [center], seen = [];
    for (i = 0; i < n; i++) level.push(-1);
    level[center] = 0; seen[center] = 1;
    while (queue.length) {
      var cur = queue.shift();
      var nb = adj[cur].slice().sort(function (a, b) { return deg[b] - deg[a]; });
      for (i = 0; i < nb.length; i++) {
        if (seen[nb[i]]) continue;
        seen[nb[i]] = 1; level[nb[i]] = level[cur] + 1; queue.push(nb[i]);
      }
    }
    for (i = 0; i < n; i++) if (level[i] < 0) level[i] = 1;

    var rings = [];
    for (i = 0; i < n; i++) {
      if (!rings[level[i]]) rings[level[i]] = [];
      rings[level[i]].push(i);
    }

    // gyűrűk sugara: az előző gyűrű + a legnagyobb elemek
    var pos = [], prevR = 0;
    for (var L = 0; L < rings.length; L++) {
      var ring = rings[L];
      if (!ring) continue;
      var maxR = 0;
      for (j = 0; j < ring.length; j++) maxR = Math.max(maxR, R[ring[j]]);
      if (L === 0) {
        for (j = 0; j < ring.length; j++) pos[ring[j]] = { x: 0, y: 0 };
        prevR = maxR;
        continue;
      }
      var count = ring.length;
      // ekkora sugaron férnek el egymás mellett
      var need = count === 1 ? 0 : (2 * maxR + 70) / (2 * Math.sin(Math.PI / count));
      var radius = Math.max(prevR + maxR + 130, need, 170);
      for (j = 0; j < count; j++) {
        var ang = -Math.PI / 2 + j * (2 * Math.PI / count) + variant * 0.3;
        pos[ring[j]] = { x: Math.cos(ang) * radius, y: Math.sin(ang) * radius };
      }
      prevR = radius + maxR;
    }
    for (i = 0; i < n; i++) if (!pos[i]) pos[i] = { x: 0, y: 0 };
    return pos;
  };

  // Körre helyezett jelölt. A sorrendet szélességi bejárás adja, majd
  // 2-opt csiszolás csökkenti a húrok metszését. A variant a kezdőszöget
  // és a sugarat hangolja.
  EKEditor.prototype.layoutCircle = function (R, links, variant) {
    var ents = this.state.entities, n = ents.length, i, j;
    if (n < 2) return null;
    var pad = 38;

    var adj = [], deg = [];
    for (i = 0; i < n; i++) { adj.push([]); deg.push(0); }
    for (i = 0; i < links.length; i++) {
      adj[links[i][0]].push(links[i][1]);
      adj[links[i][1]].push(links[i][0]);
      deg[links[i][0]]++; deg[links[i][1]]++;
    }
    var start = variant % n;
    if (variant === 0) {
      start = 0;
      for (i = 1; i < n; i++) if (deg[i] > deg[start]) start = i;
    }
    var order = [start], used = [], queue = [start];
    used[start] = 1;
    while (queue.length) {
      var cur = queue.shift();
      var nb = adj[cur].slice().sort(function (a, b) { return deg[b] - deg[a]; });
      for (i = 0; i < nb.length; i++) {
        if (used[nb[i]]) continue;
        used[nb[i]] = 1; order.push(nb[i]); queue.push(nb[i]);
      }
    }
    for (i = 0; i < n; i++) if (!used[i]) order.push(i);

    var slot = [];
    for (i = 0; i < n; i++) slot[order[i]] = i;

    function chordCross(a1, a2, b1, b2) {
      var a = Math.min(a1, a2), b = Math.max(a1, a2);
      var c = Math.min(b1, b2), d = Math.max(b1, b2);
      if (a === c || b === d || a === d || b === c) return false;
      return (a < c && c < b && b < d) || (c < a && a < d && d < b);
    }
    function orderCross() {
      var c = 0, p, q;
      for (p = 0; p < links.length; p++) {
        for (q = p + 1; q < links.length; q++) {
          if (chordCross(slot[links[p][0]], slot[links[p][1]],
                         slot[links[q][0]], slot[links[q][1]])) c++;
        }
      }
      return c;
    }

    var bestCross = orderCross(), improved = true, guard = 0;
    while (improved && guard++ < 60) {
      improved = false;
      for (var a1 = 0; a1 < n - 2; a1++) {
        for (var b1 = a1 + 1; b1 < n - 1; b1++) {
          var seg = order.slice(a1, b1 + 1).reverse();
          for (i = 0; i < seg.length; i++) order[a1 + i] = seg[i];
          for (i = 0; i < n; i++) slot[order[i]] = i;
          var cr = orderCross();
          if (cr < bestCross) { bestCross = cr; improved = true; }
          else {
            seg = order.slice(a1, b1 + 1).reverse();
            for (i = 0; i < seg.length; i++) order[a1 + i] = seg[i];
            for (i = 0; i < n; i++) slot[order[i]] = i;
          }
        }
      }
    }

    var circ = 0;
    for (i = 0; i < n; i++) {
      var nx = order[(i + 1) % n];
      circ = Math.max(circ, (R[order[i]] + R[nx] + pad) * (n / (2 * Math.PI)));
    }
    var maxR = 0;
    for (i = 0; i < n; i++) maxR = Math.max(maxR, R[i]);
    var mult = [1, 1.25, 0.85][variant] || 1;
    var radius = Math.max(circ, maxR * 1.15, 150) * mult;

    var pos = [];
    var phase = [-Math.PI / 2, 0, -Math.PI / 2 + 0.4][variant] || -Math.PI / 2;
    for (i = 0; i < n; i++) {
      var ang = phase + slot[i] * (2 * Math.PI / n);
      pos.push({ x: Math.cos(ang) * radius, y: Math.sin(ang) * radius });
    }
    return pos;
  };

  // Az elrendezés minőségmérője: vonalmetszés, elemátfedés, vonalhossz.
  // A dobozokat kívülről kapja, mert mozgatáskor csak egy változik.
  EKEditor.prototype.layoutScore = function (boxes) {
    var segs = this.allSegments(), i, j, cross = 0, len = 0;
    for (i = 0; i < segs.length; i++) {
      len += Math.hypot(segs[i].x2 - segs[i].x1, segs[i].y2 - segs[i].y1);
      for (j = i + 1; j < segs.length; j++) {
        // ugyanazon kapcsolat ágai, illetve egy entitás saját attribútum-vonalai
        if (segs[i].edge !== undefined && segs[i].edge === segs[j].edge) continue;
        if (segs[i].attr && segs[j].attr && segs[i].owner === segs[j].owner) continue;
        if (segCross(segs[i], segs[j])) cross++;
      }
    }
    var ov = 0, boxes2 = boxes || this.state.entities.map(this.nodeBox, this);
    for (i = 0; i < boxes2.length; i++) {
      for (j = i + 1; j < boxes2.length; j++) {
        var ox = Math.min(boxes2[i].maxX, boxes2[j].maxX) -
                 Math.max(boxes2[i].minX, boxes2[j].minX);
        var oy = Math.min(boxes2[i].maxY, boxes2[j].maxY) -
                 Math.max(boxes2[i].minY, boxes2[j].minY);
        if (ox > -10 && oy > -10) {
          ov += Math.max(0, ox + 10) + Math.max(0, oy + 10);
        }
      }
    }

    // gyémántok: egymással és az entitás-dobozokkal való átfedés
    var rels = [], q, w, R2 = 34;
    for (i = 0; i < this.state.edges.length; i++) {
      var ed = this.state.edges[i], endsE = this.edgeEnds(ed), ok = true;
      for (q = 0; q < endsE.length; q++) if (!this.ent(endsE[q].id)) ok = false;
      if (ok && endsE.length >= 2) rels.push(this.edgeCenter(ed));
    }
    for (q = 0; q < rels.length; q++) {
      for (w = q + 1; w < rels.length; w++) {
        var ddx = Math.abs(rels[q].x - rels[w].x), ddy = Math.abs(rels[q].y - rels[w].y);
        if (ddx < R2 * 2 && ddy < R2 * 2) {
          ov += (R2 * 2 - ddx) + (R2 * 2 - ddy);
        }
      }
      for (w = 0; w < boxes2.length; w++) {
        var bx = Math.min(rels[q].x + R2, boxes2[w].maxX) - Math.max(rels[q].x - R2, boxes2[w].minX);
        var by = Math.min(rels[q].y + R2, boxes2[w].maxY) - Math.max(rels[q].y - R2, boxes2[w].minY);
        if (bx > 0 && by > 0) ov += bx + by;
      }
    }

    return { cross: cross, overlap: ov, len: len,
             cost: cross * 1e6 + ov * 2e4 + len };
  };

  // Az entitás tényleges befoglaló doboza: a téglalap + a körbe rendezett
  // attribútum-ellipszisek. (Az elrendezés utáni ütközésvizsgálathoz.)
  EKEditor.prototype.nodeBox = function (ent) {
    var w = this.entWidth(ent) / 2, h = BASE_H / 2 + (ent.weak ? 5 : 0);
    var box = {
      minX: ent.x - w, maxX: ent.x + w,
      minY: ent.y - h, maxY: ent.y + h
    };
    var lay = this.attrLayout(ent), i, z;
    for (i = 0; i < lay.length; i++) {
      box.minX = Math.min(box.minX, lay[i].x - lay[i].rx);
      box.maxX = Math.max(box.maxX, lay[i].x + lay[i].rx);
      box.minY = Math.min(box.minY, lay[i].y - lay[i].ry);
      box.maxY = Math.max(box.maxY, lay[i].y + lay[i].ry);
      if (lay[i].subs) for (z = 0; z < lay[i].subs.length; z++) {
        var sl = lay[i].subs[z];
        box.minX = Math.min(box.minX, sl.x - sl.rx);
        box.maxX = Math.max(box.maxX, sl.x + sl.rx);
        box.minY = Math.min(box.minY, sl.y - sl.ry);
        box.maxY = Math.max(box.maxY, sl.y + sl.ry);
      }
    }
    return box;
  };

  // Ütköző elemek szétválasztása a tényleges geometria alapján.
  //  - entitás–entitás: a kisebb elmozdítással járó tengelyen, mindkettőt tolva
  //  - entitás–gyémánt: a gyémánt rögzített, az entitás csúszik el
  //  - gyémánt–gyémánt: a gyémánt kap oldalirányú eltolást (e.ox / e.oy)
  EKEditor.prototype.separateNodes = function () {
    var s = this.state, ents = s.entities, n = ents.length;
    if (n < 1) return;
    var gap = 16, i, j, round;
    var self = this;

    var relR = 38, rels;

    function overlap(A, B) {
      var ox = Math.min(A.maxX, B.maxX) - Math.max(A.minX, B.minX);
      var oy = Math.min(A.maxY, B.maxY) - Math.max(A.minY, B.minY);
      return (ox > -gap && oy > -gap) ? { ox: ox, oy: oy } : null;
    }

    function diamondBox(r) {
      return { minX: r.x - relR, maxX: r.x + relR,
               minY: r.y - relR, maxY: r.y + relR };
    }

    // gyémántok a jelenlegi eltolásokkal
    function collectRels() {
      var out = [];
      for (var q = 0; q < s.edges.length; q++) {
        var ed = s.edges[q], ends = self.edgeEnds(ed), ok = true;
        for (var w = 0; w < ends.length; w++) if (!self.ent(ends[w].id)) ok = false;
        if (ok && ends.length >= 2) out.push({ edge: ed, c: self.edgeCenter(ed) });
      }
      return out;
    }

    // A párhuzamos kapcsolatok gyémántjait az edgeCenter() már szétválasztja
    // a vonal mentén. Ha két *különböző* entitáspár gyémántja csúszik
    // egymásra, az eltolás a vonal MENTÉN történik – így a vonal iránya
    // nem változik, nem keletkezik új metszés.
    function separateDiamonds() {
      var list = collectRels(), changed = false, q, w;
      for (var rr = 0; rr < 16; rr++) {
        var any = false;
        for (q = 0; q < list.length; q++) {
          for (w = q + 1; w < list.length; w++) {
            var A = diamondBox(list[q].c), B = diamondBox(list[w].c);
            var ov = overlap(A, B);
            if (!ov) continue;

            // az eltolás iránya: az első kapcsolat vonalának iránya
            var endsQ = self.edgeEnds(list[q].edge), e0 = self.ent(endsQ[0].id);
            var e1 = endsQ.length > 1 ? self.ent(endsQ[1].id) : null;
            var dxl = 1, dyl = 0;
            if (e0 && e1) { dxl = e1.x - e0.x; dyl = e1.y - e0.y; }
            var dl = Math.hypot(dxl, dyl) || 1;
            dxl /= dl; dyl /= dl;

            // a két gyémánt vetülete a vonalra: ez adja az irányt
            var proj = (list[q].c.x - list[w].c.x) * dxl +
                       (list[q].c.y - list[w].c.y) * dyl;
            var sgn = proj >= 0 ? 1 : -1;
            var needX = ov.ox + gap, needY = ov.oy + gap;
            var ax = Math.abs(dxl), ay = Math.abs(dyl);
            var step = Math.max(
              ax > 1e-6 ? needX / (2 * ax) : 0,
              ay > 1e-6 ? needY / (2 * ay) : 0
            ) + 0.5;
            var ex = sgn * dxl * step, ey = sgn * dyl * step;
            list[q].edge.ox = (+list[q].edge.ox || 0) + ex;
            list[q].edge.oy = (+list[q].edge.oy || 0) + ey;
            list[w].edge.ox = (+list[w].edge.ox || 0) - ex;
            list[w].edge.oy = (+list[w].edge.oy || 0) - ey;
            list[q].c = self.edgeCenter(list[q].edge);
            list[w].c = self.edgeCenter(list[w].edge);
            any = changed = true;
          }
        }
        if (!any) break;
      }
      return changed;
    }

    for (round = 0; round < 200; round++) {
      var moved = false;
      var boxes = ents.map(this.nodeBox, this);

      // a gyémántok minden körben az aktuális pozíciókból számolódnak
      rels = collectRels();

      // entitás–entitás
      for (i = 0; i < n; i++) {
        for (j = i + 1; j < n; j++) {
          var ov = overlap(boxes[i], boxes[j]);
          if (!ov) continue;
          var dx = ((boxes[i].minX + boxes[i].maxX) - (boxes[j].minX + boxes[j].maxX)) / 2;
          var dy = ((boxes[i].minY + boxes[i].maxY) - (boxes[j].minY + boxes[j].maxY)) / 2;
          var needX = ov.ox + gap, needY = ov.oy + gap, ex, ey;
          if (needX <= needY) { ex = (dx >= 0 ? 1 : -1) * (needX / 2 + 0.5); ey = 0; }
          else { ex = 0; ey = (dy >= 0 ? 1 : -1) * (needY / 2 + 0.5); }
          ents[i].x += ex; ents[i].y += ey;
          ents[j].x -= ex; ents[j].y -= ey;
          moved = true;
        }
      }

      // entitás–gyémánt (a gyémánt fix)
      for (i = 0; i < n; i++) {
        for (j = 0; j < rels.length; j++) {
          var r = rels[j].c;
          var ovr = overlap(boxes[i], diamondBox(r));
          if (!ovr) continue;
          var ddx = ((boxes[i].minX + boxes[i].maxX) / 2) - r.x;
          var ddy = ((boxes[i].minY + boxes[i].maxY) / 2) - r.y;
          var nx = ovr.ox + gap, ny = ovr.oy + gap;
          if (nx <= ny) ents[i].x += (ddx >= 0 ? 1 : -1) * (nx + 1);
          else ents[i].y += (ddy >= 0 ? 1 : -1) * (ny + 1);
          moved = true;
        }
      }

      if (separateDiamonds()) moved = true;

      if (!moved) break;
      boxes = ents.map(this.nodeBox, this);
    }
  };

  /* ------------------------------------------------------------------ */
  /* mentés                                                              */
  /* ------------------------------------------------------------------ */
  EKEditor.prototype.serialize = function () {
    var s = this.state, i;
    // az elrendezés belső segédmezőit (ox/oy) nem visszük a JSON-ba
    var edges = s.edges.map(function (e) {
      var o = {}, k;
      for (k in e) if (Object.prototype.hasOwnProperty.call(e, k) &&
                        k !== "ox" && k !== "oy") o[k] = e[k];
      return o;
    });
    return {
      version: 4,
      entities: s.entities,
      edges: edges,
      nextId: s.nextId
    };
  };

  // exportált JSON: mindig világos témát jelöl (feladatlapba illesztéshez)
  EKEditor.prototype.toJSON = function () {
    var out = this.serialize();
    out.theme = "light";
    return out;
  };

  /* ------------------------------------------------------------------ */
  /* téma                                                                */
  /* ------------------------------------------------------------------ */
  EKEditor.prototype.setTheme = function (theme, silent) {
    this.state.theme = theme === "light" ? "light" : "dark";
    var light = this.state.theme === "light";
    this.root.classList.toggle("is-light", light);
    var btn = this.root.querySelector('[data-act="theme"]');
    if (btn) {
      // nap / hold ikon (a betűtípus nem tartalmazza ezeket biztosan)
      btn.innerHTML = light
        ? '<svg viewBox="0 0 20 20" aria-hidden="true">' +
          '<path d="M15.2 12.3a6 6 0 0 1-7.5-7.5 6.5 6.5 0 1 0 7.5 7.5z"/></svg>'
        : '<svg viewBox="0 0 20 20" aria-hidden="true">' +
          '<circle cx="10" cy="10" r="4"/>' +
          '<g stroke-linecap="round">' +
          '<path d="M10 1.6v2.2M10 16.2v2.2M1.6 10h2.2M16.2 10h2.2"/>' +
          '<path d="M4.1 4.1l1.6 1.6M14.3 14.3l1.6 1.6M15.9 4.1l-1.6 1.6M5.7 14.3l-1.6 1.6"/>' +
          '</g></svg>';
      btn.title = light ? "Sötét téma" : "Világos téma";
      btn.setAttribute("aria-label", btn.title);
    }
    if (!silent) {
      try { localStorage.setItem(STORE_THEME_KEY, this.state.theme); } catch (err) {}
    }
  };

  EKEditor.prototype.toggleTheme = function () {
    this.setTheme(this.state.theme === "light" ? "dark" : "light");
  };

  EKEditor.prototype.normalize = function (data) {
    var s = this.state, i;
    data = data || {};
    // A JSON "theme" mezője csak tájékoztató (az export mindig világost jelöl);
    // a felület témáját nem írja felül, azt a böngésző tárolja.
    s.entities = Array.isArray(data.entities) ? data.entities : [];
    s.edges = Array.isArray(data.edges) ? data.edges : [];
    s.selected = null;
    s.drag = null;
    s.nextId = data.nextId || 1;
    for (i = 0; i < s.entities.length; i++) {
      var e = s.entities[i];
      if (!e.id) e.id = this.uid();
      if (!e.name) e.name = "Egyed";
      e.weak = !!e.weak;
      if (!Array.isArray(e.attrs)) e.attrs = [];
      for (var j = 0; j < e.attrs.length; j++) {
        var a = e.attrs[j];
        if (!a.id) a.id = this.uid();
        if (!a.name) a.name = "attribútum";
        a.key = !!a.key;
        a.kind = ATTR_KINDS.indexOf(a.kind) >= 0 ? a.kind : "simple";
        if (a.kind === "composite") {
          if (!Array.isArray(a.subs)) a.subs = [];
          a.subs = a.subs.filter(function (x) { return x && typeof x === "object"; });
          for (var si = 0; si < a.subs.length; si++) {
            var sb = a.subs[si];
            if (!sb.id) sb.id = this.uid();
            if (!sb.name) sb.name = "alattribútum";
          }
          if (!a.subs.length) {
            a.subs.push({ id: this.uid(), name: "alattribútum1" });
            a.subs.push({ id: this.uid(), name: "alattribútum2" });
          }
        } else if (a.subs) {
          delete a.subs;
        }
      }
    }
    for (i = 0; i < s.edges.length; i++) {
      var ed = s.edges[i];
      if (!ed.id) ed.id = this.uid();
      // hiányos kapcsolat (törölt entitás) nem marad a modellben
      if (!ed.a || !ed.b || !this.ent(ed.a) || !this.ent(ed.b)) {
        s.edges.splice(i, 1); i--; continue;
      }
      // régi formátum: a típus a name mezőben volt
      if (ed.aCard === undefined || ed.bCard === undefined) {
        var m = /^\s*([1NMn])\s*:\s*([1NMn])\s*$/.exec(ed.name || "");
        if (m) {
          ed.aCard = m[1].toUpperCase();
          ed.bCard = m[2].toUpperCase();
          ed.name = "";
        } else {
          ed.aCard = ed.aCard || "1";
          ed.bCard = ed.bCard || "N";
        }
      }
      if (!ed.name) ed.name = "";
      ed.aPart = ed.aPart === "total" ? "total" : "partial";
      ed.bPart = ed.bPart === "total" ? "total" : "partial";
      ed.identifying = !!ed.identifying;
      // háromágú kapcsolat: a harmadik ág csak érvényes entitásra mutathat
      if (ed.c && (!this.ent(ed.c) || ed.c === ed.a || ed.c === ed.b)) delete ed.c;
      if (ed.c) {
        ed.cCard = CARDS.indexOf(ed.cCard) >= 0 ? ed.cCard : "M";
        ed.cPart = ed.cPart === "total" ? "total" : "partial";
      } else {
        delete ed.cCard; delete ed.cPart;
      }
      // nyíl: "none" | "to" | "both" – alapból nincs nyíl (nincs automatikus
      // nyíl a számosságból); a régi true/false értékeket átalakítjuk
      ed.arrow = this.arrowMode(ed);
    }
    // nextId biztosítása egyedi azonosítókhoz
    var max = 0;
    var scan = function (id) {
      var n = parseInt(String(id || "").replace(/^n/, ""), 10);
      if (!isNaN(n) && n > max) max = n;
    };
    for (i = 0; i < s.entities.length; i++) {
      scan(s.entities[i].id);
      for (var k = 0; k < s.entities[i].attrs.length; k++) {
        scan(s.entities[i].attrs[k].id);
        var sbs = s.entities[i].attrs[k].subs;
        if (Array.isArray(sbs)) for (var sk = 0; sk < sbs.length; sk++) scan(sbs[sk].id);
      }
    }
    for (i = 0; i < s.edges.length; i++) scan(s.edges[i].id);
    if (s.nextId <= max) s.nextId = max + 1;
  };

  EKEditor.prototype.touch = function () {
    try {
      if (this.view === "r")
        localStorage.setItem(STORE_R_KEY, JSON.stringify(this.serializeR()));
      else
        localStorage.setItem(STORE_KEY, JSON.stringify(this.serialize()));
    } catch (err) { /* privát mód */ }
  };

  EKEditor.prototype.load = function (silent) {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return false;
      this.normalize(JSON.parse(raw));
      return this.state.entities.length > 0 || this.state.edges.length > 0;
    } catch (err) {
      if (!silent) this.flash("A mentett modell sérült.");
      return false;
    }
  };

  EKEditor.prototype.seed = function () {
    var a = {
      id: this.uid(), name: "Hallgató", x: 200, y: 170, weak: false,
      attrs: [
        { id: this.uid(), name: "neptun", key: true, kind: "simple" },
        { id: this.uid(), name: "név", key: false, kind: "simple" },
        { id: this.uid(), name: "telefon", key: false, kind: "multi" }
      ]
    };
    var b = {
      id: this.uid(), name: "Kurzus", x: 560, y: 170, weak: false,
      attrs: [
        { id: this.uid(), name: "kód", key: true, kind: "simple" },
        { id: this.uid(), name: "cím", key: false, kind: "composite", subs: [
          { id: this.uid(), name: "irányítószám" },
          { id: this.uid(), name: "város" },
          { id: this.uid(), name: "kerület" },
          { id: this.uid(), name: "utca" },
          { id: this.uid(), name: "házszám" }
        ] },
        { id: this.uid(), name: "létszám", key: false, kind: "derived" }
      ]
    };
    this.state.entities = [a, b];
    this.state.edges = [{
      id: this.uid(), a: a.id, b: b.id,
      aCard: "N", bCard: "M", name: "felvesz",
      aPart: "partial", bPart: "total",
      arrow: "none"
    }];
  };

  /* ------------------------------------------------------------------ */
  /* R-vászon: relációs adatmodell (táblák, mezők, PK/FK, 1:∞)          */
  /* ------------------------------------------------------------------ */
  EKEditor.prototype.setView = function (view) {
    view = view === "r" ? "r" : "ek";
    this.closeOverlay(false);
    this.state.drag = null;
    this.rstate.drag = null;
    this.state.mode = "select";
    this.rstate.mode = "select";
    this.canvas.classList.remove("panning");
    this.view = view;
    this.root.classList.toggle("is-r", view === "r");
    var h1 = this.root.querySelector("header h1");
    if (h1) {
      h1.innerHTML = view === "r"
        ? '<span class="hname">R</span><span class="hsub">-vászon</span> <em>\u21c4</em>'
        : '<span class="hname">EK</span><span class="hsub">-vászon</span> <em>\u21c4</em>';
      h1.title = view === "r"
        ? "Váltás: EK-vászon (egyed-kapcsolat modell)"
        : "Váltás: R-vászon (relációs modell)";
    }
    var only = this.root.querySelectorAll("[data-only]"), i;
    for (i = 0; i < only.length; i++) {
      only[i].hidden = only[i].getAttribute("data-only") !== view;
    }
    this.viewState().selected = null;
    this.renderHints();
    this.renderLegend();
    this.renderProps();
    this.setMode("select");
  };

  EKEditor.prototype.renderHints = function () {
    if (this.hintBox) this.hintBox.innerHTML = this.view === "r" ? HINTS_R : HINTS_EK;
    if (this.empty) this.empty.textContent = this.view === "r"
      ? "Kattints a + Tábla gombra: új tábla négy mezővel."
      : "Dupla kattintás a vászonra: új egyed.";
  };

  EKEditor.prototype.rtable = function (id) {
    var list = this.rstate.tables;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  };
  EKEditor.prototype.redge = function (id) {
    var list = this.rstate.edges;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  };

  /* --- R-modell geometria --- */
  EKEditor.prototype.tableWidth = function (t) {
    var w = String(t.name || "").length * 8.4 + 34, i;
    for (i = 0; i < t.fields.length; i++) {
      var f = t.fields[i];
      var bw = (f.pk ? 25 : 0) + (f.fk ? 25 : 0);
      var need = String(f.name || "").length * 7.0 +
                 String(f.type || "").length * 6.2 + bw + 36;
      if (need > w) w = need;
    }
    return clamp(w, 190, 340);
  };
  EKEditor.prototype.tableHeight = function (t) {
    return R_HEAD + Math.max(1, t.fields.length) * R_ROW + R_PAD;
  };
  EKEditor.prototype.tableBox = function (t) {
    var w = this.tableWidth(t), h = this.tableHeight(t);
    return { minX: t.x, minY: t.y, maxX: t.x + w, maxY: t.y + h, w: w, h: h };
  };
  EKEditor.prototype.boundsR = function () {
    var ts = this.rstate.tables, i;
    if (!ts.length) return null;
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (i = 0; i < ts.length; i++) {
      var b = this.tableBox(ts[i]);
      minX = Math.min(minX, b.minX); minY = Math.min(minY, b.minY);
      maxX = Math.max(maxX, b.maxX); maxY = Math.max(maxY, b.maxY);
    }
    // a kapcsolatvonalak az egész ábra körül is elkerülhetnek
    var routes = this.routeAllR(), id, k;
    for (id in routes) {
      if (!Object.prototype.hasOwnProperty.call(routes, id)) continue;
      var pts = routes[id].pts;
      for (k = 0; k < pts.length; k++) {
        minX = Math.min(minX, pts[k].x); minY = Math.min(minY, pts[k].y);
        maxX = Math.max(maxX, pts[k].x); maxY = Math.max(maxY, pts[k].y);
      }
    }
    return { minX: minX, minY: minY, maxX: maxX, maxY: maxY };
  };
  /* --- R-modell: mezőtől mezőig futó, ortogonális vonalvezetés --- */
  EKEditor.prototype.rFieldOf = function (t, id) {
    if (!t) return null;
    for (var i = 0; i < t.fields.length; i++) if (t.fields[i].id === id) return t.fields[i];
    return null;
  };
  // alapértelmezett mező: "one" = hivatkozott (PK), "many" = idegen kulcsos (FK),
  // "source" = a húzás kiinduló mezője
  EKEditor.prototype.rDefField = function (t, role, other, avoidId) {
    var fs = (t && t.fields) || [], i, list = [];
    if (role === "source") {
      for (i = 0; i < fs.length; i++) if (fs[i].fk) list.push(fs[i]);
      for (i = 0; i < fs.length; i++) if (fs[i].pk) list.push(fs[i]);
    } else if (role === "many") {
      if (other) for (i = 0; i < fs.length; i++)
        if (fs[i].fk && fs[i].ref === other.id) list.push(fs[i]);
      for (i = 0; i < fs.length; i++) if (fs[i].fk) list.push(fs[i]);
      for (i = 0; i < fs.length; i++) if (fs[i].pk) list.push(fs[i]);
      for (i = 0; i < fs.length; i++) if (!fs[i].pk) list.push(fs[i]);
    } else {
      for (i = 0; i < fs.length; i++) if (fs[i].pk) list.push(fs[i]);
    }
    for (i = 0; i < fs.length; i++) list.push(fs[i]);
    for (i = 0; i < list.length; i++) if (!avoidId || list[i].id !== avoidId) return list[i];
    return fs[0] || null;
  };
  EKEditor.prototype.rPorts = function (t, f) {
    var w = this.tableWidth(t), idx = t.fields.indexOf(f);
    if (idx < 0) return [];
    var y = t.y + R_HEAD + idx * R_ROW + R_ROW / 2;
    // irányok: 0=K(+x), 1=D(+y), 2=NY(-x), 3=É(-y)
    return [
      { side: "L", x: t.x, y: y, ex: t.x - R_STUB, ey: y, dir: 2, inDir: 0 },
      { side: "R", x: t.x + w, y: y, ex: t.x + w + R_STUB, ey: y, dir: 0, inDir: 2 }
    ];
  };
  EKEditor.prototype.rUniq = function (arr) {
    arr.sort(function (a, b) { return a - b; });
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      if (!out.length || arr[i] - out[out.length - 1] > 0.7) out.push(+arr[i].toFixed(2));
    }
    return out;
  };
  EKEditor.prototype.rIdxOf = function (arr, v) {
    var best = -1, bd = 0.75;
    for (var i = 0; i < arr.length; i++) {
      var d = Math.abs(arr[i] - v);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };
  EKEditor.prototype.rSimplify = function (pts) {
    var clean = [], i;
    for (i = 0; i < pts.length; i++) {
      var q = pts[i];
      if (clean.length && Math.abs(clean[clean.length - 1].x - q.x) < 0.01 &&
          Math.abs(clean[clean.length - 1].y - q.y) < 0.01) continue;
      clean.push(q);
    }
    if (clean.length < 3) return clean;
    var out = [clean[0]];
    for (i = 1; i < clean.length - 1; i++) {
      var a = out[out.length - 1], b = clean[i], c = clean[i + 1];
      var colX = Math.abs(a.x - b.x) < 0.01 && Math.abs(b.x - c.x) < 0.01;
      var colY = Math.abs(a.y - b.y) < 0.01 && Math.abs(b.y - c.y) < 0.01;
      if (!colX && !colY) out.push(b);
    }
    out.push(clean[clean.length - 1]);
    return out;
  };
  // a háló felépítése: táblák körüli sávok, mezősorok, külső kerülő sávok
  EKEditor.prototype.rGrid = function () {
    var ts = this.rstate.tables, i, j, xs = [], ys = [], infl = [];
    if (!ts.length) return null;
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (i = 0; i < ts.length; i++) {
      var t = ts[i], b = this.tableBox(t), w = b.w, h = b.h;
      infl.push({ minX: b.minX - R_CLR, minY: b.minY - R_CLR,
                  maxX: b.maxX + R_CLR, maxY: b.maxY + R_CLR });
      minX = Math.min(minX, b.minX); minY = Math.min(minY, b.minY);
      maxX = Math.max(maxX, b.maxX); maxY = Math.max(maxY, b.maxY);
      xs.push(t.x - R_STUB, t.x - R_CLR, t.x + w + R_CLR, t.x + w + R_STUB);
      ys.push(t.y - R_STUB, t.y - R_CLR, t.y + h + R_CLR, t.y + h + R_STUB);
      for (j = 0; j < t.fields.length; j++)
        ys.push(t.y + R_HEAD + j * R_ROW + R_ROW / 2);
    }
    for (i = 0; i < 6; i++) {
      var off = R_STUB + i * 15;
      xs.push(minX - off, maxX + off);
      ys.push(minY - off, maxY + off);
    }
    xs = this.rUniq(xs); ys = this.rUniq(ys);
    var nx = xs.length, ny = ys.length, n = nx * ny, k;
    function inside(x, y) {
      for (k = 0; k < infl.length; k++) {
        var b = infl[k];
        if (x > b.minX + 0.01 && x < b.maxX - 0.01 &&
            y > b.minY + 0.01 && y < b.maxY - 0.01) return true;
      }
      return false;
    }
    function blocked(x1, y1, x2, y2) {
      var horiz = Math.abs(y1 - y2) < 1e-6;
      for (k = 0; k < infl.length; k++) {
        var b = infl[k];
        if (horiz) {
          if (y1 > b.minY + 0.01 && y1 < b.maxY - 0.01 &&
              Math.max(x1, x2) > b.minX + 0.01 && Math.min(x1, x2) < b.maxX - 0.01) return true;
        } else {
          if (x1 > b.minX + 0.01 && x1 < b.maxX - 0.01 &&
              Math.max(y1, y2) > b.minY + 0.01 && Math.min(y1, y2) < b.maxY - 0.01) return true;
        }
      }
      return false;
    }
    var free = new Uint8Array(n), ix, iy, p;
    for (iy = 0; iy < ny; iy++) for (ix = 0; ix < nx; ix++)
      free[iy * nx + ix] = inside(xs[ix], ys[iy]) ? 0 : 1;
    var hOk = new Uint8Array(ny * (nx - 1));
    for (iy = 0; iy < ny; iy++) for (ix = 0; ix < nx - 1; ix++) {
      p = iy * nx + ix;
      hOk[iy * (nx - 1) + ix] = free[p] && free[p + 1] &&
        !blocked(xs[ix], ys[iy], xs[ix + 1], ys[iy]) ? 1 : 0;
    }
    var vOk = new Uint8Array((ny - 1) * nx);
    for (iy = 0; iy < ny - 1; iy++) for (ix = 0; ix < nx; ix++) {
      p = iy * nx + ix;
      vOk[iy * nx + ix] = free[p] && free[p + nx] &&
        !blocked(xs[ix], ys[iy], xs[ix], ys[iy + 1]) ? 1 : 0;
    }
    return { xs: xs, ys: ys, nx: nx, ny: ny, n: n, free: free,
             hOk: hOk, vOk: vOk, segs: [] };
  };
  // egy hálószakasz büntetése a már kirajzolt vonalakhoz képest
  EKEditor.prototype.rSegPen = function (x1, y1, x2, y2, segs) {
    var pen = 0, horiz = Math.abs(y2 - y1) < 1e-6, i;
    for (i = 0; i < segs.length; i++) {
      var s = segs[i], sh = Math.abs(s.y2 - s.y1) < 1e-6;
      if (horiz && sh) {
        var dy = Math.abs(s.y1 - y1);
        if (dy < 9.01) {
          var ov = Math.min(Math.max(x1, x2), Math.max(s.x1, s.x2)) -
                   Math.max(Math.min(x1, x2), Math.min(s.x1, s.x2));
          if (ov > 0.01) pen += dy < 0.8 ? R_OVERLAP * ov : R_NEAR * ov;
        }
      } else if (!horiz && !sh) {
        var dx = Math.abs(s.x1 - x1);
        if (dx < 9.01) {
          var ov2 = Math.min(Math.max(y1, y2), Math.max(s.y1, s.y2)) -
                    Math.max(Math.min(y1, y2), Math.min(s.y1, s.y2));
          if (ov2 > 0.01) pen += dx < 0.8 ? R_OVERLAP * ov2 : R_NEAR * ov2;
        }
      } else if (horiz) {
        if (s.x1 >= Math.min(x1, x2) - 0.01 && s.x1 <= Math.max(x1, x2) + 0.01 &&
            y1 >= Math.min(s.y1, s.y2) - 0.01 && y1 <= Math.max(s.y1, s.y2) + 0.01)
          pen += R_CROSS;
      } else {
        if (x1 >= Math.min(s.x1, s.x2) - 0.01 && x1 <= Math.max(s.x1, s.x2) + 0.01 &&
            s.y1 >= Math.min(y1, y2) - 0.01 && s.y1 <= Math.max(y1, y2) + 0.01)
          pen += R_CROSS;
      }
    }
    return pen;
  };
  // A* keresés a hálón (állapot: hálópont + haladási irány, kanyar-költséggel)
  EKEditor.prototype.rSearch = function (g, pa, pb, segs) {
    var xs = g.xs, ys = g.ys, nx = g.nx, ny = g.ny, n = g.n;
    var sIx = this.rIdxOf(xs, pa.ex), sIy = this.rIdxOf(ys, pa.ey);
    var tIx = this.rIdxOf(xs, pb.ex), tIy = this.rIdxOf(ys, pb.ey);
    if (sIx < 0 || sIy < 0 || tIx < 0 || tIy < 0) return null;
    var sn = sIy * nx + sIx, tn = tIy * nx + tIx;
    if (!g.free[sn] || !g.free[tn] || g.n === 0) return null;
    var k, ix, iy;
    var hPen = null, vPen = null;
    if (segs.length) {
      hPen = new Float64Array(ny * (nx - 1));
      for (iy = 0; iy < ny; iy++) for (ix = 0; ix < nx - 1; ix++) {
        k = iy * (nx - 1) + ix;
        if (g.hOk[k]) hPen[k] = this.rSegPen(xs[ix], ys[iy], xs[ix + 1], ys[iy], segs);
      }
      vPen = new Float64Array((ny - 1) * nx);
      for (iy = 0; iy < ny - 1; iy++) for (ix = 0; ix < nx; ix++) {
        k = iy * nx + ix;
        if (g.vOk[k]) vPen[k] = this.rSegPen(xs[ix], ys[iy], xs[ix], ys[iy + 1], segs);
      }
    }
    var NS = n * 4;
    var dist = new Float64Array(NS), par = new Int32Array(NS), done = new Uint8Array(NS);
    for (k = 0; k < NS; k++) { dist[k] = Infinity; par[k] = -1; }
    var startState = sn * 4 + pa.dir, goalState = tn * 4 + pb.inDir;
    var hIx = [], hF = [];
    function push(id, f) {
      var i = hIx.length; hIx.push(id); hF.push(f);
      while (i > 0) {
        var p = (i - 1) >> 1;
        if (hF[p] <= hF[i]) break;
        var ti = hIx[p]; hIx[p] = hIx[i]; hIx[i] = ti;
        var tf = hF[p]; hF[p] = hF[i]; hF[i] = tf;
        i = p;
      }
    }
    function pop() {
      var top = hIx[0], li = hIx.pop(), lf = hF.pop();
      if (hIx.length) {
        hIx[0] = li; hF[0] = lf;
        var i = 0, len = hIx.length;
        for (;;) {
          var l = i * 2 + 1, r = l + 1, m = i;
          if (l < len && hF[l] < hF[m]) m = l;
          if (r < len && hF[r] < hF[m]) m = r;
          if (m === i) break;
          var ti = hIx[m]; hIx[m] = hIx[i]; hIx[i] = ti;
          var tf = hF[m]; hF[m] = hF[i]; hF[i] = tf;
          i = m;
        }
      }
      return top;
    }
    var gx = xs[tIx], gy = ys[tIy];
    function heur(node) {
      return Math.abs(xs[node % nx] - gx) + Math.abs(ys[(node / nx) | 0] - gy);
    }
    dist[startState] = 0;
    push(startState, heur(sn));
    while (hIx.length) {
      var st = pop();
      if (done[st]) continue;
      done[st] = 1;
      if (st === goalState) break;
      var node = st >> 2, d = st & 3;
      ix = node % nx; iy = (node / nx) | 0;
      var base = dist[st], nd, nnode, step, pen, si, c, ns;
      for (nd = 0; nd < 4; nd++) {
        if (nd === ((d + 2) & 3)) continue;
        pen = 0;
        if (nd === 0) {
          if (ix >= nx - 1) continue;
          si = iy * (nx - 1) + ix;
          if (!g.hOk[si]) continue;
          nnode = node + 1; step = xs[ix + 1] - xs[ix];
          if (hPen) pen = hPen[si];
        } else if (nd === 2) {
          if (ix <= 0) continue;
          si = iy * (nx - 1) + ix - 1;
          if (!g.hOk[si]) continue;
          nnode = node - 1; step = xs[ix] - xs[ix - 1];
          if (hPen) pen = hPen[si];
        } else if (nd === 1) {
          if (iy >= ny - 1) continue;
          si = iy * nx + ix;
          if (!g.vOk[si]) continue;
          nnode = node + nx; step = ys[iy + 1] - ys[iy];
          if (vPen) pen = vPen[si];
        } else {
          if (iy <= 0) continue;
          si = (iy - 1) * nx + ix;
          if (!g.vOk[si]) continue;
          nnode = node - nx; step = ys[iy] - ys[iy - 1];
          if (vPen) pen = vPen[si];
        }
        c = base + step + pen + (nd !== d ? R_BEND : 0);
        ns = nnode * 4 + nd;
        if (c < dist[ns] - 1e-9) {
          dist[ns] = c;
          par[ns] = st;
          push(ns, c + heur(nnode));
        }
      }
    }
    if (dist[goalState] === Infinity) return null;
    var seq = [], cur = goalState, guard = 0;
    while (cur !== -1 && guard++ < 40000) {
      seq.push(cur >> 2);
      cur = par[cur];
    }
    seq.reverse();
    return { nodes: seq, cost: dist[goalState] };
  };
  EKEditor.prototype.rRouteEdge = function (g, e) {
    var ta = this.rtable(e.a), tb = this.rtable(e.b);
    var fa = this.rFieldOf(ta, e.aField), fb = this.rFieldOf(tb, e.bField);
    if (!ta || !tb || !fa || !fb) return null;
    var pA = this.rPorts(ta, fa), pB = this.rPorts(tb, fb);
    var best = null, i, j, res;
    for (i = 0; i < pA.length; i++) {
      for (j = 0; j < pB.length; j++) {
        res = this.rSearch(g, pA[i], pB[j], g.segs);
        if (res) {
          // a tábla melletti kifutó szakasz ütközését is büntetjük
          var pen = this.rSegPen(pA[i].x, pA[i].y, pA[i].ex, pA[i].ey, g.segs) +
                    this.rSegPen(pB[j].x, pB[j].y, pB[j].ex, pB[j].ey, g.segs);
          var total = res.cost + pen;
          if (!best || total < best.cost - 0.01)
            best = { cost: total, nodes: res.nodes, pa: pA[i], pb: pB[j] };
        }
      }
    }
    if (!best) return null;
    var pts = [{ x: best.pa.x, y: best.pa.y }];
    var nx = g.nx;
    for (i = 0; i < best.nodes.length; i++) {
      var nd = best.nodes[i];
      pts.push({ x: g.xs[nd % nx], y: g.ys[(nd / nx) | 0] });
    }
    pts.push({ x: best.pb.x, y: best.pb.y });
    var full = this.rSimplify(pts);
    var gs = this.rSimplify(pts.slice(1, pts.length - 1));
    var k;
    for (k = 1; k < gs.length; k++) {
      g.segs.push({ x1: gs[k - 1].x, y1: gs[k - 1].y, x2: gs[k].x, y2: gs[k].y });
    }
    // a tábla melletti kifutó szakaszok is foglaltak a következő vonalaknak
    if (full.length > 1) {
      g.segs.push({ x1: full[0].x, y1: full[0].y, x2: full[1].x, y2: full[1].y });
      g.segs.push({ x1: full[full.length - 2].x, y1: full[full.length - 2].y,
                    x2: full[full.length - 1].x, y2: full[full.length - 1].y });
    }
    var n = full.length;
    function unit(a, b) {
      var dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
      return { x: dx / L, y: dy / L };
    }
    var ua = unit(full[0], full[1]), ub = unit(full[n - 1], full[n - 2]);
    return {
      pts: full,
      ends: {
        a: { x: full[0].x, y: full[0].y, ox: ua.x, oy: ua.y },
        b: { x: full[n - 1].x, y: full[n - 1].y, ox: ub.x, oy: ub.y }
      }
    };
  };
  // tartalék útvonal, ha a hálón nem található út (pl. nagyon szűk rés)
  EKEditor.prototype.rFallbackEdge = function (e) {
    var ta = this.rtable(e.a), tb = this.rtable(e.b);
    var fa = this.rFieldOf(ta, e.aField), fb = this.rFieldOf(tb, e.bField);
    if (!ta || !tb || !fa || !fb) return null;
    var cA = ta.x + this.tableWidth(ta) / 2, cB = tb.x + this.tableWidth(tb) / 2;
    var pA = this.rPorts(ta, fa)[cA <= cB ? 1 : 0];
    var pB = this.rPorts(tb, fb)[cA <= cB ? 0 : 1];
    var midX = (pA.ex + pB.ex) / 2;
    var pts = this.rSimplify([
      { x: pA.x, y: pA.y }, { x: pA.ex, y: pA.ey },
      { x: midX, y: pA.ey }, { x: midX, y: pB.ey },
      { x: pB.ex, y: pB.ey }, { x: pB.x, y: pB.y }
    ]);
    var n = pts.length;
    function unit(a, b) {
      var dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
      return { x: dx / L, y: dy / L };
    }
    var ua = unit(pts[0], pts[1]), ub = unit(pts[n - 1], pts[n - 2]);
    return {
      pts: pts,
      ends: {
        a: { x: pts[0].x, y: pts[0].y, ox: ua.x, oy: ua.y },
        b: { x: pts[n - 1].x, y: pts[n - 1].y, ox: ub.x, oy: ub.y }
      }
    };
  };
  EKEditor.prototype.rRouteKey = function () {
    var rs = this.rstate, parts = [], i, j;
    for (i = 0; i < rs.tables.length; i++) {
      var t = rs.tables[i], fp = [];
      for (j = 0; j < t.fields.length; j++) {
        var f = t.fields[j];
        fp.push(f.id + "," + f.name + "," + f.type + "," + (f.pk ? 1 : 0) + (f.fk ? 1 : 0));
      }
      parts.push(t.id + ":" + t.name + ":" + t.x + "," + t.y + ":" + fp.join(";"));
    }
    parts.push("|");
    for (i = 0; i < rs.edges.length; i++) {
      var e = rs.edges[i];
      parts.push(e.id + ":" + e.a + "." + e.aField + ">" + e.b + "." + e.bField);
    }
    return parts.join("|");
  };
  EKEditor.prototype.routeAllR = function () {
    var rs = this.rstate, out = {}, i;
    var key = this.rRouteKey();
    if (rs._routeKey === key && rs._routes) return rs._routes;
    if (!rs.tables.length || !rs.edges.length) {
      rs._routeKey = key; rs._routes = out; return out;
    }
    var g = this.rGrid();
    if (!g) { rs._routeKey = key; rs._routes = out; return out; }
    var self = this, es = rs.edges.slice();
    function span(e) {
      var ta = self.rtable(e.a), tb = self.rtable(e.b);
      var fa = self.rFieldOf(ta, e.aField), fb = self.rFieldOf(tb, e.bField);
      if (!ta || !tb || !fa || !fb) return 1e9;
      var ya = ta.y + R_HEAD + ta.fields.indexOf(fa) * R_ROW + R_ROW / 2;
      var yb = tb.y + R_HEAD + tb.fields.indexOf(fb) * R_ROW + R_ROW / 2;
      return Math.abs((ta.x + self.tableWidth(ta) / 2) - (tb.x + self.tableWidth(tb) / 2)) +
             Math.abs(ya - yb);
    }
    es.sort(function (a, b) {
      var d = span(a) - span(b);
      if (Math.abs(d) > 0.5) return d;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
    // rövidebb kapcsolatok előbb; a hosszabbak inkább megkerülik az ábrát
    for (i = 0; i < es.length; i++) {
      var r = this.rRouteEdge(g, es[i]) || this.rFallbackEdge(es[i]);
      if (r) out[es[i].id] = r;
    }
    rs._routeKey = key; rs._routes = out;
    return out;
  };

  /* --- R-modell rajzolás --- */
  EKEditor.prototype.renderR = function () {
    var rs = this.rstate, world = this.world, i;
    clear(world);
    world.setAttribute("transform",
      "translate(" + rs.px + "," + rs.py + ") scale(" + rs.zoom + ")");

    mk("rect", {
      x: -8000, y: -8000, width: 16000, height: 16000,
      fill: "url(#" + this.gridId + ")", "pointer-events": "none"
    }, world);

    var routes = this.routeAllR();
    for (i = 0; i < rs.edges.length; i++) {
      if (routes[rs.edges[i].id]) this.drawREdge(rs.edges[i], routes[rs.edges[i].id]);
    }
    for (i = 0; i < rs.tables.length; i++) this.drawTable(rs.tables[i]);
    if (rs.mode === "link") this.drawRLinkHandles();

    this.empty.style.display = rs.tables.length ? "none" : "flex";
    this.zoomLbl.textContent = Math.round(rs.zoom * 100) + "%";
    var extra = rs.selected ? " · kijelölve: " +
      ({ rtable: "tábla", rfield: "mező", redge: "kapcsolat" })[rs.selected.kind] : "";
    this.status.textContent = rs.tables.length + " tábla · " +
      rs.edges.length + " kapcsolat" + extra;
  };

  // két PK mező között csak 1 : 1 kapcsolat lehet
  EKEditor.prototype.rIsPkPair = function (e) {
    var fa = this.rFieldOf(this.rtable(e.a), e.aField);
    var fb = this.rFieldOf(this.rtable(e.b), e.bField);
    return !!(fa && fb && fa.pk && fb.pk);
  };
  EKEditor.prototype.rEnforcePkOne = function (e) {
    if (this.rIsPkPair(e)) { e.aCard = "1"; e.bCard = "1"; }
    return e;
  };
  EKEditor.prototype.rEnforceAllPk = function () {
    for (var i = 0; i < this.rstate.edges.length; i++) this.rEnforcePkOne(this.rstate.edges[i]);
  };
  // ha az egyik fél már nem PK, a korábban PK–PK miatt 1 : 1-re állított él
  // 1 : ∞ lesz (a megmaradó PK oldal az „egy”, a másik a „több”)
  EKEditor.prototype.rRelaxPkOne = function (e) {
    if (e.aCard !== "1" || e.bCard !== "1") return e;
    var fa = this.rFieldOf(this.rtable(e.a), e.aField);
    var fb = this.rFieldOf(this.rtable(e.b), e.bField);
    if (!fa || !fb) return e;
    if (fa.pk && !fb.pk) { e.aCard = "1"; e.bCard = "\u221e"; }
    else if (!fa.pk && fb.pk) { e.aCard = "\u221e"; e.bCard = "1"; }
    return e;
  };
  // PK jelölés megváltozása után: PK–PK → 1 : 1, a többinél a korábbi kényszer feloldása
  EKEditor.prototype.rPkChanged = function () {
    for (var i = 0; i < this.rstate.edges.length; i++) {
      this.rEnforcePkOne(this.rstate.edges[i]);
      this.rRelaxPkOne(this.rstate.edges[i]);
    }
  };
  EKEditor.prototype.rEdgeBetween = function (ta, fa, tb, fb) {
    var es = this.rstate.edges, i, e;
    for (i = 0; i < es.length; i++) {
      e = es[i];
      if (e.a === ta.id && e.aField === fa.id && e.b === tb.id && e.bField === fb.id) return e;
      if (e.a === tb.id && e.aField === fb.id && e.b === ta.id && e.bField === fa.id) return e;
    }
    return null;
  };
  EKEditor.prototype.rRemoveEdgeBetween = function (ta, fa, tb, fb) {
    var es = this.rstate.edges, out = [], i, e, removed = false, sel = this.rstate.selected;
    for (i = 0; i < es.length; i++) {
      e = es[i];
      if ((e.a === ta.id && e.aField === fa.id && e.b === tb.id && e.bField === fb.id) ||
          (e.a === tb.id && e.aField === fb.id && e.b === ta.id && e.bField === fa.id)) {
        removed = true; continue;
      }
      out.push(e);
    }
    if (removed) {
      this.rstate.edges = out;
      if (sel && sel.kind === "redge") {
        var still = false;
        for (i = 0; i < out.length; i++) if (out[i].id === sel.id) { still = true; break; }
        if (!still) this.rstate.selected = null;
      }
    }
    return removed;
  };
  // FK hivatkozás beállításakor a vonalas kapcsolat is létrejön:
  // a hivatkozott mező (egy oldal) és az FK mező (több oldal) között
  EKEditor.prototype.rSyncFkEdge = function (owner, f) {
    if (!owner || !f || !f.fk || !f.ref) return null;
    var rt = this.rtable(f.ref);
    if (!rt || rt.id === owner.id) return null;
    var rf = this.rFieldOf(rt, f.refField);
    if (!rf) {
      rf = this.rDefField(rt, "one", null);
      if (!rf) return null;
      f.refField = rf.id;
    }
    var ex = this.rEdgeBetween(rt, rf, owner, f);
    if (ex) { this.rEnforcePkOne(ex); return ex; }
    var e = {
      id: this.uidR(), a: rt.id, aField: rf.id, b: owner.id, bField: f.id,
      aCard: "1", bCard: "\u221e"
    };
    this.rstate.edges.push(e);
    this.rEnforcePkOne(e);
    return e;
  };
  // a mező korábbi FK-hivatkozásához tartozó él eltávolítása
  EKEditor.prototype.rDropFkEdge = function (owner, f, refId, refFieldId) {
    if (!owner || !f || !refId || !refFieldId) return false;
    var rt = this.rtable(refId);
    var rf = rt && this.rFieldOf(rt, refFieldId);
    if (!rf) return false;
    return this.rRemoveEdgeBetween(rt, rf, owner, f);
  };
  // 1 : 1 kapcsolatnál melyik vég kap nyilat: a PK oldal (a hivatkozott PK mező)
  EKEditor.prototype.rOneArrowEnd = function (e, fa, fb) {
    if (fa && fb) {
      if (fa.pk && !fb.pk) return "a";
      if (fb.pk && !fa.pk) return "b";
      var aPure = fa.pk && !fa.fk, bPure = fb.pk && !fb.fk;
      if (aPure && !bPure) return "a";
      if (bPure && !aPure) return "b";
    }
    return "a";
  };
  // egy vég jele: "many" = varjúláb (több oldal), "arrow" = nyíl (egy oldal), "none" = sima vonal
  EKEditor.prototype.rEndKind = function (e, end, fa, fb) {
    var c = end === "a" ? e.aCard : e.bCard;
    if (c === "\u221e") return "many";
    var other = end === "a" ? e.bCard : e.aCard;
    if (other === "1") {
      return end === this.rOneArrowEnd(e, fa, fb) ? "arrow" : "none";
    }
    return "arrow";
  };
  EKEditor.prototype.drawRCard = function (g, e, end, p, card) {
    var key = end + "Card";
    var t = mk("text", {
      class: "rcard-lbl", x: p.x, y: p.y,
      "data-kind": "rcard", "data-id": e.id, "data-end": end,
      "data-tip": "rcard"
    }, g);
    t.textContent = card || (end === "a" ? "1" : "\u221e");
    t.addEventListener("pointerdown", function (ev) {
      ev.stopPropagation();
      var def = end === "a" ? "1" : "\u221e";
      var cur = RCARDS.indexOf(e[key]) >= 0 ? e[key] : def;
      var next = cur === "1" ? "\u221e" : "1";
      if (next === "\u221e" && this.rIsPkPair(e)) {
        this.flash("Két PK mező között csak 1 : 1 kapcsolat lehet.");
        return;
      }
      e[key] = next;
      this.touch();
      this.render();
      this.renderProps();
    }.bind(this));
  };

  EKEditor.prototype.rRoundPath = function (pts, r) {
    if (!pts || pts.length < 2) return "";
    var d = "M" + fmt(pts[0].x) + "," + fmt(pts[0].y), i;
    for (i = 1; i < pts.length - 1; i++) {
      var p0 = pts[i - 1], p1 = pts[i], p2 = pts[i + 1];
      var v1x = p1.x - p0.x, v1y = p1.y - p0.y, l1 = Math.hypot(v1x, v1y) || 1;
      var v2x = p2.x - p1.x, v2y = p2.y - p1.y, l2 = Math.hypot(v2x, v2y) || 1;
      var rr = Math.min(r, l1 / 2, l2 / 2);
      var ax = p1.x - v1x / l1 * rr, ay = p1.y - v1y / l1 * rr;
      var bx = p1.x + v2x / l2 * rr, by = p1.y + v2y / l2 * rr;
      d += " L" + fmt(ax) + "," + fmt(ay) + " Q" + fmt(p1.x) + "," + fmt(p1.y) +
           " " + fmt(bx) + "," + fmt(by);
    }
    var pe = pts[pts.length - 1];
    d += " L" + fmt(pe.x) + "," + fmt(pe.y);
    return d;
  };
  EKEditor.prototype.rEndMarkD = function (end, mode) {
    if (mode === true) mode = "many";
    else if (mode === false) mode = "arrow";
    if (!mode || mode === "none") return "";
    var x = end.x, y = end.y, ox = end.ox, oy = end.oy;
    var px = -oy, py = ox;
    if (mode === "many") {
      // varjúláb: a tábla felé szétnyíló három ág (több felé)
      var ax = x + ox * 15, ay = y + oy * 15;
      var fx = x + ox * 1.5, fy = y + oy * 1.5;
      return "M" + fmt(ax) + "," + fmt(ay) + " L" + fmt(fx) + "," + fmt(fy) +
        " M" + fmt(ax) + "," + fmt(ay) + " L" + fmt(fx + px * 7) + "," + fmt(fy + py * 7) +
        " M" + fmt(ax) + "," + fmt(ay) + " L" + fmt(fx - px * 7) + "," + fmt(fy - py * 7);
    }
    // egy felé: nyílhegy a tábla felé mutatva
    var tx = x + ox * 2, ty = y + oy * 2;
    var wx = x + ox * 14, wy = y + oy * 14;
    return "M" + fmt(wx + px * 6.5) + "," + fmt(wy + py * 6.5) +
      " L" + fmt(tx) + "," + fmt(ty) +
      " L" + fmt(wx - px * 6.5) + "," + fmt(wy - py * 6.5);
  };
  EKEditor.prototype.drawREdge = function (e, route) {
    if (!route) return;
    var selected = this.isSel("redge", e.id);
    var g = mk("g", { class: "redge" + (selected ? " sel" : "") }, this.world);
    g.addEventListener("pointerdown", function (ev) {
      ev.stopPropagation();
      this.select({ kind: "redge", id: e.id });
    }.bind(this));
    var d = this.rRoundPath(route.pts, 9);
    mk("path", { class: "redge-line", d: d }, g);
    var fa = this.rFieldOf(this.rtable(e.a), e.aField);
    var fb = this.rFieldOf(this.rtable(e.b), e.bField);
    var modes = { a: this.rEndKind(e, "a", fa, fb), b: this.rEndKind(e, "b", fa, fb) };
    ["a", "b"].forEach(function (k) {
      if (modes[k] === "none") return;
      mk("path", {
        class: "redge-mark", d: this.rEndMarkD(route.ends[k], modes[k]),
        "data-mark": modes[k], "data-end": k
      }, g);
    }, this);
    mk("path", {
      class: "hit", d: d, "data-kind": "redge", "data-id": e.id,
      "data-tip": "rrel", "stroke-width": 16
    }, g);
    var ea = route.ends.a, eb = route.ends.b;
    var pa = { x: ea.x + ea.ox * 13, y: ea.y + ea.oy * 13 - 12 };
    var pb = { x: eb.x + eb.ox * 13, y: eb.y + eb.oy * 13 - 12 };
    this.drawRCard(g, e, "a", pa, e.aCard || "1");
    this.drawRCard(g, e, "b", pb, e.bCard || "\u221e");
  };

  EKEditor.prototype.drawTable = function (t) {
    var w = this.tableWidth(t), h = this.tableHeight(t), x = t.x, y = t.y, i;
    var selT = this.isSel("rtable", t.id);
    var g = mk("g", {
      class: "rtable" + (selT ? " sel" : ""), "data-tip": "rtable"
    }, this.world);

    mk("rect", { class: "rtable-box", x: x, y: y, width: w, height: h, rx: 6 }, g);
    mk("path", {
      class: "rtable-head",
      d: "M" + (x + 6) + "," + y + " H" + (x + w - 6) +
         " Q" + (x + w) + "," + y + " " + (x + w) + "," + (y + 6) +
         " V" + (y + R_HEAD) + " H" + x + " V" + (y + 6) +
         " Q" + x + "," + y + " " + (x + 6) + "," + y + " Z"
    }, g);

    var title = mk("text", {
      class: "rtable-title", x: x + w / 2, y: y + R_HEAD / 2 + 0.5
    }, g);
    title.textContent = t.name;
    var tw = String(t.name).length * 8.2;
    if (tw > w - 16) {
      title.setAttribute("textLength", w - 16);
      title.setAttribute("lengthAdjust", "spacingAndGlyphs");
    }

    var hh = mk("rect", {
      class: "hit", x: x, y: y, width: w, height: R_HEAD,
      "data-kind": "rtable", "data-id": t.id
    }, g);
    hh.addEventListener("pointerdown", function (ev) { this.startDragR(ev, t); }.bind(this));
    hh.addEventListener("dblclick", function (ev) {
      ev.stopPropagation();
      if (this.rstate.mode === "link") return;
      this.select({ kind: "rtable", id: t.id });
      this.editTable(t);
    }.bind(this));

    if (!t.fields.length) {
      var nt = mk("text", {
        class: "rfield-type", x: x + w / 2, y: y + R_HEAD + R_ROW / 2,
        "text-anchor": "middle"
      }, g);
      nt.textContent = "(nincs mező)";
    }

    for (i = 0; i < t.fields.length; i++) {
      var f = t.fields[i], ry = y + R_HEAD + i * R_ROW, mid = ry + R_ROW / 2;
      if (i > 0) mk("line", { class: "rrow-line", x1: x + 1, y1: ry, x2: x + w - 1, y2: ry }, g);
      var selF = this.isSel("rfield", f.id, t.id);
      var gf = mk("g", {
        class: "rfield" + (f.pk ? " pk" : "") + (f.fk ? " fk" : "") + (selF ? " sel" : ""),
        "data-tip": "rfield"
      }, g);
      mk("rect", { class: "rfield-bg", x: x + 1, y: ry, width: w - 2, height: R_ROW }, gf);
      mk("rect", {
        class: "hit", x: x, y: ry, width: w, height: R_ROW,
        "data-kind": "rfield", "data-id": f.id, "data-owner": t.id
      }, gf);

      var badgeArea = (f.pk ? 25 : 0) + (f.fk ? 25 : 0);
      var avail = w - 24 - badgeArea;
      var typeW = String(f.type || "").length * 6.1;
      var nameW = String(f.name || "").length * 6.9;
      var typeShare = Math.min(typeW, Math.min(88, avail * 0.45));
      var nameShare = Math.max(24, avail - typeShare - 8);

      var bn = mk("text", { class: "rfield-name", x: x + 10, y: mid }, gf);
      bn.textContent = f.name;
      if (nameW > nameShare) {
        bn.setAttribute("textLength", nameShare);
        bn.setAttribute("lengthAdjust", "spacingAndGlyphs");
      }
      var typeRight = x + w - 8 - badgeArea - 6;
      var bt = mk("text", { class: "rfield-type", x: typeRight, y: mid }, gf);
      bt.textContent = f.type || "";
      if (typeW > typeShare) {
        bt.setAttribute("textLength", typeShare);
        bt.setAttribute("lengthAdjust", "spacingAndGlyphs");
      }

      var bx = x + w - 8 - badgeArea;
      if (f.pk) {
        var gp = mk("g", { class: "rbadge pk", "data-tip": "rpk" }, gf);
        mk("rect", { x: bx, y: mid - 7.5, width: 22, height: 15, rx: 3 }, gp);
        var tp = mk("text", { x: bx + 11, y: mid + 0.5 }, gp);
        tp.textContent = "PK";
        bx += 25;
      }
      if (f.fk) {
        var gk = mk("g", { class: "rbadge fk", "data-tip": "rfk" }, gf);
        mk("rect", { x: bx, y: mid - 7.5, width: 22, height: 15, rx: 3 }, gk);
        var tk = mk("text", { x: bx + 11, y: mid + 0.5 }, gk);
        tk.textContent = "FK";
      }

      (function (table, field) {
        function pick(ev) {
          if (this.rstate.mode === "link") {
            var pw = this.toWorld(ev.clientX, ev.clientY);
            var ports = this.rPorts(table, field);
            var side = pw.x < table.x + this.tableWidth(table) / 2 ? 0 : 1;
            this.startLinkR(table, ev, field, ports[side]);
            return;
          }
          ev.stopPropagation();
          if (this.isDouble("rfield", field.id)) {
            this.select({ kind: "rfield", id: field.id, owner: table.id });
            this.editField(table, field);
            return;
          }
          this.select({ kind: "rfield", id: field.id, owner: table.id });
        }
        gf.addEventListener("pointerdown", pick.bind(this));
        gf.addEventListener("dblclick", function (ev) {
          ev.stopPropagation();
          if (this.rstate.mode === "link") return;
          this.select({ kind: "rfield", id: field.id, owner: table.id });
          this.editField(table, field);
        }.bind(this));
      }).call(this, t, f);
    }
  };

  // Kapcsolat módban: zöld fogópontok a táblák fejlécében és minden mező két végén.
  EKEditor.prototype.drawRLinkHandles = function () {
    var rs = this.rstate, i, j, k;
    for (i = 0; i < rs.tables.length; i++) {
      (function (self, t) {
        var w = self.tableWidth(t);
        var h = mk("circle", {
          class: "link-handle", cx: t.x + w - 12, cy: t.y + R_HEAD / 2, r: 7,
          fill: "#7ee787", stroke: "#04212e", "stroke-width": 2,
          "data-handle": "table", "data-tip": "rlink"
        }, self.world);
        h.addEventListener("pointerdown", function (ev) {
          ev.stopPropagation();
          self.startLinkR(t, ev);
        });
        for (j = 0; j < t.fields.length; j++) {
          (function (f) {
            var ports = self.rPorts(t, f);
            for (k = 0; k < ports.length; k++) {
              (function (port) {
                var c = mk("circle", {
                  class: "link-handle", cx: port.x, cy: port.y, r: 5.5,
                  fill: "#7ee787", stroke: "#04212e", "stroke-width": 2,
                  "data-handle": "field", "data-field": f.id, "data-tip": "rlink"
                }, self.world);
                c.addEventListener("pointerdown", function (ev) {
                  ev.stopPropagation();
                  self.startLinkR(t, ev, f, port);
                });
              })(ports[k]);
            }
          })(t.fields[j]);
        }
      })(this, rs.tables[i]);
    }
  };

  /* --- R-modell szerkesztés --- */
  EKEditor.prototype.hitTable = function (clientX, clientY) {
    var p = this.toWorld(clientX, clientY), list = this.rstate.tables;
    for (var i = list.length - 1; i >= 0; i--) {
      var b = this.tableBox(list[i]);
      if (p.x >= b.minX && p.x <= b.maxX && p.y >= b.minY && p.y <= b.maxY) return list[i];
    }
    return null;
  };
  EKEditor.prototype.viewBoundsR = function () {
    var r = this.svg.getBoundingClientRect();
    var p1 = this.toWorld(r.left, r.top), p2 = this.toWorld(r.left + r.width, r.top + r.height);
    return {
      minX: Math.min(p1.x, p2.x), minY: Math.min(p1.y, p2.y),
      maxX: Math.max(p1.x, p2.x), maxY: Math.max(p1.y, p2.y)
    };
  };
  EKEditor.prototype.findFreeSpotR = function (t, cx, cy) {
    var self = this, i, gap = 26;
    var tw = this.tableWidth(t), th = this.tableHeight(t);
    var boxes = [];
    for (i = 0; i < this.rstate.tables.length; i++) boxes.push(this.tableBox(this.rstate.tables[i]));
    var view = this.viewBoundsR(), margin = 12;

    function test(x, y) {
      var b = { minX: x - tw / 2, minY: y - th / 2, maxX: x + tw / 2, maxY: y + th / 2 };
      for (var j = 0; j < boxes.length; j++) {
        var o = boxes[j];
        if (b.minX < o.maxX + gap && b.maxX > o.minX - gap &&
            b.minY < o.maxY + gap && b.maxY > o.minY - gap) return null;
      }
      var inView = b.minX >= view.minX + margin && b.maxX <= view.maxX - margin &&
                   b.minY >= view.minY + margin && b.maxY <= view.maxY - margin;
      return { x: x - tw / 2, y: y - th / 2, inView: inView };
    }
    var hit = test(cx, cy);
    if (hit) return hit;

    var diag = Math.hypot(view.maxX - view.minX, view.maxY - view.minY);
    var corners = [[view.minX, view.minY], [view.maxX, view.minY],
                   [view.maxX, view.maxY], [view.minX, view.maxY]];
    var maxR = diag;
    for (i = 0; i < corners.length; i++)
      maxR = Math.max(maxR, Math.hypot(corners[i][0] - cx, corners[i][1] - cy));
    maxR = Math.min(5000, maxR + 100);

    var bestAny = null, bestIn = null, rad, k, count, ang, res;
    for (rad = 60; rad <= maxR; rad += 48) {
      count = Math.max(12, Math.round(2 * Math.PI * rad / 48));
      for (k = 0; k < count; k++) {
        ang = -Math.PI / 2 + k * (2 * Math.PI / count);
        res = test(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad);
        if (!res) continue;
        if (res.inView) { bestIn = res; break; }
        if (!bestAny) bestAny = res;
      }
      if (bestIn) break;
    }
    if (bestIn) return bestIn;
    if (bestAny) return bestAny;
    return { x: cx - tw / 2, y: cy - th / 2, inView: false };
  };
  EKEditor.prototype.addTable = function (cx, cy) {
    if (cx === undefined) cx = 300;
    if (cy === undefined) cy = 220;
    var names = {}, i, n = 1, name;
    for (i = 0; i < this.rstate.tables.length; i++) names[this.rstate.tables[i].name] = 1;
    do { name = "Tábla" + n; n++; } while (names[name]);
    var t = {
      id: this.uidR(), name: name, x: 0, y: 0,
      fields: [
        { id: this.uidR(), name: "id", type: "INT", pk: true, fk: false },
        { id: this.uidR(), name: "név", type: "VARCHAR(100)", pk: false, fk: false },
        { id: this.uidR(), name: "dátum", type: "DATE", pk: false, fk: false },
        { id: this.uidR(), name: "leírás", type: "TEXT", pk: false, fk: false }
      ]
    };
    var spot = this.findFreeSpotR(t, cx, cy);
    t.x = fmt(spot.x); t.y = fmt(spot.y);
    this.rstate.tables.push(t);
    this.touch();
    this.select({ kind: "rtable", id: t.id });
    if (!spot.inView) this.fit();
    this.editTable(t);
    return t;
  };
  // a megnőtt tábla alatti táblákat lejjebb tolja, hogy ne fedjék egymást
  EKEditor.prototype.pushTablesBelowR = function () {
    var ts = this.rstate.tables, gap = 24, iter, i, j;
    for (iter = 0; iter < 12; iter++) {
      var moved = false;
      var order = ts.slice().sort(function (a, b) { return a.y - b.y; });
      for (i = 0; i < order.length; i++) {
        for (j = i + 1; j < order.length; j++) {
          var A = this.tableBox(order[i]), B = this.tableBox(order[j]);
          if (A.minX < B.maxX + gap && A.maxX > B.minX - gap &&
              A.minY < B.maxY + gap && A.maxY > B.minY - gap) {
            var shift = A.maxY + gap - B.minY;
            if (shift > 0.5) { order[j].y = fmt(order[j].y + shift); moved = true; }
          }
        }
      }
      if (!moved) break;
    }
  };
  EKEditor.prototype.addFieldToSelected = function () {
    var sel = this.rstate.selected;
    var table = sel && sel.kind === "rtable" ? this.rtable(sel.id)
              : sel && sel.kind === "rfield" ? this.rtable(sel.owner) : null;
    if (!table) { this.flash("Előbb jelölj ki egy táblát."); return; }
    var used = {}, n = 1, name;
    table.fields.forEach(function (f) { used[f.name] = 1; });
    do { name = "mező" + n; n++; } while (used[name]);
    var f = { id: this.uidR(), name: name, type: "VARCHAR(100)", pk: false, fk: false };
    table.fields.push(f);
    this.pushTablesBelowR();
    this.touch();
    this.select({ kind: "rfield", id: f.id, owner: table.id });
    var vb = this.viewBoundsR(), box = this.tableBox(table);
    if (box.minX < vb.minX || box.maxX > vb.maxX || box.minY < vb.minY || box.maxY > vb.maxY)
      this.fit();
    setTimeout(function () { this.editField(table, f); }.bind(this), 0);
  };
  EKEditor.prototype.deleteSelectedR = function () {
    var sel = this.rstate.selected, rs = this.rstate, i, j;
    if (!sel) return;
    if (sel.kind === "rtable") {
      rs.tables = rs.tables.filter(function (t) { return t.id !== sel.id; });
      rs.edges = rs.edges.filter(function (e) { return e.a !== sel.id && e.b !== sel.id; });
      for (i = 0; i < rs.tables.length; i++) {
        for (j = 0; j < rs.tables[i].fields.length; j++) {
          var f = rs.tables[i].fields[j];
          if (f.ref === sel.id) { delete f.ref; delete f.refField; }
        }
      }
    } else if (sel.kind === "rfield") {
      var t = this.rtable(sel.owner);
      if (t) t.fields = t.fields.filter(function (f) { return f.id !== sel.id; });
      rs.edges = rs.edges.filter(function (e) {
        return !((e.a === sel.owner && e.aField === sel.id) ||
                 (e.b === sel.owner && e.bField === sel.id));
      });
      for (i = 0; i < rs.tables.length; i++) {
        for (j = 0; j < rs.tables[i].fields.length; j++) {
          var rf = rs.tables[i].fields[j];
          if (rf.refField === sel.id) delete rf.refField;
        }
      }
    } else if (sel.kind === "redge") {
      rs.edges = rs.edges.filter(function (e) { return e.id !== sel.id; });
    }
    this.touch();
    this.select(null);
  };
  EKEditor.prototype.editTable = function (t) {
    var w = this.tableWidth(t);
    this.openOverlay(t.x + 6, t.y + 4, w - 12, R_HEAD - 8, t.name, function (val) {
      t.name = (val || "").trim() || "Tábla";
      this.touch(); this.render(); this.renderProps();
    }.bind(this));
  };
  EKEditor.prototype.editField = function (table, f) {
    var idx = table.fields.indexOf(f);
    if (idx < 0) return;
    var w = this.tableWidth(table);
    var y = table.y + R_HEAD + idx * R_ROW;
    this.openOverlay(table.x + 8, y + 2, w - 16, R_ROW - 4, f.name, function (val) {
      f.name = (val || "").trim() || "mező";
      this.touch(); this.render(); this.renderProps();
    }.bind(this));
  };
  EKEditor.prototype.startDragR = function (ev, table) {
    if (ev.button !== 0 || this.state.spaceDown) return;
    if (this.rstate.mode === "link") { this.startLinkR(table, ev); return; }
    ev.stopPropagation();
    if (this.isDouble("rtable", table.id)) {
      this.select({ kind: "rtable", id: table.id });
      this.editTable(table);
      return;
    }
    this.select({ kind: "rtable", id: table.id });
    var p = this.toWorld(ev.clientX, ev.clientY);
    this.rstate.drag = {
      kind: "rmove", table: table,
      dx: table.x - p.x, dy: table.y - p.y, moved: false
    };
    this.capture(ev);
  };
  EKEditor.prototype.startLinkR = function (table, ev, field, port) {
    if (this.state.spaceDown) return;
    ev.stopPropagation();
    var w = this.tableWidth(table), h = this.tableHeight(table);
    var fa = field || null;
    var sx, sy;
    if (port) { sx = port.x; sy = port.y; }
    else { sx = table.x + w - 12; sy = table.y + R_HEAD / 2; }
    if (fa) this.select({ kind: "rfield", id: fa.id, owner: table.id });
    else this.select({ kind: "rtable", id: table.id });
    this.rstate.drag = {
      kind: "rlink", a: table, aField: fa ? fa.id : null,
      fromHeader: !fa, sx: sx, sy: sy, x: sx, y: sy
    };
    this.capture(ev);
  };

  /* --- R-modell mentés / betöltés --- */
  EKEditor.prototype.serializeR = function () {
    var rs = this.rstate;
    return {
      version: 2,
      tables: rs.tables,
      edges: rs.edges,
      nextId: rs.nextId
    };
  };
  EKEditor.prototype.toJSONR = function () {
    var out = this.serializeR();
    out.theme = "light";
    return out;
  };
  EKEditor.prototype.normalizeR = function (data) {
    var rs = this.rstate, i, j;
    data = data || {};
    rs.tables = Array.isArray(data.tables) ? data.tables : [];
    rs.edges = Array.isArray(data.edges) ? data.edges : [];
    rs.selected = null;
    rs.drag = null;
    rs.nextId = data.nextId || 1;
    for (i = 0; i < rs.tables.length; i++) {
      var t = rs.tables[i];
      if (!t.id) t.id = this.uidR();
      if (!t.name) t.name = "Tábla";
      if (typeof t.x !== "number") t.x = 80 + (i % 4) * 300;
      if (typeof t.y !== "number") t.y = 80 + Math.floor(i / 4) * 220;
      if (!Array.isArray(t.fields)) t.fields = [];
      for (j = 0; j < t.fields.length; j++) {
        var f = t.fields[j];
        if (!f.id) f.id = this.uidR();
        if (!f.name) f.name = "mező";
        if (!f.type) f.type = "VARCHAR(100)";
        // a régi, méretes INT/TEXT alakok szabványosítása (INT(4) → INT, TEXT(1000) → TEXT)
        f.type = String(f.type).replace(/^\s*(INT|TEXT)\s*\(\s*\d+\s*\)\s*$/i, function (m, t) {
          return t.toUpperCase();
        });
        f.pk = !!f.pk;
        f.fk = !!f.fk;
        if (!f.fk) { delete f.ref; delete f.refField; }
      }
    }
    for (i = 0; i < rs.tables.length; i++) {
      for (j = 0; j < rs.tables[i].fields.length; j++) {
        var ff = rs.tables[i].fields[j];
        if (ff.ref) {
          var rt = this.rtable(ff.ref);
          if (!rt) { delete ff.ref; delete ff.refField; }
          else if (ff.refField && !this.rFieldOf(rt, ff.refField)) delete ff.refField;
          else if (!ff.refField) {
            var rpk = this.rDefField(rt, "one", null);
            if (rpk) ff.refField = rpk.id;
          }
        } else {
          delete ff.refField;
        }
      }
    }
    for (i = 0; i < rs.edges.length; i++) {
      var e = rs.edges[i];
      if (!e.id) e.id = this.uidR();
      if (!e.a || !e.b || e.a === e.b || !this.rtable(e.a) || !this.rtable(e.b)) {
        rs.edges.splice(i, 1); i--; continue;
      }
      var ta = this.rtable(e.a), tb = this.rtable(e.b);
      var fa = this.rFieldOf(ta, e.aField), fb = this.rFieldOf(tb, e.bField);
      if (!fa) { fa = this.rDefField(ta, "one", tb); e.aField = fa ? fa.id : null; }
      if (!fb) { fb = this.rDefField(tb, "many", ta); e.bField = fb ? fb.id : null; }
      e.aCard = RCARDS.indexOf(e.aCard) >= 0 ? e.aCard : "1";
      e.bCard = RCARDS.indexOf(e.bCard) >= 0 ? e.bCard : "\u221e";
      this.rEnforcePkOne(e);
    }
    var max = 0;
    var scan = function (id) {
      var n = parseInt(String(id || "").replace(/^[a-z]+/i, ""), 10);
      if (!isNaN(n) && n > max) max = n;
    };
    for (i = 0; i < rs.tables.length; i++) {
      scan(rs.tables[i].id);
      for (j = 0; j < rs.tables[i].fields.length; j++) scan(rs.tables[i].fields[j].id);
    }
    for (i = 0; i < rs.edges.length; i++) scan(rs.edges[i].id);
    if (rs.nextId <= max) rs.nextId = max + 1;
  };
  EKEditor.prototype.loadR = function (silent) {
    try {
      var raw = localStorage.getItem(STORE_R_KEY);
      if (!raw) return false;
      this.normalizeR(JSON.parse(raw));
      return this.rstate.tables.length > 0 || this.rstate.edges.length > 0;
    } catch (err) {
      if (!silent) this.flash("A mentett R-modell sérült.");
      return false;
    }
  };
  EKEditor.prototype.seedR = function () {
    this.rstate.nextId = 1;
    // 4 táblás minta: a Személy PK-jára több kapcsolat is mutat,
    // a Hallgató és az Oktató 1 : 1-ben, a Kurzus 1 : ∞-ben kapcsolódik.
    var t1 = {
      id: this.uidR(), name: "Személy", x: 70, y: 90,
      fields: [
        { id: this.uidR(), name: "id", type: "INT", pk: true, fk: false },
        { id: this.uidR(), name: "név", type: "VARCHAR(100)", pk: false, fk: false },
        { id: this.uidR(), name: "cím", type: "VARCHAR(150)", pk: false, fk: false },
        { id: this.uidR(), name: "telefon", type: "VARCHAR(30)", pk: false, fk: false }
      ]
    };
    var t2 = {
      id: this.uidR(), name: "Hallgató", x: 70, y: 390,
      fields: [
        { id: this.uidR(), name: "szemely_id", type: "INT", pk: true, fk: true,
          ref: t1.id, refField: t1.fields[0].id },
        { id: this.uidR(), name: "szak", type: "VARCHAR(80)", pk: false, fk: false },
        { id: this.uidR(), name: "évfolyam", type: "INT", pk: false, fk: false }
      ]
    };
    var t3 = {
      id: this.uidR(), name: "Oktató", x: 600, y: 90,
      fields: [
        { id: this.uidR(), name: "szemely_id", type: "INT", pk: true, fk: true,
          ref: t1.id, refField: t1.fields[0].id },
        { id: this.uidR(), name: "tanszék", type: "VARCHAR(100)", pk: false, fk: false },
        { id: this.uidR(), name: "beosztás", type: "VARCHAR(60)", pk: false, fk: false }
      ]
    };
    var t4 = {
      id: this.uidR(), name: "Kurzus", x: 600, y: 390,
      fields: [
        { id: this.uidR(), name: "id", type: "INT", pk: true, fk: false },
        { id: this.uidR(), name: "oktato_id", type: "INT", pk: false, fk: true,
          ref: t3.id, refField: t3.fields[0].id },
        { id: this.uidR(), name: "cím", type: "VARCHAR(120)", pk: false, fk: false },
        { id: this.uidR(), name: "kredit", type: "INT", pk: false, fk: false },
        { id: this.uidR(), name: "leírás", type: "TEXT", pk: false, fk: false }
      ]
    };
    this.rstate.tables = [t1, t2, t3, t4];
    this.rstate.edges = [
      { id: this.uidR(), a: t1.id, aField: t1.fields[0].id, b: t2.id, bField: t2.fields[0].id,
        aCard: "1", bCard: "1" },
      { id: this.uidR(), a: t1.id, aField: t1.fields[0].id, b: t3.id, bField: t3.fields[0].id,
        aCard: "1", bCard: "1" },
      { id: this.uidR(), a: t3.id, aField: t3.fields[0].id, b: t4.id, bField: t4.fields[1].id,
        aCard: "1", bCard: "\u221e" }
    ];
    this.rstate.selected = null;
  };

  /* --- R-modell oldalsáv --- */
  EKEditor.prototype.cardOptionsR = function (value, lock) {
    if (lock) return '<option value="1" selected>1</option>';
    var v = RCARDS.indexOf(value) >= 0 ? value : "1";
    return RCARDS.map(function (c) {
      return '<option value="' + c + '"' + (c === v ? " selected" : "") + ">" + c + "</option>";
    }).join("");
  };
  EKEditor.prototype.fieldOptionsR = function (t, selectedId) {
    var fs = (t && t.fields) || [], i, has = false, out = "";
    for (i = 0; i < fs.length; i++) if (fs[i].id === selectedId) has = true;
    if (!fs.length) return '<option value="">– nincs mező –</option>';
    if (!has) out += '<option value="">– nincs –</option>';
    for (i = 0; i < fs.length; i++) {
      var f = fs[i];
      out += '<option value="' + esc(f.id) + '"' + (f.id === selectedId ? " selected" : "") + ">" +
        esc(f.name) + (f.pk ? " (PK)" : "") + (f.fk ? " (FK)" : "") + "</option>";
    }
    return out;
  };
  EKEditor.prototype.renderPropsR = function () {
    var rs = this.rstate, box = this.props, sel = rs.selected;
    if (!sel) {
      box.innerHTML =
        '<div class="hint">Nincs kijelölés.<br>Kattints táblára, mezőre vagy kapcsolatra.</div>' +
        '<div class="file-row" style="margin-top:10px">' +
        '<button data-act="rseed">Példa</button>' +
        '<button data-act="rclear">Üres vászon</button>' +
        '<button data-act="rload-saved" title="Legutóbb mentett R-modell betöltése a böngészőből">Mentett</button></div>';
      box.querySelector('[data-act="rseed"]').onclick = function () {
        this.seedR(); this.touch(); this.select(null); this.fit();
      }.bind(this);
      box.querySelector('[data-act="rclear"]').onclick = function () {
        if (!window.confirm("Biztosan törlöd a teljes R-modellt?")) return;
        this.normalizeR({ tables: [], edges: [] });
        this.touch(); this.select(null); this.render();
      }.bind(this);
      box.querySelector('[data-act="rload-saved"]').onclick = function () {
        if (this.loadR(false)) { this.select(null); this.fit(); this.flash("Betöltve a böngészőből."); }
        else this.flash("Nincs mentett R-modell ebben a böngészőben.");
      }.bind(this);
      return;
    }

    if (sel.kind === "rtable") {
      var t = this.rtable(sel.id);
      if (!t) { this.select(null); return; }
      var pkCount = t.fields.filter(function (f) { return f.pk; }).length;
      box.innerHTML =
        '<table>' +
        '<tr><td>Tábla neve</td><td></td></tr>' +
        '<tr><td colspan="2"><input data-f="tname" value="' + esc(t.name) + '"></td></tr>' +
        '<tr><td>Mezők</td><td>' + t.fields.length + ' db</td></tr>' +
        '<tr><td>Elsődleges kulcs</td><td>' + pkCount + ' db</td></tr>' +
        '</table>' +
        '<div class="hint" style="margin-top:8px">Relációs tábla: felül a név, alatta a mezők a típusukkal és a PK / FK jelöléssel.</div>' +
        '<div class="file-row" style="margin-top:10px">' +
        '<button data-act="add-field">+ Mező</button>' +
        '<button data-act="del">Törlés</button></div>' +
        '<div class="hint" style="margin-top:8px">A táblát a fejlécénél húzva mozgathatod. Kattints egy mezőre a szerkesztéshez.</div>';
      var ti = box.querySelector('[data-f="tname"]');
      ti.oninput = function () { t.name = ti.value; this.touch(); this.render(); }.bind(this);
      ti.onchange = function () { this.renderProps(); }.bind(this);
      box.querySelector('[data-act="add-field"]').onclick = this.addFieldToSelected.bind(this);
      box.querySelector('[data-act="del"]').onclick = this.deleteSelected.bind(this);
      return;
    }

    if (sel.kind === "rfield") {
      var owner = this.rtable(sel.owner);
      var f = owner && owner.fields.filter(function (x) { return x.id === sel.id; })[0];
      if (!owner || !f) { this.select(null); return; }
      var self = this, others = rs.tables.filter(function (x) { return x.id !== owner.id; });
      var refOpts = '<option value="">– nincs –</option>' + others.map(function (x) {
        return '<option value="' + esc(x.id) + '"' + (f.ref === x.id ? " selected" : "") + '>' +
          esc(x.name) + '</option>';
      }).join("");
      var refTable = f.ref ? this.rtable(f.ref) : null;
      box.innerHTML =
        '<table>' +
        '<tr><td>Mező neve</td><td></td></tr>' +
        '<tr><td colspan="2"><input data-f="fname" value="' + esc(f.name) + '"></td></tr>' +
        '<tr><td>Típus</td><td></td></tr>' +
        '<tr><td colspan="2"><input data-f="ftype" list="ek-rtypes-' + this.id + '" value="' +
          esc(f.type || "") + '" placeholder="pl. VARCHAR(100)"></td></tr>' +
        '<tr><td>Elsődleges kulcs (PK)</td><td><input type="checkbox" data-f="fpk"' +
          (f.pk ? " checked" : "") + '></td></tr>' +
        '<tr><td>Idegen kulcs (FK)</td><td><input type="checkbox" data-f="ffk"' +
          (f.fk ? " checked" : "") + '></td></tr>' +
        (f.fk ? '<tr><td>Hivatkozott tábla</td><td><select data-f="fref">' + refOpts + '</select></td></tr>' : '') +
        (f.fk && refTable ? '<tr><td>Hivatkozott mező</td><td><select data-f="frefField">' +
          this.fieldOptionsR(refTable, f.refField) + '</select></td></tr>' : '') +
        '<tr><td>Tábla</td><td>' + esc(owner.name) + '</td></tr>' +
        '</table>' +
        '<datalist id="ek-rtypes-' + this.id + '">' + RTYPES.map(function (x) {
          return '<option value="' + x + '">';
        }).join("") + '</datalist>' +
        '<div class="hint" style="margin-top:8px">' +
          (f.pk ? "Elsődleges kulcs: aláhúzott név és PK jelzés. " : "") +
          (f.fk ? "Idegen kulcs: FK jelzés" +
            (f.ref && this.rtable(f.ref) ? " (" + esc(this.rtable(f.ref).name) + ")" : "") + ". " : "") +
          (f.fk ? "A hivatkozott tábla és mező kiválasztásakor a kapcsolat vonala automatikusan megrajzolódik. " : "") +
          (!f.pk && !f.fk ? "Mező névvel és SQL típussal." : "") +
        '</div>' +
        '<div class="file-row" style="margin-top:10px"><button data-act="del">Törlés</button></div>';
      var fn = box.querySelector('[data-f="fname"]');
      fn.oninput = function () { f.name = fn.value; this.touch(); this.render(); }.bind(this);
      fn.onchange = function () { this.renderProps(); }.bind(this);
      var ft = box.querySelector('[data-f="ftype"]');
      ft.oninput = function () { f.type = ft.value; this.touch(); this.render(); }.bind(this);
      ft.onchange = function () { this.renderProps(); }.bind(this);
      box.querySelector('[data-f="fpk"]').onchange = function (ev) {
        f.pk = ev.target.checked;
        this.rPkChanged();
        this.touch(); this.render(); this.renderProps();
      }.bind(this);
      box.querySelector('[data-f="ffk"]').onchange = function (ev) {
        f.fk = ev.target.checked;
        if (!f.fk) {
          this.rDropFkEdge(owner, f, f.ref, f.refField);
          delete f.ref; delete f.refField;
        }
        this.touch(); this.render(); this.renderProps();
      }.bind(this);
      var fr = box.querySelector('[data-f="fref"]');
      if (fr) fr.onchange = function (ev) {
        var oldT = f.ref ? this.rtable(f.ref) : null;
        var oldF = oldT && this.rFieldOf(oldT, f.refField);
        if (ev.target.value) {
          var rt = this.rtable(ev.target.value);
          var pkf = rt && this.rDefField(rt, "one", null);
          if (oldT && oldF && !(oldT.id === ev.target.value && pkf && oldF.id === pkf.id)) {
            this.rDropFkEdge(owner, f, oldT.id, oldF.id);
          }
          f.ref = ev.target.value;
          f.refField = pkf ? pkf.id : null;
          if (!f.refField) delete f.refField;
          this.rSyncFkEdge(owner, f);
        } else {
          if (oldT && oldF) this.rDropFkEdge(owner, f, oldT.id, oldF.id);
          delete f.ref; delete f.refField;
        }
        this.touch(); this.render(); this.renderProps();
      }.bind(this);
      var frf = box.querySelector('[data-f="frefField"]');
      if (frf) frf.onchange = function (ev) {
        var oldId = f.refField;
        if (ev.target.value) {
          if (oldId && oldId !== ev.target.value) this.rDropFkEdge(owner, f, f.ref, oldId);
          f.refField = ev.target.value;
          this.rSyncFkEdge(owner, f);
        } else {
          if (oldId) this.rDropFkEdge(owner, f, f.ref, oldId);
          delete f.refField;
        }
        this.touch(); this.render(); this.renderProps();
      }.bind(this);
      box.querySelector('[data-act="del"]').onclick = this.deleteSelected.bind(this);
      return;
    }

    if (sel.kind === "redge") {
      var ed = this.redge(sel.id);
      if (!ed) { this.select(null); return; }
      var ta = this.rtable(ed.a), tb = this.rtable(ed.b);
      var fa = this.rFieldOf(ta, ed.aField), fb = this.rFieldOf(tb, ed.bField);
      var pkLock = !!(fa && fb && fa.pk && fb.pk);
      var rowHtml = "";
      var selfE = this;
      [["a", "A", ta, ed.aField, ed.aCard], ["b", "B", tb, ed.bField, ed.bCard]].forEach(function (it) {
        rowHtml +=
          '<div class="endrow">' +
            '<span class="endtag">' + it[1] + '</span>' +
            '<div class="endcol">' +
              '<span class="endname">' + esc(it[2] ? it[2].name : "?") + '</span>' +
              '<select data-f="' + it[0] + 'Field" title="Összekapcsolt mező">' +
                selfE.fieldOptionsR(it[2], it[3]) + '</select>' +
            '</div>' +
            '<select data-f="' + it[0] + 'Card" title="' +
              (pkLock ? "Két PK mező között csak 1 : 1" : "Számosság") + '"' +
              (pkLock ? ' disabled' : '') + '>' +
              selfE.cardOptionsR(it[4], pkLock) + '</select>' +
          '</div>';
      });
      box.innerHTML =
        '<div class="hint" style="margin:0 0 2px"><span class="typetag">' +
          esc(ed.aCard) + ' : ' + esc(ed.bCard) + '</span> · két mező kapcsolata</div>' +
        '<div class="ends">' + rowHtml + '</div>' +
        '<div class="dirbox" style="margin-top:10px">' +
        '<div class="dirends" style="margin-bottom:0"><span>' +
          esc((ta ? ta.name : "?") + (fa ? "." + fa.name : "")) + '</span><b>' +
          esc(ed.aCard + ' : ' + ed.bCard) + '</b><span>' +
          esc((tb ? tb.name : "?") + (fb ? "." + fb.name : "")) + '</span></div></div>' +
        '<div class="hint" style="margin-top:8px">' +
          (pkLock ? 'Két PK mező között csak 1 : 1 kapcsolat lehet. ' : '') +
          'A vonal a kiválasztott két mezőből indul és oda fut be. ' +
          'A varjúláb (több ágú jel) a „több” oldalt, a nyíl az „egy” oldalt jelöli. ' +
          '1 : 1 esetén csak a PK oldalon van nyíl, a másik oldalon sima vonal. ' +
          'A vonalon lévő 1 / ∞ jelre kattintva is váltható a számosság.</div>' +
        '<div class="file-row" style="margin-top:10px"><button data-act="del">Törlés</button></div>';
      var selfC = this;
      ["a", "b"].forEach(function (k) {
        var sw = box.querySelector('[data-f="' + k + 'Card"]');
        sw.onchange = function (ev) {
          ed[k + "Card"] = ev.target.value;
          selfC.rEnforcePkOne(ed);
          selfC.touch(); selfC.render(); selfC.renderProps();
        };
        var sf = box.querySelector('[data-f="' + k + 'Field"]');
        if (sf) sf.onchange = function (ev) {
          ed[k + "Field"] = ev.target.value || null;
          selfC.rEnforcePkOne(ed);
          selfC.touch(); selfC.render(); selfC.renderProps();
        };
      });
      box.querySelector('[data-act="del"]').onclick = this.deleteSelected.bind(this);
    }
  };

  /* --- R-modell kép-export (mindig világos) --- */
  EKEditor.prototype.svgExportR = function () {
    var b = this.boundsR();
    if (!b) return null;
    var pad = 36;
    var w = Math.max(40, b.maxX - b.minX + pad * 2);
    var h = Math.max(40, b.maxY - b.minY + pad * 2);
    var clone = this.world.cloneNode(true);
    clone.removeAttribute("transform");
    var grid = clone.querySelector('rect[fill^="url("]');
    if (grid) grid.remove();
    var hits = clone.querySelectorAll(".hit, .link-handle"), i;
    for (i = 0; i < hits.length; i++) hits[i].remove();
    var sels = clone.querySelectorAll(".sel");
    for (i = 0; i < sels.length; i++) sels[i].classList.remove("sel");
    var inner = clone.innerHTML;
    var css = [
      'rect.ek-bg{fill:#ffffff}',
      'text{font-family:"Segoe UI",system-ui,sans-serif}',
      '.rtable-box{fill:#ffffff;stroke:#2f5d7f;stroke-width:1.8}',
      '.rtable-head{fill:#dbe9f4;stroke:#2f5d7f;stroke-width:1.8}',
      '.rtable-title{fill:#16202b;font-weight:700;font-size:13px;text-anchor:middle;dominant-baseline:middle}',
      '.rrow-line{stroke:#d3dce7;stroke-width:1}',
      '.rfield-bg{fill:transparent}',
      '.rfield-name{fill:#16202b;font-size:12px;text-anchor:start;dominant-baseline:middle}',
      '.rfield.pk .rfield-name{fill:#a35c00;font-weight:600;text-decoration:underline}',
      '.rfield-type{fill:#58708a;font-size:11px;text-anchor:end;dominant-baseline:middle}',
      '.rbadge rect{stroke-width:1}',
      '.rbadge text{font-size:8.5px;font-weight:700;text-anchor:middle;dominant-baseline:middle}',
      '.rbadge.pk rect{fill:#fff3e0;stroke:#a35c00}',
      '.rbadge.pk text{fill:#a35c00}',
      '.rbadge.fk rect{fill:#e6f6ec;stroke:#1e7f4f}',
      '.rbadge.fk text{fill:#1e7f4f}',
      '.redge-line{stroke:#4a7396;stroke-width:2;fill:none;stroke-linecap:round;stroke-linejoin:round}',
      '.redge-mark{stroke:#4a7396;stroke-width:2;fill:none;stroke-linecap:round;stroke-linejoin:round}',
      '.rcard-lbl{fill:#16202b;font-size:15px;font-weight:700;text-anchor:middle;' +
        'dominant-baseline:middle;paint-order:stroke;stroke:#ffffff;stroke-width:5px;' +
        'stroke-linejoin:round}',
      '.hit{fill:none;stroke:none}'
    ].join('\n');
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + Math.round(w) +
      '" height="' + Math.round(h) + '" viewBox="0 0 ' + Math.round(w) + ' ' +
      Math.round(h) + '">' +
      '<style>' + css + '</style>' +
      '<rect class="ek-bg" x="0" y="0" width="100%" height="100%"/>' +
      '<g transform="translate(' + fmt(pad - b.minX) + ',' + fmt(pad - b.minY) + ')">' +
        inner +
      '</g></svg>';
  };

  EKEditor.prototype.download = function () {
    var isR = this.view === "r";
    var data = isR ? this.toJSONR() : this.toJSON();
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = isR ? "r-modell.json" : "ek-modell.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  };

  /* ------------------------------------------------------------------ */
  /* kép-export (mindig világos)                                         */
  /* ------------------------------------------------------------------ */
  // A vászon tartalmát önálló, világos SVG-vé alakítja – feladatlapba illesztéshez.
  EKEditor.prototype.svgExport = function () {
    if (this.view === "r") return this.svgExportR();
    var b = this.bounds();
    if (!b) return null;
    var pad = 36;
    var w = Math.max(40, b.maxX - b.minX + pad * 2);
    var h = Math.max(40, b.maxY - b.minY + pad * 2);

    // tiszta másolat: rácsháttér, kijelölés és kattintó sávok nélkül
    var clone = this.world.cloneNode(true);
    clone.removeAttribute("transform");
    var grid = clone.querySelector('rect[fill^="url("]');
    if (grid) grid.remove();
    var hits = clone.querySelectorAll(".hit");
    for (var i = 0; i < hits.length; i++) hits[i].remove();
    var sels = clone.querySelectorAll(".sel");
    for (i = 0; i < sels.length; i++) sels[i].classList.remove("sel");
    var inner = clone.innerHTML;
    var css = [
      'rect.ek-bg{fill:#ffffff}',
      'text{font-family:"Segoe UI",system-ui,sans-serif}',
      '.ent>rect:not(.hit){fill:#ffffff;stroke:#2f5d7f;stroke-width:2}',
      '.ent text{fill:#16202b;font-weight:600;font-size:14px;text-anchor:middle;dominant-baseline:middle}',
      '.ent.weak>rect.ent-outer{fill:none;stroke:#2f5d7f;stroke-width:1.6}',
      '.attr>ellipse:not(.hit){fill:#ffffff;stroke:#4a7396;stroke-width:1.6}',
      '.attr text{fill:#1d2b38;font-size:11.5px;text-anchor:middle;dominant-baseline:middle}',
      '.sub-line{stroke:#4a7396;stroke-width:2;fill:none}',
      '.attr.key>ellipse:not(.hit){stroke:#a35c00;stroke-width:2.2}',
      '.attr.key text{fill:#a35c00;text-decoration:underline}',
      '.attr.key.wkey text{text-decoration-style:dashed}',
      '.attr.multi>ellipse.attr-outer{fill:none;stroke:#4a7396;stroke-width:1.4}',
      '.attr.multi.key>ellipse.attr-outer{stroke:#a35c00}',
      '.attr.derived>ellipse:not(.hit){stroke-dasharray:5 4}',
      '.edge-line{stroke:#4a7396;stroke-width:2;fill:none}',
      '.part-line{stroke:#4a7396;stroke-width:2;fill:none}',
      '.rel-box{fill:#ffffff;stroke:#2f5d7f;stroke-width:2}',
      '.rel-inner{fill:none;stroke:#2f5d7f;stroke-width:1.6}',
      '.rel-name{fill:#16202b;font-weight:600;font-size:12px;text-anchor:middle;dominant-baseline:middle}',
      '.arrow-head{fill:#0b74b8}',
      '.card-lbl{fill:#16202b;font-size:12px;font-weight:600;text-anchor:middle;' +
        'dominant-baseline:middle;paint-order:stroke;stroke:#ffffff;stroke-width:5px;' +
        'stroke-linejoin:round}',
      '.hit{fill:none;stroke:none}',
      'g.sel>line,g.sel>polygon{stroke:#0b74b8}'
    ].join('\n');

    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + Math.round(w) +
      '" height="' + Math.round(h) + '" viewBox="0 0 ' + Math.round(w) + ' ' +
      Math.round(h) + '">' +
      '<style>' + css + '</style>' +
      '<rect class="ek-bg" x="0" y="0" width="100%" height="100%"/>' +
      '<g transform="translate(' + fmt(pad - b.minX) + ',' + fmt(pad - b.minY) + ')">' +
        inner +
      '</g></svg>';
  };

  EKEditor.prototype.downloadSVG = function () {
    var svg = this.svgExport();
    if (!svg) return;
    var blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = this.view === "r" ? "r-modell.svg" : "ek-modell.svg";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  };

  // PNG export 2× méretben, fehér háttérrel (feladatlapba, Wordbe illeszthető)
  EKEditor.prototype.downloadPNG = function () {
    var svg = this.svgExport();
    if (!svg) return;
    var b = this.view === "r" ? this.boundsR() : this.bounds(), pad = 36;
    if (!b) return;
    var fname = this.view === "r" ? "r-modell.png" : "ek-modell.png";
    var k = 2;
    var w = Math.round((b.maxX - b.minX + pad * 2) * k);
    var h = Math.round((b.maxY - b.minY + pad * 2) * k);
    var img = new Image();
    var url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    img.onload = function () {
      var cv = document.createElement("canvas");
      cv.width = w; cv.height = h;
      var ctx = cv.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      cv.toBlob(function (blob) {
        if (!blob) return;
        var u = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = u; a.download = fname;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(u); }, 1000);
      }, "image/png");
    };
    img.src = url;
  };

  EKEditor.prototype.upload = function (file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(String(reader.result));
        // a fájl tartalma dönti el, melyik vászonra való
        if (data && Array.isArray(data.tables) && !Array.isArray(data.entities)) {
          if (this.view !== "r") this.setView("r");
          this.normalizeR(data);
        } else if (data && Array.isArray(data.entities)) {
          if (this.view !== "ek") this.setView("ek");
          this.normalize(data);
        } else {
          this.flash("Nem érvényes JSON fájl.");
          return;
        }
        this.touch();
        this.select(null);
        this.fit();
      } catch (err) {
        this.flash("Nem érvényes JSON fájl.");
      }
    }.bind(this);
    reader.readAsText(file);
  };

  /* ------------------------------------------------------------------ */
  /* oldalsáv                                                           */
  /* ------------------------------------------------------------------ */
  EKEditor.prototype.renderProps = function () {
    if (this.view === "r") { this.renderPropsR(); return; }
    var s = this.state, box = this.props, sel = s.selected;
    if (!sel) {
      box.innerHTML =
        '<div class="hint">Nincs kijelölés.<br>Kattints egy egyedre, attribútumra vagy kapcsolatra.</div>' +
        '<div class="file-row" style="margin-top:10px">' +
        '<button data-act="seed">Példa</button>' +
        '<button data-act="clear">Üres vászon</button>' +
        '<button data-act="load-saved" title="Legutóbb mentett modell betöltése a böngészőből">Mentett</button></div>';
      box.querySelector('[data-act="seed"]').onclick = function () {
        this.seed(); this.touch(); this.select(null); this.fit();
      }.bind(this);
      box.querySelector('[data-act="clear"]').onclick = function () {
        if (!window.confirm("Biztosan törlöd a teljes modellt?")) return;
        this.normalize({ entities: [], edges: [] });
        this.touch(); this.select(null); this.render();
      }.bind(this);
      box.querySelector('[data-act="load-saved"]').onclick = function () {
        if (this.load(false)) { this.select(null); this.fit(); this.flash("Betöltve a böngészőből."); }
        else this.flash("Nincs mentett modell ebben a böngészőben.");
      }.bind(this);
      return;
    }

    if (sel.kind === "entity") {
      var ent = this.ent(sel.id);
      if (!ent) { this.select(null); return; }
      box.innerHTML =
        '<table><tr><td>Név</td><td></td></tr>' +
        '<tr><td colspan="2"><input data-f="name" value="' + esc(ent.name) + '"></td></tr>' +
        '<tr><td>Gyenge egyed</td><td><input type="checkbox" data-f="weak"' + (ent.weak ? " checked" : "") + '></td></tr>' +
        '<tr><td>Attribútumok</td><td>' + ent.attrs.length + ' db</td></tr>' +
        '<tr><td>Kulcs</td><td>' + ent.attrs.filter(function (a) { return a.key; }).length + ' db</td></tr>' +
        '</table>' +
        '<div class="hint" style="margin-top:8px">' +
          (ent.weak
            ? "Gyenge egyed: dupla téglalap. Azonosító kapcsolattal kösd a szülő egyedhez. A kulcsattribútuma részleges kulcs (szaggatott aláhúzás)."
            : "Önállóan nyilvántartott egyed: téglalap.") +
        '</div>' +
        '<div class="file-row" style="margin-top:10px">' +
        '<button data-act="add-attr">+ Attribútum</button>' +
        '<button data-act="del">Törlés</button></div>' +
        '<div class="hint" style="margin-top:8px">Húzd a vásznon a mozgatáshoz.</div>';
      var inp = box.querySelector('[data-f="name"]');
      inp.oninput = function () { ent.name = inp.value; this.touch(); this.render(); }.bind(this);
      inp.onchange = function () { this.renderProps(); }.bind(this);
      box.querySelector('[data-f="weak"]').onchange = function (ev) {
        ent.weak = ev.target.checked;
        this.touch(); this.render(); this.renderProps();
      }.bind(this);
      box.querySelector('[data-act="add-attr"]').onclick = this.addAttrToSelected.bind(this);
      box.querySelector('[data-act="del"]').onclick = this.deleteSelected.bind(this);
      return;
    }

    if (sel.kind === "attr") {
      var owner = this.ent(sel.owner);
      var at = owner && owner.attrs.filter(function (a) { return a.id === sel.id; })[0];
      if (!at) { this.select(null); return; }
      var isComp = at.kind === "composite";
      var slist = Array.isArray(at.subs) ? at.subs : [];
      var subsHtml = "";
      if (isComp) {
        subsHtml =
          '<div class="hint" style="margin:10px 0 4px">Alattribútumok (' + slist.length + ' db)</div>' +
          '<div class="sublist">' +
          slist.map(function (sb) {
            return '<div class="subrow">' +
              '<input data-sname="' + esc(sb.id) + '" value="' + esc(sb.name) + '" title="Alattribútum neve">' +
              '<button data-act="sub-x" data-sub="' + esc(sb.id) + '" title="Alattribútum törlése">×</button>' +
              '</div>';
          }).join("") +
          '</div>';
      }
      box.innerHTML =
        '<table>' +
        '<tr><td>Attribútum</td><td></td></tr>' +
        '<tr><td colspan="2"><input data-f="aname" value="' + esc(at.name) + '"></td></tr>' +
        '<tr><td>Fajta</td><td><select data-f="akind">' +
          ATTR_KINDS.map(function (k) {
            return '<option value="' + k + '"' +
              ((at.kind || "simple") === k ? " selected" : "") + ">" + ATTR_LABELS[k] + "</option>";
          }).join("") +
        '</select></td></tr>' +
        '<tr><td>Elsődleges kulcs</td><td><input type="checkbox" data-f="akey"' + (at.key ? " checked" : "") + '></td></tr>' +
        '<tr><td>Egyed</td><td>' + esc(owner.name) + '</td></tr>' +
        '</table>' +
        '<div class="hint" style="margin-top:8px">' +
          (isComp ? "Összetett: egyszerű ellipszis, alattribútumokkal (pl. cím → irányítószám, város, utca, házszám). Az „+ Alattribútum” gombbal adhatsz hozzá újat."
           : at.kind === "multi" ? "Többértékű: dupla ellipszis."
           : at.kind === "derived" ? "Származtatott: szaggatott ellipszis."
           : "Egyszerű: ellipszis.") +
          (at.key ? (owner.weak ? " Részleges kulcs (gyenge egyed): szaggatott aláhúzás."
                                : " Kulcs: aláhúzott.") : "") +
        '</div>' +
        subsHtml +
        '<div class="file-row" style="margin-top:10px">' +
        '<button data-act="attr-sub-add" title="Alattribútum hozzáadása">+ Alattribútum</button>' +
        '<button data-act="del">Törlés</button></div>';
      var ai = box.querySelector('[data-f="aname"]');
      ai.oninput = function () { at.name = ai.value; this.touch(); this.render(); }.bind(this);
      ai.onchange = function () { this.renderProps(); }.bind(this);
      box.querySelector('[data-f="akind"]').onchange = function (ev) {
        at.kind = ev.target.value;
        if (at.kind === "composite") {
          if (!Array.isArray(at.subs) || !at.subs.length) this.addSubs(owner, at, 2);
        } else if (at.subs) {
          delete at.subs;
        }
        this.touch(); this.render(); this.renderProps();
      }.bind(this);
      box.querySelector('[data-f="akey"]').onchange = function (ev) {
        at.key = ev.target.checked; this.touch(); this.render(); this.renderProps();
      }.bind(this);
      box.querySelector('[data-act="attr-sub-add"]').onclick = function () {
        var first = at.kind !== "composite" || !Array.isArray(at.subs) || !at.subs.length;
        this.addSubs(owner, at, first ? 2 : 1);
        this.touch(); this.render(); this.renderProps();
      }.bind(this);
      Array.prototype.forEach.call(box.querySelectorAll("[data-sname]"), function (inp) {
        var sid = inp.getAttribute("data-sname");
        var sb = (at.subs || []).filter(function (x) { return x.id === sid; })[0];
        if (!sb) return;
        inp.oninput = function () { sb.name = inp.value; this.touch(); this.render(); }.bind(this);
        inp.onchange = function () { this.renderProps(); }.bind(this);
      }, this);
      Array.prototype.forEach.call(box.querySelectorAll('[data-act="sub-x"]'), function (btn) {
        btn.onclick = function () {
          this.removeSub(owner, at, btn.getAttribute("data-sub"));
          this.touch(); this.render(); this.renderProps();
        }.bind(this);
      }, this);
      box.querySelector('[data-act="del"]').onclick = this.deleteSelected.bind(this);
      return;
    }

    if (sel.kind === "sub") {
      var entSub = this.ent(sel.owner), atSub = null, subItem = null, iSub;
      if (entSub) for (iSub = 0; iSub < entSub.attrs.length; iSub++) {
        if (entSub.attrs[iSub].id === sel.parent) { atSub = entSub.attrs[iSub]; break; }
      }
      if (atSub && Array.isArray(atSub.subs)) {
        for (iSub = 0; iSub < atSub.subs.length; iSub++) {
          if (atSub.subs[iSub].id === sel.id) { subItem = atSub.subs[iSub]; break; }
        }
      }
      if (!entSub || !atSub || !subItem) { this.select(null); return; }
      box.innerHTML =
        '<table>' +
        '<tr><td>Alattribútum</td><td></td></tr>' +
        '<tr><td colspan="2"><input data-f="sname" value="' + esc(subItem.name) + '"></td></tr>' +
        '<tr><td>Szülő attribútum</td><td>' + esc(atSub.name) + '</td></tr>' +
        '<tr><td>Egyed</td><td>' + esc(entSub.name) + '</td></tr>' +
        '</table>' +
        '<div class="hint" style="margin-top:8px">Összetett attribútum része; a vásznon a(z) „' +
          esc(atSub.name) + '” attribútum mellett jelenik meg.</div>' +
        '<div class="file-row" style="margin-top:10px">' +
        '<button data-act="sub-add">+ Alattribútum</button>' +
        '<button data-act="sub-del">Törlés</button></div>';
      var sni = box.querySelector('[data-f="sname"]');
      sni.oninput = function () { subItem.name = sni.value; this.touch(); this.render(); }.bind(this);
      sni.onchange = function () { this.renderProps(); }.bind(this);
      box.querySelector('[data-act="sub-add"]').onclick = function () {
        this.addSubs(entSub, atSub, 1);
        this.touch();
        this.select({ kind: "attr", id: atSub.id, owner: entSub.id });
      }.bind(this);
      box.querySelector('[data-act="sub-del"]').onclick = function () {
        this.removeSub(entSub, atSub, subItem.id);
        this.touch();
        this.select(null);
      }.bind(this);
      return;
    }

    if (sel.kind === "edge") {
      var ed = this.edge(sel.id);
      if (!ed) { this.select(null); return; }
      var ends = this.edgeEnds(ed);
      var nary = this.isNary(ed);
      var amode = this.arrowMode(ed);
      var self = this, names = { a: "A", b: "B", c: "C" };
      var rows = "";
      ends.forEach(function (en) {
        var ent = self.ent(en.id);
        rows +=
          '<div class="endrow">' +
            '<span class="endtag">' + names[en.key] + '</span>' +
            '<span class="endname">' + esc(ent ? ent.name : "?") + '</span>' +
            '<select data-f="' + en.key + 'card" title="Számosság">' +
              self.cardOptions(en.card) + '</select>' +
            '<select data-f="' + en.key + 'part" title="Részvétel">' +
              self.partOptions(en.part) + '</select>' +
          '</div>';
      });

      // hiányzó harmadik ág: választó
      var thirdHtml = "";
      if (!nary) {
        var opts = this.state.entities.filter(function (x) {
          return x.id !== ed.a && x.id !== ed.b;
        }).map(function (x) {
          return '<option value="' + x.id + '">' + esc(x.name) + '</option>';
        }).join("");
        if (opts) {
          thirdHtml =
            '<div class="thirdrow"><label>+ 3. egyed</label>' +
            '<select data-f="third"><option value="">– válassz –</option>' +
            opts + '</select></div>';
        }
      }

      box.innerHTML =
        '<table>' +
        '<tr><td>Kapcsolat neve</td><td></td></tr>' +
        '<tr><td colspan="2"><input data-f="ename" value="' + esc(ed.name || "") + '" placeholder="pl. felvesz"></td></tr>' +
        '</table>' +
        '<div class="hint" style="margin:8px 0 2px">' +
          '<span class="typetag">' + this.cardSummary(ed) + '</span> · ' +
          (nary ? "háromágú kapcsolat" : "kétágú kapcsolat") +
        '</div>' +
        '<div class="ends">' + rows + '</div>' +
        thirdHtml +
        '<div class="dirbox" style="margin-top:10px">' +
        (nary
          ? '<div class="hint" style="margin-bottom:6px">Háromágú kapcsolatnál nincs kitüntetett irány.</div>'
          : '<div class="dirends"><span>' + esc(this.ent(ed.a) ? this.ent(ed.a).name : "?") +
            '</span><b>' + (amode === "both" ? "↔" : amode === "to" ? "→" : "—") + '</b><span>' +
            esc(this.ent(ed.b) ? this.ent(ed.b).name : "?") + '</span></div>' +
            '<button data-act="swap">Irány megfordítása</button>') +
        '<table style="margin-top:8px">' +
        '<tr><td>Azonosító kapcsolat</td><td><input type="checkbox" data-f="ident"' + (ed.identifying ? " checked" : "") + '></td></tr>' +
        (nary ? '' :
          '<tr><td>Nyilak a vonalon</td><td><select data-f="arrow">' +
            '<option value="none"' + (amode === "none" ? " selected" : "") + '>Nincs nyíl</option>' +
            '<option value="to"' + (amode === "to" ? " selected" : "") + '>Egyirányú</option>' +
            '<option value="both"' + (amode === "both" ? " selected" : "") + '>Mindkét irányba</option>' +
          '</select></td></tr>') +
        '</table>' +
        '</div>' +
        (nary
          ? '<div class="file-row" style="margin-top:10px">' +
            '<button data-act="drop-third">3. ág törlése</button></div>'
          : '') +
        '<div class="file-row" style="margin-top:10px"><button data-act="del">Törlés</button></div>' +
        '<div class="hint" style="margin-top:8px">' +
          (nary
            ? "Háromágú kapcsolat: a gyémántból három vonal indul, áganként 1 / N / M számossággal."
            : amode === "both"
              ? "A nyilak mindkét vonal végén, mindkét egyednél vannak."
              : amode === "to"
                ? "A nyíl a csatlakozó vonal végén, az egyik egyednél van. Ha a másik felé kell, használd az „Irány megfordítása” gombot."
                : "A kapcsolatvonal kétvégű, nyíl nélkül. A nyíl a fenti választóval állítható.") +
        '</div>';

      var ni = box.querySelector('[data-f="ename"]');
      ni.oninput = function () { ed.name = ni.value; this.touch(); this.render(); }.bind(this);
      ni.onchange = function () { this.renderProps(); }.bind(this);

      ends.forEach(function (en) {
        var k = en.key;
        var cs = box.querySelector('[data-f="' + k + 'card"]');
        if (cs) cs.onchange = function (ev) {
          ed[k + "Card"] = ev.target.value;
          this.touch(); this.render(); this.renderProps();
        }.bind(self);
        var ps = box.querySelector('[data-f="' + k + 'part"]');
        if (ps) ps.onchange = function (ev) {
          ed[k + "Part"] = ev.target.value;
          this.touch(); this.render(); this.renderProps();
        }.bind(self);
      });

      var third = box.querySelector('[data-f="third"]');
      if (third) third.onchange = function (ev) {
        if (ev.target.value) this.addThird(ev.target.value);
      }.bind(this);

      var sw = box.querySelector('[data-act="swap"]');
      if (sw) sw.onclick = function () {
        var t = ed.a; ed.a = ed.b; ed.b = t;
        t = ed.aCard; ed.aCard = ed.bCard; ed.bCard = t;
        t = ed.aPart; ed.aPart = ed.bPart; ed.bPart = t;
        this.touch(); this.render(); this.renderProps();
      }.bind(this);

      box.querySelector('[data-f="ident"]').onchange = function (ev) {
        ed.identifying = ev.target.checked; this.touch(); this.render(); this.renderProps();
      }.bind(this);
      var arrowSel = box.querySelector('[data-f="arrow"]');
      if (arrowSel) arrowSel.onchange = function (ev) {
        var v = ev.target.value;
        ed.arrow = v === "both" ? "both" : v === "to" ? "to" : "none";
        this.touch(); this.render(); this.renderProps();
      }.bind(this);
      var dt = box.querySelector('[data-act="drop-third"]');
      if (dt) dt.onclick = function () {
        this.dropThird(ed); this.touch(); this.render(); this.renderProps();
      }.bind(this);
      box.querySelector('[data-act="del"]').onclick = this.deleteSelected.bind(this);
    }
  };

  // a kapcsolat típusa szövegesen, pl. 1:N vagy 1:N:M
  EKEditor.prototype.cardSummary = function (e) {
    var self = this;
    return this.edgeEnds(e).map(function (en) { return en.card; }).join(":");
  };

  EKEditor.prototype.cardOptions = function (value) {
    var v = CARDS.indexOf(value) >= 0 ? value : "1";
    return CARDS.map(function (c) {
      return '<option' + (c === v ? " selected" : "") + ">" + c + "</option>";
    }).join("");
  };

  EKEditor.prototype.partOptions = function (value) {
    var v = value === "total" ? "total" : "partial";
    return '<option value="partial"' + (v === "partial" ? " selected" : "") + '>Részleges (egy vonal)</option>' +
      '<option value="total"' + (v === "total" ? " selected" : "") + '>Teljes (dupla vonal)</option>';
  };

  EKEditor.prototype.flash = function (msg) {
    this.status.textContent = msg;
    setTimeout(function () { this.render(); }.bind(this), 1800);
  };

  EKEditor.prototype.renderLegend = function () {
    var list = this.view === "r" ? R_LEGEND : LEGEND;
    this.legend.innerHTML = list.map(function (it) {
      return '<div data-tip="' + it.key + '">' +
        '<svg class="lico" viewBox="0 0 22 21" aria-hidden="true">' +
          '<g fill="none" stroke-width="1.5">' + it.icon + '</g>' +
        '</svg>' +
        '<span>' + it.label + '</span></div>';
    }).join("");
  };

  /* ------------------------------------------------------------------ */
  /* magyarázó buborék                                                   */
  /* ------------------------------------------------------------------ */
  EKEditor.prototype.bindTips = function () {
    var self = this, hideTimer = null;

    function show(el, x, y) {
      var key = el.getAttribute("data-tip");
      if (!key || !TIPS[key]) return false;
      self.tip.innerHTML = TIPS[key];
      self.tip.style.display = "block";
      var w = self.tip.offsetWidth, h = self.tip.offsetHeight;
      var left = Math.min(window.innerWidth - w - 10, x + 14);
      var top = y + 18;
      if (top + h > window.innerHeight - 8) top = y - h - 14;
      self.tip.style.left = Math.max(8, left) + "px";
      self.tip.style.top = Math.max(8, top) + "px";
      return true;
    }
    function hide() { self.tip.style.display = "none"; }

    this.root.addEventListener("pointerover", function (ev) {
      var el = ev.target.closest && ev.target.closest("[data-tip]");
      if (!el) return;
      if (show(el, ev.clientX, ev.clientY)) clearTimeout(hideTimer);
    });
    this.root.addEventListener("pointermove", function (ev) {
      if (self.tip.style.display !== "block") return;
      var el = ev.target.closest && ev.target.closest("[data-tip]");
      if (!el) return;
      show(el, ev.clientX, ev.clientY);
    });
    this.root.addEventListener("pointerout", function (ev) {
      var el = ev.target.closest && ev.target.closest("[data-tip]");
      if (!el) return;
      hideTimer = setTimeout(hide, 60);
    });
    this.root.addEventListener("pointerleave", function () { hide(); });
    this.svg.addEventListener("pointerdown", function () { hide(); });
    this.canvas.addEventListener("wheel", function () { hide(); }, { passive: true });
    window.addEventListener("scroll", hide, true);
  };

  /* ------------------------------------------------------------------ */
  /* UI események                                                        */
  /* ------------------------------------------------------------------ */
  EKEditor.prototype.bindUI = function () {
    var self = this, root = this.root;

    root.addEventListener("click", function (ev) {
      var btn = ev.target.closest("[data-act]");
      if (!btn) return;
      var act = btn.getAttribute("data-act");
      if (act === "view-toggle") {
        self.setView(self.view === "r" ? "ek" : "r");
      } else if (act === "add-entity") {
        var r = self.svg.getBoundingClientRect();
        var p = self.toWorld(r.left + r.width / 2, r.top + r.height / 2);
        self.addEntity(p.x, p.y);
      } else if (act === "add-attr") {
        self.addAttrToSelected();
      } else if (act === "add-sub") {
        self.addSubToSelected();
      } else if (act === "add-table") {
        var rt = self.svg.getBoundingClientRect();
        var pt = self.toWorld(rt.left + rt.width / 2, rt.top + rt.height / 2);
        self.addTable(pt.x, pt.y);
      } else if (act === "add-field") {
        self.addFieldToSelected();
      } else if (act === "link") {
        self.setMode(self.viewState().mode === "link" ? "select" : "link");
      } else if (act === "zoom-in") {
        self.zoomCenter(1.15);
      } else if (act === "zoom-out") {
        self.zoomCenter(1 / 1.15);
      } else if (act === "fit") {
        self.fit();
      } else if (act === "save") {
        self.touch(); self.flash("Mentve a böngészőbe.");
      } else if (act === "load") {
        // JSON fájl kiválasztása a rejtett fájlválasztóval
        var fi = root.querySelector('[data-role="file"]');
        if (fi) { fi.value = ""; fi.click(); }
      } else if (act === "load-saved") {
        var loaded = self.view === "r" ? self.loadR(false) : self.load(false);
        if (loaded) { self.select(null); self.fit(); self.flash("Betöltve a böngészőből."); }
        else self.flash(self.view === "r"
          ? "Nincs mentett R-modell ebben a böngészőben."
          : "Nincs mentett modell ebben a böngészőben.");
      } else if (act === "side-font-in") {
        self.setSideScale((self.sideScale || 1) + 0.1);
      } else if (act === "side-font-out") {
        self.setSideScale((self.sideScale || 1) - 0.1);
      } else if (act === "sec-toggle") {
        self.toggleSideSection(btn.getAttribute("data-sec"));
      } else if (act === "download") {
        self.download();
      } else if (act === "export-svg") {
        self.downloadSVG();
      } else if (act === "export-png") {
        self.downloadPNG();
      } else if (act === "theme") {
        self.toggleTheme();
      }
    });

    root.querySelector('[data-role="file"]').addEventListener("change", function (ev) {
      var f = ev.target.files && ev.target.files[0];
      self.upload(f);
      ev.target.value = "";
    });

    var ov = this.overlay;
    ov.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") { ev.preventDefault(); self.closeOverlay(true); }
      else if (ev.key === "Escape") { ev.preventDefault(); self.closeOverlay(false); self.render(); }
    });
    ov.addEventListener("blur", function () { self.closeOverlay(true); });

    window.addEventListener("keydown", function (ev) {
      var t = ev.target;
      if (t instanceof Element && t.closest("input,textarea,select,[data-role='resizer']")) return;
      if (self.overlay.style.display !== "none") return;
      if (!self.root.isConnected) return;

      if (ev.key === " ") {
        self.state.spaceDown = true;
        self.canvas.classList.add("pan");
        ev.preventDefault();
      } else if (ev.key === "Delete" || ev.key === "Backspace") {
        ev.preventDefault();
        self.deleteSelected();
      } else if (ev.key === "Escape") {
        self.select(null);
        self.setMode("select");
      } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "s") {
        ev.preventDefault();
        self.touch();
        self.flash("Mentve.");
      } else if ((ev.ctrlKey || ev.metaKey) && (ev.key === "+" || ev.key === "=")) {
        ev.preventDefault();
        self.zoomCenter(1.15);
      } else if ((ev.ctrlKey || ev.metaKey) && ev.key === "-") {
        ev.preventDefault();
        self.zoomCenter(1 / 1.15);
      }
    });

    window.addEventListener("keyup", function (ev) {
      if (ev.key === " ") {
        self.state.spaceDown = false;
        self.canvas.classList.remove("pan");
      }
    });

    window.addEventListener("resize", function () { self.clampSideWidth(); self.render(); });
  };

  /* ------------------------------------------------------------------ */
  /* indítás                                                             */
  /* ------------------------------------------------------------------ */
  EKEditor.prototype.init = function () {
    this.renderHints();
    this.renderProps();
    this.renderLegend();
    this.render();
    this.fit();
  };

  window.EKEditor = EKEditor;

  function boot() {
    var nodes = document.querySelectorAll("[data-ek-editor]");
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].__ekEditor) continue;
      var ed = new EKEditor(nodes[i]);
      nodes[i].__ekEditor = ed;
      ed.init();
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
