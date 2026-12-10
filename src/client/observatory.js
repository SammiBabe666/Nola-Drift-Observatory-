/* The Observatory · client
   - Constellation engine (canvas, no dependencies): layout, pan, zoom, pinch,
     selection, threads, search, filters, keyboard, URL state.
   - Discovery: Random discovery, Follow a connection.
   - Menu toggle for the masthead.
   Content always comes from data/observatory.json; nothing here is hard-coded. */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var meta = document.querySelector('meta[name="obs-data"]');
  var DATA_URL = meta ? meta.getAttribute('content') : '/observatory/data/observatory.json';
  var dataPromise = null;
  function getData() {
    if (!dataPromise) {
      dataPromise = fetch(DATA_URL, { credentials: 'same-origin' }).then(function (r) {
        if (!r.ok) throw new Error('Observatory data ' + r.status);
        return r.json();
      });
    }
    return dataPromise;
  }

  /* ───────────── masthead menu ───────────── */
  var menuBtn = document.querySelector('[data-obs-menu]');
  var nav = document.getElementById('site-nav');
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) { nav.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.focus(); }
    });
  }

  /* ───────────── discovery buttons (every page) ───────────── */
  document.querySelectorAll('[data-discover]').forEach(function (el) { el.hidden = false; });
  document.addEventListener('click', function (e) {
    var rnd = e.target.closest('[data-random]');
    if (rnd) {
      e.preventDefault();
      rnd.disabled = true;
      getData().then(function (d) {
        var exclude = rnd.getAttribute('data-exclude');
        var pool = d.entries.filter(function (x) { return x.id !== exclude; });
        location.href = pool[Math.floor(Math.random() * pool.length)].url;
      }).catch(function () { rnd.disabled = false; });
      return;
    }
    var follow = e.target.closest('[data-follow]');
    if (follow) {
      e.preventDefault();
      var urls = JSON.parse(follow.getAttribute('data-follow') || '[]');
      if (urls.length) location.href = urls[Math.floor(Math.random() * urls.length)];
    }
  });

  /* ───────────── constellation (landing page only) ───────────── */
  var explorer = document.querySelector('.obs-explorer');
  var canvas = document.querySelector('.obs-canvas');
  if (!explorer || !canvas) return;

  var stage = canvas.parentElement;
  var ctx = canvas.getContext('2d');
  var panel = stage.querySelector('[data-panel]');
  var live = stage.querySelector('[data-live]');
  var mapEmpty = stage.querySelector('[data-map-empty]');
  var listEmpty = explorer.querySelector('[data-list-empty]');
  var input = document.getElementById('obs-q');
  var results = document.getElementById('obs-results');
  var chips = [].slice.call(explorer.querySelectorAll('[data-filter]'));
  var viewBtns = [].slice.call(explorer.querySelectorAll('[data-view-btn]'));

  var nodes = [], byId = {}, edges = [], adj = {}, cats = {}, order = [];
  var active = {};              // category id -> visible?
  var query = '';
  var matches = null;           // Set of ids matching the search, or null
  var selected = null, hover = null;
  var cam = { x: 0, y: 0, k: 1 }, W = 0, H = 0, DPR = 1;
  var tween = null, needsDraw = false, starfield = null;
  var resultIdx = -1, threadOrigin = null, threadIdx = -1;

  /* ── deterministic layout ── */
  function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function layout(catList) {
    var R = 470, anchors = {};
    catList.forEach(function (c, i) {
      var a = -Math.PI / 2 + (i / catList.length) * Math.PI * 2 + Math.PI / 4;
      anchors[c.id] = { x: Math.cos(a) * R, y: Math.sin(a) * R * 0.78 };
    });
    nodes.forEach(function (n) {
      var r = rng(hashStr(n.id)), a = anchors[n.category] || { x: 0, y: 0 };
      n.x = a.x + (r() - 0.5) * 220; n.y = a.y + (r() - 0.5) * 220; n.vx = 0; n.vy = 0; n.ax = a.x; n.ay = a.y;
    });
    var N = nodes.length;
    for (var it = 0; it < 420; it++) {
      var alpha = 1 - it / 420;
      for (var i = 0; i < N; i++) {
        var p = nodes[i];
        for (var j = i + 1; j < N; j++) {
          var q = nodes[j], dx = p.x - q.x, dy = p.y - q.y, d2 = dx * dx + dy * dy + 0.01;
          var f = 2600 / d2; if (d2 < 2200) f += 0.6;
          var d = Math.sqrt(d2); dx /= d; dy /= d;
          p.vx += dx * f; p.vy += dy * f; q.vx -= dx * f; q.vy -= dy * f;
        }
      }
      edges.forEach(function (e) {
        var a = e.a, b = e.b, dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        var f = (d - 110) * (a.category === b.category ? 0.014 : 0.0035); dx /= d; dy /= d;
        a.vx += dx * f; a.vy += dy * f; b.vx -= dx * f; b.vy -= dy * f;
      });
      for (i = 0; i < N; i++) {
        p = nodes[i];
        p.vx += (p.ax - p.x) * 0.026; p.vy += (p.ay - p.y) * 0.026;
        p.x += Math.max(-24, Math.min(24, p.vx)) * alpha; p.y += Math.max(-24, Math.min(24, p.vy)) * alpha;
        p.vx *= 0.55; p.vy *= 0.55;
      }
    }
  }

  /* ── camera ── */
  function toScreen(x, y) { return [(x - cam.x) * cam.k + W / 2, (y - cam.y) * cam.k + H / 2]; }
  function toWorld(sx, sy) { return [(sx - W / 2) / cam.k + cam.x, (sy - H / 2) / cam.k + cam.y]; }
  function visible(n) { return active[n.category]; }
  function isSheet() { return window.innerWidth < 768; }
  function panelCovers() { return panel && !panel.hidden && !isSheet() ? panel.offsetWidth + 24 : 0; }
  function sheetCovers() {
    if (!panel || panel.hidden || !isSheet()) return 0;
    var r = stage.getBoundingClientRect();
    return Math.max(0, Math.min(H * 0.7, r.bottom - (window.innerHeight - panel.offsetHeight)));
  }

  function fitTarget(ids) {
    var list = ids ? ids.map(function (id) { return byId[id]; }) : nodes.filter(visible);
    if (!list.length) list = nodes;
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    list.forEach(function (n) { minX = Math.min(minX, n.x); maxX = Math.max(maxX, n.x); minY = Math.min(minY, n.y); maxY = Math.max(maxY, n.y); });
    if (!ids) Object.keys(cats).forEach(function (id) { // keep the region names in view too
      var c = cats[id]; if (!active[id] || c.lx == null) return;
      var half = c.plural.length * 5.5;
      minX = Math.min(minX, c.lx - half); maxX = Math.max(maxX, c.lx + half); minY = Math.min(minY, c.ly - 10); maxY = Math.max(maxY, c.ly + 10);
    });
    var cover = panelCovers(), coverY = sheetCovers(), pad = isSheet() ? 34 : 70; // screen pixels
    var usableW = Math.max(120, W - cover - pad * 2), usableH = Math.max(100, H - coverY - pad * 2 - 24);
    var k = Math.min(usableW / Math.max(1, maxX - minX), usableH / Math.max(1, maxY - minY));
    k = Math.max(0.25, Math.min(ids ? 2.2 : 1.6, k));
    return { x: (minX + maxX) / 2 + cover / 2 / k, y: (minY + maxY) / 2 + (coverY - 24) / 2 / k, k: k };
  }
  function moveTo(t) {
    if (reduceMotion) { cam.x = t.x; cam.y = t.y; cam.k = t.k; tween = null; draw(); return; }
    tween = { from: { x: cam.x, y: cam.y, k: cam.k }, to: t, t0: performance.now(), dur: 520 };
    requestDraw();
  }
  function zoomAt(factor, sx, sy) {
    var before = toWorld(sx, sy);
    cam.k = Math.max(0.2, Math.min(5, cam.k * factor));
    var after = toWorld(sx, sy);
    cam.x += before[0] - after[0]; cam.y += before[1] - after[1];
    tween = null; requestDraw();
  }

  /* ── drawing ── */
  function requestDraw() { if (!needsDraw) { needsDraw = true; requestAnimationFrame(frame); } }
  function frame(now) {
    needsDraw = false;
    if (tween) {
      var t = Math.min(1, (now - tween.t0) / tween.dur), e = 1 - Math.pow(1 - t, 3);
      cam.x = tween.from.x + (tween.to.x - tween.from.x) * e;
      cam.y = tween.from.y + (tween.to.y - tween.from.y) * e;
      cam.k = tween.from.k + (tween.to.k - tween.from.k) * e;
      if (t < 1) requestDraw(); else tween = null;
    }
    draw();
  }

  function buildStarfield() {
    starfield = document.createElement('canvas');
    starfield.width = W * DPR; starfield.height = H * DPR;
    var s = starfield.getContext('2d'), r = rng(7), count = Math.round(W * H / 2600);
    for (var i = 0; i < count; i++) {
      var a = r() * 0.35 + 0.05;
      s.fillStyle = 'rgba(207,204,216,' + a.toFixed(2) + ')';
      s.fillRect(r() * W * DPR, r() * H * DPR, DPR * (r() < 0.08 ? 1.4 : 0.8), DPR * (r() < 0.08 ? 1.4 : 0.8));
    }
  }

  function shape(c, x, y, r, cat) {
    c.beginPath();
    if (cat === 'experiments') { c.moveTo(x, y - r * 1.25); c.lineTo(x + r * 1.25, y); c.lineTo(x, y + r * 1.25); c.lineTo(x - r * 1.25, y); c.closePath(); }
    else if (cat === 'ideas') {
      var R = r * 1.7, ri = r * 0.55;
      for (var i = 0; i < 8; i++) { var a = -Math.PI / 2 + i * Math.PI / 4, rr = i % 2 ? ri : R; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      c.closePath();
    }
    else if (cat === 'archives') { c.rect(x - r, y - r, r * 2, r * 2); }
    else { c.arc(x, y, r, 0, Math.PI * 2); }
  }

  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (starfield) { ctx.globalAlpha = 1; ctx.drawImage(starfield, 0, 0, W, H); }

    // celestial graticule: faint rings and meridians around the map's centre
    var o = toScreen(0, 0);
    ctx.strokeStyle = 'rgba(227,211,176,0.055)'; ctx.lineWidth = 1;
    [180, 360, 540, 720].forEach(function (rad) { ctx.beginPath(); ctx.arc(o[0], o[1], rad * cam.k, 0, Math.PI * 2); ctx.stroke(); });
    for (var m = 0; m < 12; m++) {
      var a = m * Math.PI / 6; ctx.beginPath(); ctx.moveTo(o[0] + Math.cos(a) * 180 * cam.k, o[1] + Math.sin(a) * 180 * cam.k);
      ctx.lineTo(o[0] + Math.cos(a) * 720 * cam.k, o[1] + Math.sin(a) * 720 * cam.k); ctx.stroke();
    }

    var focus = selected, near = focus ? adj[focus.id] : null;

    // region names
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '600 ' + Math.round(11 + 3 * Math.min(1, cam.k)) + 'px ui-monospace, Menlo, monospace';
    Object.keys(cats).forEach(function (id) {
      var c = cats[id]; if (!active[id] || !c.cx) return;
      var p = toScreen(c.lx, c.ly);
      ctx.fillStyle = focus ? 'rgba(227,211,176,0.12)' : 'rgba(227,211,176,0.32)';
      ctx.fillText(c.plural.toUpperCase().split('').join(' '), p[0], p[1]);
    });

    // threads
    edges.forEach(function (e) {
      if (!visible(e.a) || !visible(e.b)) return;
      var lit = focus && (e.a === focus || e.b === focus);
      var dim = (focus && !lit) || (matches && !(matches.has(e.a.id) && matches.has(e.b.id)));
      var p = toScreen(e.a.x, e.a.y), q = toScreen(e.b.x, e.b.y);
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]);
      ctx.strokeStyle = lit ? 'rgba(143,211,220,0.85)' : dim ? 'rgba(207,204,216,0.035)' : 'rgba(207,204,216,0.16)';
      ctx.lineWidth = lit ? 1.4 : 1; ctx.stroke();
    });

    // stars
    var labels = [];
    nodes.forEach(function (n) {
      if (!visible(n)) return;
      var p = toScreen(n.x, n.y);
      if (p[0] < -60 || p[0] > W + 60 || p[1] < -60 || p[1] > H + 60) return;
      var isSel = focus === n, isNear = near && near.has(n.id), isHover = hover === n;
      var dim = (focus && !isSel && !isNear) || (matches && !matches.has(n.id));
      var r = (n.featured ? 4.2 : 3.1) * Math.max(0.8, Math.min(1.6, Math.sqrt(cam.k)));
      if (isSel) r *= 1.7; else if (isNear || isHover) r *= 1.25;
      var col = n.color;
      if (isSel || (n.featured && !dim) || isHover) { // a restrained halo, not on everything
        var g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * (isSel ? 7 : 4.2));
        g.addColorStop(0, hexA(col, isSel ? 0.45 : 0.22)); g.addColorStop(1, hexA(col, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p[0], p[1], r * (isSel ? 7 : 4.2), 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = dim ? 0.16 : 1;
      shape(ctx, p[0], p[1], r, n.category); ctx.fillStyle = col; ctx.fill();
      if (isSel) { ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(p[0], p[1], r * 2.6, 0, Math.PI * 2); ctx.stroke(); }
      ctx.globalAlpha = 1;
      var showLabel = isSel || isNear || isHover || (!focus && !dim && (cam.k >= 1.15 || n.featured)) || (matches && matches.has(n.id));
      if (showLabel) labels.push({ n: n, x: p[0], y: p[1] + r + 6, strong: isSel || isHover, dim: dim && !isNear,
        rank: isSel || isHover ? 0 : isNear ? 1 : (matches && matches.has(n.id)) ? 2 : n.featured ? 3 : 4 });
    });

    // labels last, with a dark halo so they stay readable
    // labels last: most important first, and a label that would collide with one already placed is skipped
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    labels.sort(function (a, b) { return a.rank - b.rank; });
    var placed = [];
    labels = labels.filter(function (l) {
      ctx.font = (l.strong ? '600 15px ' : '13px ') + '"IM Fell", Georgia, serif';
      var w = ctx.measureText(l.n.title).width, box = [l.x - w / 2 - 3, l.y - 1, l.x + w / 2 + 3, l.y + 17];
      if (l.rank > 1 && placed.some(function (q) { return box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1]; })) return false;
      placed.push(box); return true;
    });
    labels.forEach(function (l) {
      ctx.font = (l.strong ? '600 15px ' : '13px ') + '"IM Fell", Georgia, serif';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(9,8,12,0.9)'; ctx.lineJoin = 'round';
      ctx.strokeText(l.n.title, l.x, l.y);
      ctx.fillStyle = l.strong ? '#ffffff' : l.dim ? 'rgba(207,204,216,0.4)' : 'rgba(225,222,234,0.92)';
      ctx.fillText(l.n.title, l.x, l.y);
    });
  }
  function hexA(hex, a) { var v = parseInt(hex.slice(1), 16); return 'rgba(' + (v >> 16 & 255) + ',' + (v >> 8 & 255) + ',' + (v & 255) + ',' + a + ')'; }

  function resize() {
    var r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    DPR = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    buildStarfield(); requestDraw();
  }

  /* ── hit testing ── */
  function hit(sx, sy, touch) {
    var best = null, bestD = touch ? 26 : 14;
    nodes.forEach(function (n) {
      if (!visible(n)) return;
      var p = toScreen(n.x, n.y), d = Math.hypot(p[0] - sx, p[1] - sy);
      if (d < bestD) { best = n; bestD = d; }
    });
    return best;
  }

  /* ── selection & panel ── */
  function select(n, opts) {
    opts = opts || {};
    selected = n;
    if (!n) {
      panel.hidden = true; announce('Showing the whole constellation.');
      setParam('focus', null);
      if (!opts.keepView) moveTo(fitTarget());
      requestDraw(); return;
    }
    if (!active[n.category]) { active[n.category] = true; syncChips(); }
    fillPanel(n);
    panel.hidden = false;
    var ids = [n.id].concat(Array.from(adj[n.id] || []).filter(function (id) { return visible(byId[id]); }));
    if (!opts.keepView) moveTo(ids.length > 1 ? fitTarget(ids) : { x: n.x + panelCovers() / 2 / 1.6, y: n.y + sheetCovers() / 2 / 1.6, k: 1.6 });
    if (!opts.fromThread) threadOrigin = null;
    setParam('focus', n.id);
    announce(n.title + ', ' + n.categoryLabel + '. ' + n.threads.length + (n.threads.length === 1 ? ' thread.' : ' threads.'));
    requestDraw();
  }
  function fillPanel(n) {
    panel.style.setProperty('--c', n.color);
    panel.querySelector('[data-p-cat]').innerHTML = '<span class="obs-glyph obs-glyph-' + n.category + '" aria-hidden="true"></span>' + esc(n.categoryLabel) + (n.status === 'in-progress' ? ' <span class="obs-badge">unfinished experiment</span>' : '');
    panel.querySelector('[data-p-title]').textContent = n.title;
    panel.querySelector('[data-p-text]').textContent = n.short;
    var link = panel.querySelector('[data-p-link]'); link.href = n.url; link.textContent = 'Open the full entry';
    var list = panel.querySelector('[data-p-threads]'), head = panel.querySelector('[data-p-threads-h]');
    head.textContent = n.threads.length ? 'Threads (' + n.threads.length + ')' : 'No threads yet';
    list.innerHTML = '';
    n.threads.forEach(function (t) {
      var o = byId[t.id]; if (!o) return;
      var li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.setAttribute('data-go', o.id);
      b.innerHTML = '<span class="obs-glyph obs-glyph-' + o.category + '" aria-hidden="true"></span>' + esc(o.title) + '<span class="obs-t-rel">' + esc(t.label) + ' · ' + esc(o.categoryLabel.toLowerCase()) + '</span>';
      b.title = t.note;
      li.appendChild(b); list.appendChild(li);
    });
    panel.scrollTop = 0;
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function announce(msg) { live.textContent = ''; setTimeout(function () { live.textContent = msg; }, 30); }

  panel.addEventListener('click', function (e) {
    var go = e.target.closest('[data-go]');
    if (go) { select(byId[go.getAttribute('data-go')]); panel.querySelector('[data-p-title]').focus({ preventScroll: true }); return; }
    if (e.target.closest('[data-close]')) { select(null); canvas.focus(); }
  });

  /* ── pointer: pan, tap, pinch, hover ── */
  var pointers = new Map(), drag = null, pinch = null, swallowClicksUntil = 0;
  document.addEventListener('click', function (e) {
    if (performance.now() < swallowClicksUntil && panel.contains(e.target)) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  function loc(e) { var r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  canvas.addEventListener('pointerdown', function (e) {
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic or already-released pointer */ }
    pointers.set(e.pointerId, loc(e));
    tween = null;
    if (pointers.size === 1) drag = { x: loc(e).x, y: loc(e).y, cx: cam.x, cy: cam.y, moved: false, type: e.pointerType };
    else if (pointers.size === 2) {
      var pts = Array.from(pointers.values());
      pinch = { d: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), k: cam.k, mid: [(pts[0].x + pts[1].x) / 2, (pts[0].y + pts[1].y) / 2] };
      drag = null;
    }
  });
  canvas.addEventListener('pointermove', function (e) {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, loc(e));
    if (pinch && pointers.size === 2) {
      var pts = Array.from(pointers.values()), d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      var mid = [(pts[0].x + pts[1].x) / 2, (pts[0].y + pts[1].y) / 2];
      var target = Math.max(0.2, Math.min(5, pinch.k * d / (pinch.d || 1)));
      zoomAt(target / cam.k, mid[0], mid[1]);
      cam.x -= (mid[0] - pinch.mid[0]) / cam.k; cam.y -= (mid[1] - pinch.mid[1]) / cam.k; pinch.mid = mid;
      return;
    }
    if (drag) {
      var L = loc(e), dx = L.x - drag.x, dy = L.y - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > (drag.type === 'touch' ? 8 : 4)) { drag.moved = true; canvas.classList.add('is-dragging'); }
      if (drag.moved) { cam.x = drag.cx - dx / cam.k; cam.y = drag.cy - dy / cam.k; requestDraw(); }
      return;
    }
    if (e.pointerType === 'mouse') {
      var Lh = loc(e), h = hit(Lh.x, Lh.y, false);
      if (h !== hover) { hover = h; canvas.classList.toggle('is-hover', !!h); requestDraw(); }
    }
  });
  function endPointer(e) {
    var wasTap = drag && !drag.moved && pointers.size === 1;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (wasTap && e.type === 'pointerup') {
      var Lt = loc(e), n = hit(Lt.x, Lt.y, e.pointerType !== 'mouse');
      // a tap's follow-up click would land on the sheet that just opened under the finger
      if (e.pointerType !== 'mouse') swallowClicksUntil = performance.now() + 450;
      if (n) select(n); else if (selected) select(null, { keepView: true });
    }
    if (!pointers.size) { drag = null; canvas.classList.remove('is-dragging'); }
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('pointerleave', function () { if (hover) { hover = null; canvas.classList.remove('is-hover'); requestDraw(); } });
  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    var dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    var Lw = loc(e); zoomAt(Math.exp(-dy * 0.0016), Lw.x, Lw.y);
  }, { passive: false });

  /* ── keyboard on the map ── */
  canvas.addEventListener('keydown', function (e) {
    var vis = order.filter(visible), i;
    switch (e.key) {
      case 'ArrowRight': case 'ArrowLeft':
        if (!vis.length) return;
        i = selected ? vis.indexOf(selected) : -1;
        i = e.key === 'ArrowRight' ? (i + 1) % vis.length : (i <= 0 ? vis.length - 1 : i - 1);
        select(vis[i]); break;
      case 'ArrowDown': case 'ArrowUp':
        // walk the threads of the star you started from, one at a time
        if (!selected) { if (vis.length) select(vis[0]); break; }
        if (!threadOrigin) { threadOrigin = selected; threadIdx = -1; }
        var th = threadOrigin.threads.map(function (t) { return byId[t.id]; }).filter(function (n) { return n && visible(n); });
        if (!th.length) { announce(threadOrigin.title + ' has no visible threads.'); threadOrigin = null; break; }
        threadIdx = e.key === 'ArrowDown' ? (threadIdx + 1) % th.length : (threadIdx <= 0 ? th.length - 1 : threadIdx - 1);
        var origin = threadOrigin;
        select(th[threadIdx], { fromThread: true });
        announce('Thread ' + (threadIdx + 1) + ' of ' + th.length + ' from ' + origin.title + ': ' + th[threadIdx].title + ', ' + th[threadIdx].categoryLabel + '.');
        break;
      case 'Enter': if (selected) location.href = selected.url; break;
      case 'Escape': if (selected) select(null); break;
      case '+': case '=': zoomAt(1.25, W / 2, H / 2); break;
      case '-': case '_': zoomAt(0.8, W / 2, H / 2); break;
      case '0': select(null); break;
      default: return;
    }
    e.preventDefault();
  });

  /* ── controls ── */
  stage.querySelectorAll('[data-zoom]').forEach(function (b) {
    b.addEventListener('click', function () { zoomAt(b.getAttribute('data-zoom') === 'in' ? 1.3 : 1 / 1.3, W / 2, H / 2); });
  });
  stage.querySelector('[data-reset]').addEventListener('click', function () {
    clearSearch(); chips.forEach(function (c) { active[c.getAttribute('data-filter')] = true; }); syncChips(); applyFilters(); select(null);
  });

  function syncChips() {
    chips.forEach(function (c) { c.setAttribute('aria-pressed', String(!!active[c.getAttribute('data-filter')])); });
  }
  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      var id = c.getAttribute('data-filter'), on = Object.keys(active).filter(function (k) { return active[k]; });
      if (on.length === 4 && active[id]) { Object.keys(active).forEach(function (k) { active[k] = k === id; }); } // first press: solo
      else if (on.length === 1 && active[id]) { Object.keys(active).forEach(function (k) { active[k] = true; }); } // last one: back to all
      else active[id] = !active[id];
      syncChips(); applyFilters();
      if (selected && !visible(selected)) select(null, { keepView: true });
      moveTo(fitTarget());
      var shown = Object.keys(active).filter(function (k) { return active[k]; }).map(function (k) { return cats[k].plural; });
      announce('Showing ' + shown.join(', ') + '.');
      setParam('cat', shown.length === 4 ? null : Object.keys(active).filter(function (k) { return active[k]; }).join(','));
    });
  });

  /* ── view toggle ── */
  function setView(v) {
    explorer.setAttribute('data-view', v);
    viewBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-view-btn') === v)); });
    setParam('view', v === 'list' ? 'list' : null);
    if (v === 'map') resize(); else if (!panel.hidden) { panel.hidden = true; selected = null; setParam('focus', null); }
  }
  viewBtns.forEach(function (b) { b.addEventListener('click', function () { setView(b.getAttribute('data-view-btn')); }); });

  /* ── search ── */
  function runSearch(q) {
    query = q.trim();
    var terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    matches = terms.length ? new Set(nodes.filter(function (n) { return terms.every(function (t) { return n.search.indexOf(t) !== -1; }); }).map(function (n) { return n.id; })) : null;
    applyFilters(); renderResults(); requestDraw();
    setParam('q', query || null);
  }
  function rankedMatches() {
    if (!matches) return [];
    var q = query.toLowerCase();
    return nodes.filter(function (n) { return matches.has(n.id); }).sort(function (a, b) {
      var sa = a.title.toLowerCase().indexOf(q) === 0 ? 0 : a.title.toLowerCase().indexOf(q) > 0 ? 1 : 2;
      var sb = b.title.toLowerCase().indexOf(q) === 0 ? 0 : b.title.toLowerCase().indexOf(q) > 0 ? 1 : 2;
      return sa - sb || a.title.localeCompare(b.title);
    });
  }
  function renderResults() {
    var list = rankedMatches();
    results.innerHTML = ''; resultIdx = -1;
    if (!matches || document.activeElement !== input) { results.hidden = true; input.setAttribute('aria-expanded', 'false'); return; }
    if (!list.length) {
      results.innerHTML = '<li class="obs-r-none" role="option" aria-disabled="true">No stars match “' + esc(query) + '”.</li>';
    } else {
      list.slice(0, 10).forEach(function (n, i) {
        var li = document.createElement('li');
        li.id = 'obs-r-' + i; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', 'false'); li.setAttribute('data-id', n.id);
        li.innerHTML = '<span class="obs-glyph obs-glyph-' + n.category + '" aria-hidden="true"></span><span>' + esc(n.title) + '</span><span class="obs-r-cat">' + esc(n.categoryLabel) + '</span>';
        results.appendChild(li);
      });
    }
    results.hidden = false; input.setAttribute('aria-expanded', 'true');
    announce(list.length ? list.length + (list.length === 1 ? ' result.' : ' results.') : 'No results.');
  }
  function chooseResult(id) {
    var n = byId[id]; if (!n) return;
    results.hidden = true; input.setAttribute('aria-expanded', 'false');
    if (explorer.getAttribute('data-view') === 'list') {
      var el = explorer.querySelector('.obs-ix-item[data-id="' + id + '"] a'); if (el) el.focus();
    } else { select(n); canvas.focus({ preventScroll: true }); }
  }
  function clearSearch() { input.value = ''; runSearch(''); }
  input.addEventListener('input', function () { runSearch(input.value); });
  input.addEventListener('focus', function () { if (matches) renderResults(); });
  input.addEventListener('blur', function () { setTimeout(function () { results.hidden = true; input.setAttribute('aria-expanded', 'false'); }, 150); });
  input.addEventListener('keydown', function (e) {
    var items = [].slice.call(results.querySelectorAll('[data-id]'));
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!items.length) return;
      e.preventDefault();
      resultIdx = e.key === 'ArrowDown' ? (resultIdx + 1) % items.length : (resultIdx <= 0 ? items.length - 1 : resultIdx - 1);
      items.forEach(function (li, i) { li.setAttribute('aria-selected', String(i === resultIdx)); });
      input.setAttribute('aria-activedescendant', items[resultIdx].id);
      items[resultIdx].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      var pick = items[resultIdx] || items[0]; if (pick) chooseResult(pick.getAttribute('data-id'));
    } else if (e.key === 'Escape') { if (input.value) clearSearch(); else input.blur(); }
  });
  results.addEventListener('mousedown', function (e) { var li = e.target.closest('[data-id]'); if (li) { e.preventDefault(); chooseResult(li.getAttribute('data-id')); } });

  /* ── list view filtering mirrors the map ── */
  function applyFilters() {
    var shown = 0;
    explorer.querySelectorAll('.obs-ix-group').forEach(function (g) {
      var cat = g.getAttribute('data-cat'), any = false;
      g.querySelectorAll('.obs-ix-item').forEach(function (li) {
        var ok = active[cat] && (!matches || matches.has(li.getAttribute('data-id')));
        li.hidden = !ok; if (ok) { any = true; shown++; }
      });
      g.hidden = !any;
    });
    listEmpty.hidden = shown > 0;
    mapEmpty.hidden = shown > 0;
    if (!shown) mapEmpty.textContent = matches ? 'No stars match \u201c' + query + '\u201d. Try another word, or clear the search.' : 'No categories are showing. Choose one above.';
    if (!shown) listEmpty.textContent = matches ? 'No entries match “' + query + '”. Try another word, or clear the search.' : 'No categories are showing. Choose one above.';
    requestDraw();
  }

  /* ── URL state (shareable views) ── */
  function setParam(k, v) {
    try {
      var u = new URL(location.href);
      if (v == null || v === '') u.searchParams.delete(k); else u.searchParams.set(k, v);
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (err) { /* older browsers: no URL state, everything else still works */ }
  }

  /* ── boot ── */
  getData().then(function (d) {
    d.categories.forEach(function (c) { cats[c.id] = c; active[c.id] = true; });
    nodes = d.entries.map(function (e) {
      var c = cats[e.category] || {};
      return { id: e.id, title: e.title, category: e.category, categoryLabel: c.label || e.category, color: c.color || '#cfccd8', short: e.short, url: e.url, featured: e.featured, status: e.status, threads: e.threads, search: e.search };
    });
    nodes.forEach(function (n) { byId[n.id] = n; adj[n.id] = new Set(); });
    edges = d.edges.filter(function (e) { return byId[e[0]] && byId[e[1]]; }).map(function (e) {
      adj[e[0]].add(e[1]); adj[e[1]].add(e[0]); return { a: byId[e[0]], b: byId[e[1]], type: e[2] };
    });
    order = nodes.slice().sort(function (a, b) { return a.title.localeCompare(b.title); });
    layout(d.categories);
    d.categories.forEach(function (c) {
      var mine = nodes.filter(function (n) { return n.category === c.id; });
      if (!mine.length) return;
      cats[c.id].cx = mine.reduce(function (s, n) { return s + n.x; }, 0) / mine.length;
      cats[c.id].cy = mine.reduce(function (s, n) { return s + n.y; }, 0) / mine.length;
      // the region's name sits just outside its cluster, on the side facing away from the centre
      var cc = cats[c.id], len = Math.hypot(cc.cx, cc.cy) || 1, ux = cc.cx / len, uy = cc.cy / len;
      var reach = Math.max.apply(null, mine.map(function (n) { return (n.x - cc.cx) * ux + (n.y - cc.cy) * uy; }));
      cc.lx = cc.cx + ux * (reach + 46); cc.ly = cc.cy + uy * (reach + 46);
    });

    var params = new URLSearchParams(location.search);
    if (params.get('cat')) {
      var want = params.get('cat').split(',');
      Object.keys(active).forEach(function (k) { active[k] = want.indexOf(k) !== -1; });
      if (!Object.keys(active).some(function (k) { return active[k]; })) Object.keys(active).forEach(function (k) { active[k] = true; });
      syncChips();
    }
    if (params.get('view') === 'list') setView('list');
    resize();
    var f = fitTarget(); cam.x = f.x; cam.y = f.y; cam.k = f.k;
    if (params.get('q')) { input.value = params.get('q'); runSearch(input.value); results.hidden = true; }
    applyFilters();
    var focus = params.get('focus');
    if (focus && byId[focus]) { select(byId[focus]); if (tween) { cam.x = tween.to.x; cam.y = tween.to.y; cam.k = tween.to.k; tween = null; } }
    else if (focus) announce('That star could not be found. Showing the whole constellation.');
    stage.setAttribute('data-ready', 'true');
    // read-only window into the map, used by the automated tests
    window.__observatory = {
      camera: function () { return { x: cam.x, y: cam.y, k: cam.k, moving: !!tween }; },
      selected: function () { return selected ? selected.id : null; },
      screen: function (id) { var n = byId[id]; if (!n) return null; var p = toScreen(n.x, n.y), r = canvas.getBoundingClientRect(); return { x: r.left + p[0], y: r.top + p[1] }; },
      visibleIds: function () { return nodes.filter(visible).map(function (n) { return n.id; }); },
    };
    requestDraw();
  }).catch(function () {
    stage.innerHTML = '<p class="obs-empty">The map could not be loaded just now. Every entry is still listed below.</p>';
    setView('list');
  });

  // the mobile bottom sheet belongs to the map: put it away when the map scrolls out of view
  var stageSeen = false;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (en.isIntersecting) stageSeen = true;
        else if (stageSeen && selected && isSheet()) select(null, { keepView: true });
      });
    }, { threshold: 0.15 }).observe(stage);
  }
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage); else window.addEventListener('resize', resize);
})();
