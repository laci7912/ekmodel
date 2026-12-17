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
  var ATTR_KINDS = ["simple", "multi", "derived"];
  var ATTR_LABELS = { simple: "Egyszerű", multi: "Többértékű", derived: "Származtatott" };
  var MIN_ZOOM = 0.25, MAX_ZOOM = 3;
  var BASE_W = 132, BASE_H = 56, ATTR_H = 15;
  var STORE_KEY = "ek-editor-v2";
  var STORE_THEME_KEY = "ek-editor-theme";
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

  // magyarázatok – ezek jelennek meg az elem fölé vive az egeret
  var TIPS = {
    entity:    "<b>Egyed</b> – önállóan nyilvántartott dolog.<br>Téglalap.",
    weak:      "<b>Gyenge egyed</b> – más egyedtől függő egyed.<br>Dupla téglalap, azonosító kapcsolattal kötődik a szülőjéhez.",
    attr:      "<b>Egyszerű attribútum</b> – egy egyed tulajdonsága.<br>Ellipszis.",
    multi:     "<b>Többértékű attribútum</b> – egy egyedhez több érték tartozhat.<br>Dupla ellipszis (pl. telefonszám, több diploma).",
    derived:   "<b>Származtatott attribútum</b> – más adatokból kiszámítható.<br>Szaggatott ellipszis (pl. életkor a születésnapból).",
    key:       "<b>Kulcsattribútum</b> – egyedpéldány azonosítására szolgál.<br>Aláhúzott attribútum.",
    rel:       "<b>Kapcsolat</b> – egyedek közötti kapcsolat.<br>Rombusz.",
    identifying:"<b>Azonosító kapcsolat</b> – gyenge egyed azonosításában részt vevő kapcsolat.<br>Dupla rombusz.",
    partial:   "<b>Részleges részvétel</b> – a kapcsolatban való részvétel nem kötelező.<br>Egy vonal.",
    total:     "<b>Teljes részvétel</b> – minden példánynak részt kell vennie a kapcsolatban.<br>Dupla vonal.",
    card:      "<b>Számosság</b> – hány példány kapcsolódhat. Kattintással vált: 1 → N → M.",
    nary:      "<b>Háromágú kapcsolat</b> – egy kapcsolathoz három egyed tartozik (pl. 1:N:M vagy N:M:P).<br>A gyémántból három vonal indul; a számosság vonalanként állítható."
  };

  var TEMPLATE = [
    '<header>',
    '  <h1>EK-<span>vászon</span></h1>',
    '  <span class="btnrow">',
    '  <button data-act="add-entity" class="on">+ Entitás</button>',
    '  <button data-act="add-attr">+ Attribútum</button>',
    '  <button data-act="link">Kapcsolat</button>',
    '  <button data-act="delete">Törlés</button>',
    '  </span>',
    '  <span class="btnrow">',
    '  <button data-act="arrange" title="Az egész ábra arányos, átfedés- és metszésmentes elrendezése">Elrendezés</button>',
    '  <span class="zoomlbl" data-role="zoom">100%</span>',
    '  <button data-act="zoom-in" title="Nagyítás">+</button>',
    '  <button data-act="zoom-out" title="Kicsinyítés">−</button>',
    '  <button data-act="theme" class="iconbtn theme-btn" title="Világos / sötét téma"></button>',
    '  </span>',
    '  <span class="spacer"></span>',
    '  <span class="btnrow">',
    '  <button data-act="save" title="Mentés a böngészőbe">Mentés</button>',
    '  <button data-act="load" title="Betöltés a böngészőből">Betöltés</button>',
    '  <button data-act="download" title="Mentés JSON fájlba">Letöltés</button>',
    '  <button data-act="upload" title="Betöltés JSON fájlból">Fájl</button>',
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
    '    <div data-role="empty">Dupla kattintás a vászonra: új entitás.</div>',
    '  </div>',
    '  <aside>',
    '    <h2>Tulajdonságok</h2>',
    '    <div data-role="props"></div>',
    '    <h2>Jelmagyarázat</h2>',
    '    <div class="legend" data-role="legend"></div>',
    '    <h2>Súgó</h2>',
    '    <div class="hint">',
    '      <kbd>dupla katt</kbd> vászon – új entitás<br>',
    '      <kbd>dupla katt</kbd> elemre – átnevezés<br>',
    '      <kbd>katt</kbd> az 1 / N / M címkére – váltás<br>',
    '      <kbd>húzás</kbd> zöld pontról – kapcsolat<br>',
    '      <kbd>kapcsolat</kbd> kijelölése – 3. egyed hozzáadása<br>',
    '      <kbd>Delete</kbd> – törlés<br>',
    '      <kbd>szóköz</kbd>+húzás / <kbd>jobb gomb</kbd> – görgetés<br>',
    '      <kbd>Ctrl</kbd>+<kbd>görgő</kbd> – nagyítás<br>',
    '      <kbd>Ctrl</kbd>+<kbd>S</kbd> – mentés<br>',
    '      <kbd>Esc</kbd> – kijelölés törlése',
    '    </div>',
    '    <h2>Állapot</h2>',
    '    <div class="hint" data-role="status">–</div>',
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
    this.tip    = root.querySelector('[data-role="tip"]');
    this.gridId = "ek-grid-" + this.id;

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

    this.bindUI();
    this.bindCanvas();
    this.bindTips();

    var savedTheme = null;
    try { savedTheme = localStorage.getItem(STORE_THEME_KEY); } catch (err) {}
    this.setTheme(savedTheme === "light" ? "light" : "dark", true);

    var saved = this.load(true);
    if (!saved) this.seed();
    this.select(null);
  }

  /* ------------------------------------------------------------------ */
  /* modell                                                              */
  /* ------------------------------------------------------------------ */
  EKEditor.prototype.uid = function () { return "n" + (this.state.nextId++); };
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
    var s = this.state.selected;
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

  EKEditor.prototype.attrLayout = function (ent) {
    var out = [], n = ent.attrs.length, i, j;
    if (!n) return out;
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
    return out;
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
      ({ entity: "entitás", attr: "attribútum", edge: "kapcsolat" })[s.selected.kind] : "";
    this.status.textContent = s.entities.length + " entitás · " +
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

    // kapcsolat neve: a gyémánt mellé, szabad helyre
    if (e.name) {
      var pnx = nary ? 0 : -Math.sin(spokes[0].ang);
      var pny = nary ? -1 : Math.cos(spokes[0].ang);
      var spot = this.labelSpot(cx, cy, pnx, pny, spokes, e.name);
      mk("text", {
        class: "rel-name", x: spot.x, y: spot.y
      }, g).textContent = e.name;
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

  // A kapcsolat nevének helye: az első olyan pont, ahol a szöveg nem takar
  // entitást, attribútumot, gyémántot vagy kapcsolatvonalat.
  EKEditor.prototype.labelSpot = function (mx, my, nx, ny, spokes, text) {
    var hw = Math.max(18, String(text || "").length * 3.3) + 6;
    var hh = 12, i, j;
    var boxes = [{ x: mx, y: my, rx: 38, ry: 38 }];
    var segs = [];
    for (i = 0; i < this.state.entities.length; i++) {
      var en = this.state.entities[i];
      boxes.push({ x: en.x, y: en.y,
        rx: this.entWidth(en) / 2 + 6, ry: BASE_H / 2 + 6 });
      var lay = this.attrLayout(en);
      for (j = 0; j < lay.length; j++)
        boxes.push({ x: lay[j].x, y: lay[j].y,
          rx: lay[j].rx + 6, ry: lay[j].ry + 6 });
    }

    // az összes kapcsolat összes ága (nem csak a sajátjáé)
    for (i = 0; i < this.state.edges.length; i++) {
      var ed = this.state.edges[i];
      var ends = this.edgeEnds(ed), pts = [];
      for (j = 0; j < ends.length; j++) {
        var ep = this.ent(ends[j].id);
        if (ep) pts.push(ep);
      }
      if (pts.length < 2) continue;
      var ec = this.edgeCenter(ed);
      boxes.push({ x: ec.x, y: ec.y, rx: 38, ry: 38 });
      for (j = 0; j < pts.length; j++) {
        var dx = pts[j].x - ec.x, dy = pts[j].y - ec.y;
        var len = Math.hypot(dx, dy) || 1;
        var to = this.boxExit(pts[j], -dx / len, -dy / len);
        segs.push({ x1: ec.x, y1: ec.y, x2: to.x, y2: to.y });
      }
    }

    function segDist(px, py, s) {
      var vx = s.x2 - s.x1, vy = s.y2 - s.y1;
      var L2 = vx * vx + vy * vy;
      if (!L2) return Math.hypot(px - s.x1, py - s.y1);
      var t = ((px - s.x1) * vx + (py - s.y1) * vy) / L2;
      t = Math.max(0, Math.min(1, t));
      return Math.hypot(px - (s.x1 + vx * t), py - (s.y1 + vy * t));
    }

    function free(cx, cy) {
      for (var b = 0; b < boxes.length; b++) {
        var o = boxes[b];
        if (Math.abs(cx - o.x) < o.rx + hw && Math.abs(cy - o.y) < o.ry + hh)
          return false;
      }
      for (b = 0; b < segs.length; b++) {
        if (segDist(cx, cy, segs[b]) < hh + 5) return false;
      }
      // a számosság-címkék helye is maradjon szabad
      if (spokes) {
        for (b = 0; b < spokes.length; b++) {
          var s = spokes[b];
          var mxx = (s.from.x + s.to.x) / 2, myy = (s.from.y + s.to.y) / 2;
          if (Math.hypot(cx - mxx, cy - myy) < hw + 12) return false;
        }
      }
      return true;
    }

    // először a vonalra merőleges irányok, aztán körben
    var dirs = [{ ux: nx, uy: ny }, { ux: -nx, uy: -ny }];
    for (var k = 0; k < 16; k++) {
      var th = k * Math.PI / 8;
      dirs.push({ ux: Math.cos(th), uy: Math.sin(th) });
    }
    for (var d = 46; d <= 220; d += 10) {
      for (var q = 0; q < dirs.length; q++) {
        var x = mx + dirs[q].ux * d, y = my + dirs[q].uy * d;
        if (free(x, y)) return { x: x, y: y };
      }
    }
    return { x: mx + nx * 62, y: my + ny * 62 };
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
    }

    for (i = 0; i < ent.attrs.length; i++) {
      var at = ent.attrs[i], p = lay[i];
      var selA = this.isSel("attr", at.id, ent.id);
      var kind = at.kind || "simple";
      var ga = mk("g", {
        class: "attr" + (at.key ? " key" : "") +
               (kind !== "simple" ? " " + kind : "") + (selA ? " sel" : ""),
        "data-tip": at.key ? "key" : kind
      }, this.world);
      mk("ellipse", { class: "attr-outer", cx: p.x, cy: p.y, rx: p.rx, ry: p.ry }, ga);
      // csak a többértékű attribútum kap belső (második) ellipszist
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
    var now = Date.now(), last = this.state.lastTap;
    this.state.lastTap = { kind: kind, id: id, t: now };
    return !!last && last.kind === kind && last.id === id && now - last.t < 380;
  };

  EKEditor.prototype.select = function (sel) {
    this.state.selected = sel;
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
    var self = this, s = this.state;

    this.svg.addEventListener("pointerdown", function (ev) {
      if (s.spaceDown || ev.button === 1 || ev.button === 2) {
        s.drag = { kind: "pan", sx: ev.clientX, sy: ev.clientY, px: s.px, py: s.py };
        self.canvas.classList.add("panning");
        ev.preventDefault();
        return;
      }
      if (ev.button === 0 && !ev.target.closest("[data-kind]")) self.select(null);
    });
    this.svg.addEventListener("contextmenu", function (ev) { ev.preventDefault(); });

    this.svg.addEventListener("pointermove", function (ev) {
      var d = s.drag;
      if (!d) return;
      if (d.kind === "move") {
        var p = self.toWorld(ev.clientX, ev.clientY);
        d.ent.x = fmt(p.x + d.dx);
        d.ent.y = fmt(p.y + d.dy);
        d.moved = true;
        self.render();
      } else if (d.kind === "link") {
        var q = self.toWorld(ev.clientX, ev.clientY);
        d.x = q.x; d.y = q.y;
        self.drawPreview();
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
      if (self.state.drag && self.state.drag.kind === "link") self.endDrag(ev);
    });

    this.svg.addEventListener("dblclick", function (ev) {
      if (ev.target.closest("[data-kind]")) return;
      var p = self.toWorld(ev.clientX, ev.clientY);
      self.addEntity(p.x, p.y);
    });

    this.svg.addEventListener("wheel", function (ev) {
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
      ent.name = (val || "").trim() || "Entitás";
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
      id: this.uid(), name: "Entitás",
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
    if (!ent) { this.flash("Előbb jelölj ki egy entitást."); return; }
    var at = { id: this.uid(), name: "attribútum", key: false, kind: "simple" };
    ent.attrs.push(at);
    this.touch();
    this.select({ kind: "attr", id: at.id, owner: ent.id });
    setTimeout(function () { this.editAttr(ent, at); }.bind(this), 0);
  };

  EKEditor.prototype.deleteSelected = function () {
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
    this.state.mode = mode;
    var btn = this.root.querySelector('[data-act="link"]');
    if (btn) btn.classList.toggle("on", mode === "link");
    this.canvas.classList.toggle("pan", mode === "link");
    this.render();
  };

  /* ------------------------------------------------------------------ */
  /* nézet                                                               */
  /* ------------------------------------------------------------------ */
  EKEditor.prototype.zoomAt = function (factor, cx, cy) {
    var s = this.state;
    var r = this.svg.getBoundingClientRect();
    var before = this.toWorld(r.left + cx, r.top + cy);
    s.zoom = clamp(+(s.zoom * factor).toFixed(3), MIN_ZOOM, MAX_ZOOM);
    s.px = cx - before.x * s.zoom;
    s.py = cy - before.y * s.zoom;
    this.render();
  };

  EKEditor.prototype.fit = function () {
    var s = this.state, b = this.bounds();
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
    var lay = this.attrLayout(ent), i;
    for (i = 0; i < lay.length; i++) {
      var dx = lay[i].x - ent.x, dy = lay[i].y - ent.y;
      r = Math.max(r, Math.hypot(dx, dy) +
        Math.hypot(lay[i].rx, lay[i].ry) + 8);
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
    var lay = this.attrLayout(ent), i;
    for (i = 0; i < lay.length; i++) {
      box.minX = Math.min(box.minX, lay[i].x - lay[i].rx);
      box.maxX = Math.max(box.maxX, lay[i].x + lay[i].rx);
      box.minY = Math.min(box.minY, lay[i].y - lay[i].ry);
      box.maxY = Math.max(box.maxY, lay[i].y + lay[i].ry);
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
      if (!e.name) e.name = "Entitás";
      e.weak = !!e.weak;
      if (!Array.isArray(e.attrs)) e.attrs = [];
      for (var j = 0; j < e.attrs.length; j++) {
        var a = e.attrs[j];
        if (!a.id) a.id = this.uid();
        if (!a.name) a.name = "attribútum";
        a.key = !!a.key;
        a.kind = ATTR_KINDS.indexOf(a.kind) >= 0 ? a.kind : "simple";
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
      for (var k = 0; k < s.entities[i].attrs.length; k++) scan(s.entities[i].attrs[k].id);
    }
    for (i = 0; i < s.edges.length; i++) scan(s.edges[i].id);
    if (s.nextId <= max) s.nextId = max + 1;
  };

  EKEditor.prototype.touch = function () {
    try {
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
        { id: this.uid(), name: "cím", key: false, kind: "simple" },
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

  EKEditor.prototype.download = function () {
    var blob = new Blob([JSON.stringify(this.toJSON(), null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "ek-modell.json";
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
      '.attr.key>ellipse:not(.hit){stroke:#a35c00;stroke-width:2.2}',
      '.attr.key text{fill:#a35c00;text-decoration:underline}',
      '.attr.multi>ellipse.attr-outer{fill:none;stroke:#4a7396;stroke-width:1.4}',
      '.attr.multi.key>ellipse.attr-outer{stroke:#a35c00}',
      '.attr.derived>ellipse:not(.hit){stroke-dasharray:5 4}',
      '.edge-line{stroke:#4a7396;stroke-width:2;fill:none}',
      '.part-line{stroke:#4a7396;stroke-width:2;fill:none}',
      '.rel-box{fill:#ffffff;stroke:#2f5d7f;stroke-width:2}',
      '.rel-inner{fill:none;stroke:#2f5d7f;stroke-width:1.6}',
      '.rel-name{fill:#58708a;font-size:11px;text-anchor:middle;dominant-baseline:middle}',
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
    a.download = "ek-modell.svg";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  };

  // PNG export 2× méretben, fehér háttérrel (feladatlapba, Wordbe illeszthető)
  EKEditor.prototype.downloadPNG = function () {
    var svg = this.svgExport();
    if (!svg) return;
    var b = this.bounds(), pad = 36;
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
        a.href = u; a.download = "ek-modell.png";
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
        this.normalize(JSON.parse(String(reader.result)));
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
    var s = this.state, box = this.props, sel = s.selected;
    if (!sel) {
      box.innerHTML =
        '<div class="hint">Nincs kijelölés.<br>Kattints entitásra, attribútumra vagy kapcsolatra.</div>' +
        '<div class="file-row" style="margin-top:10px">' +
        '<button data-act="seed">Példa</button>' +
        '<button data-act="clear">Üres vászon</button></div>';
      box.querySelector('[data-act="seed"]').onclick = function () {
        this.seed(); this.touch(); this.select(null); this.fit();
      }.bind(this);
      box.querySelector('[data-act="clear"]').onclick = function () {
        if (!window.confirm("Biztosan törlöd a teljes modellt?")) return;
        this.normalize({ entities: [], edges: [] });
        this.touch(); this.select(null); this.render();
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
            ? "Gyenge egyed: dupla téglalap. Azonosító kapcsolattal kösd a szülő egyedhez."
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
        '<tr><td>Entitás</td><td>' + esc(owner.name) + '</td></tr>' +
        '</table>' +
        '<div class="hint" style="margin-top:8px">' +
          (at.kind === "multi" ? "Többértékű: dupla ellipszis."
           : at.kind === "derived" ? "Származtatott: szaggatott ellipszis."
           : "Egyszerű: ellipszis.") +
          (at.key ? " Kulcs: aláhúzott." : "") +
        '</div>' +
        '<div class="file-row" style="margin-top:10px"><button data-act="del">Törlés</button></div>';
      var ai = box.querySelector('[data-f="aname"]');
      ai.oninput = function () { at.name = ai.value; this.touch(); this.render(); }.bind(this);
      ai.onchange = function () { this.renderProps(); }.bind(this);
      box.querySelector('[data-f="akind"]').onchange = function (ev) {
        at.kind = ev.target.value; this.touch(); this.render(); this.renderProps();
      }.bind(this);
      box.querySelector('[data-f="akey"]').onchange = function (ev) {
        at.key = ev.target.checked; this.touch(); this.render(); this.renderProps();
      }.bind(this);
      box.querySelector('[data-act="del"]').onclick = this.deleteSelected.bind(this);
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
              ? "A nyilak mindkét vonal végén, mindkét entitásnál vannak."
              : amode === "to"
                ? "A nyíl a csatlakozó vonal végén, az egyik entitásnál van. Ha a másik felé kell, használd az „Irány megfordítása” gombot."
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
    this.legend.innerHTML = LEGEND.map(function (it) {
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
      if (act === "add-entity") {
        var r = self.svg.getBoundingClientRect();
        var p = self.toWorld(r.left + r.width / 2, r.top + r.height / 2);
        self.addEntity(p.x, p.y);
      } else if (act === "add-attr") {
        self.addAttrToSelected();
      } else if (act === "delete") {
        self.deleteSelected();
      } else if (act === "link") {
        self.setMode(self.state.mode === "link" ? "select" : "link");
      } else if (act === "zoom-in") {
        self.zoomCenter(1.15);
      } else if (act === "zoom-out") {
        self.zoomCenter(1 / 1.15);
      } else if (act === "fit") {
        self.fit();
      } else if (act === "arrange") {
        self.arrange();
      } else if (act === "save") {
        self.touch(); self.flash("Mentve a böngészőbe.");
      } else if (act === "load") {
        if (self.load(false)) { self.select(null); self.fit(); self.flash("Betöltve."); }
        else self.flash("Nincs mentett modell ebben a böngészőben.");
      } else if (act === "download") {
        self.download();
      } else if (act === "export-svg") {
        self.downloadSVG();
      } else if (act === "export-png") {
        self.downloadPNG();
      } else if (act === "theme") {
        self.toggleTheme();
      } else if (act === "upload") {
        root.querySelector('[data-role="file"]').click();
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
      if (t instanceof Element && t.closest("input,textarea,select")) return;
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

    window.addEventListener("resize", function () { self.render(); });
  };

  /* ------------------------------------------------------------------ */
  /* indítás                                                             */
  /* ------------------------------------------------------------------ */
  EKEditor.prototype.init = function () {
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
