// Grains in the home hero, on two canvases:
//   - canvas.grains: the <h1 class="hero-title"> sampled at its exact size and position;
//   - canvas.field: dense δ glyphs (Noto Serif) in the background: a huge one as tall as the
//     hero, at its left edge with about two thirds of it showing; and on the right side a
//     capital Δ (upper, tilted counterclockwise) and a smaller δ (lower, tilted clockwise),
//     placed mostly clear of the cache card, the stats, the text, and each other. The placement is the same on every load; the δs do not change or move on
//     their own.
// Every grain has a home and a spring back to it. Moving the pointer scatters the grains
// around it; then they gather again. Only pointer movement interacts. With
// prefers-reduced-motion, the grains rest at home. Without canvas, the <h1> stays as text.
(function () {
  "use strict";
  var hero = document.querySelector(".hero");
  var title = hero && hero.querySelector(".hero-title");
  var titleCanvas = hero && hero.querySelector("canvas.grains");
  var fieldCanvas = hero && hero.querySelector("canvas.field");
  if (!titleCanvas || !title) return;
  var tctx = titleCanvas.getContext("2d");
  var fctx = fieldCanvas ? fieldCanvas.getContext("2d") : null;
  if (!tctx) return;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // phones get no δ field: the CSS hides its canvas, and this skips building and animating it
  var phone = window.matchMedia("(max-width: 640px)");
  function fieldOn() { return !!fctx && !phone.matches; }

  var TITLE_SHADES = ["#16120f", "#3d1f12", "#7c2d12", "#c2410c", "#ff6a2a"];  // the title gradient
  var TITLE_ACCENT = "#ffc93c";
  // rust, ember, persimmon, and tangerine, each blended 59% toward the cream background
  var FIELD_SHADES = ["#c9a597", "#e6ae94", "#ffbfa1", "#ffd29c"];
  var DELTA_FONT = '600 {size}px "Noto Serif", Georgia, "Times New Roman", serif';

  var W = 0, H = 0, dpr = 1;
  var pointer = { x: -9999, y: -9999, px: -9999, py: -9999, active: false };
  var running = false;

  function rand(seed) {
    var x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function sizeCanvas(canvas, ctx) {
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // one spring step for a set of grains; radius and force set how far the hand reaches
  function physics(list, t, k, damping, shimmer, radius, force) {
    var pvx = pointer.x - pointer.px, pvy = pointer.y - pointer.py, r2 = radius * radius;
    for (var i = 0; i < list.length; i++) {
      var g = list[i];
      g.vx += (g.hx - g.x) * k;
      g.vy += (g.hy - g.y) * k;
      g.vx += Math.sin(t * 0.0011 + g.phase) * shimmer;
      g.vy += Math.cos(t * 0.0009 + g.phase * 1.7) * shimmer * 0.85;
      if (pointer.active) {
        var dx = g.x - pointer.x, dy = g.y - pointer.y, d2 = dx * dx + dy * dy;
        if (d2 < r2 && d2 > 0.01) {
          var d = Math.sqrt(d2), f = 1 - d / radius;
          g.vx += (dx / d) * f * f * force + pvx * f * 0.06;
          g.vy += (dy / d) * f * f * force + pvy * f * 0.06;
        }
      }
      g.vx *= damping; g.vy *= damping;
      g.x += g.vx; g.y += g.vy;
    }
  }

  function fillBuckets(ctx, buckets, colors) {
    buckets.forEach(function (list, b) {
      ctx.fillStyle = colors[b];
      ctx.beginPath();
      for (var i = 0; i < list.length; i++) {
        var g = list[i];
        ctx.moveTo(g.x + g.r, g.y);
        ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
      }
      ctx.fill();
    });
  }

  // ---------------- the title ----------------

  var T = { grains: [], buckets: [], text: "", font: "", spacing: "0px", x: 0, y: 0, fontPx: 100,
            rest: "", baseline: 0, restX: 0 };

  function paintTitle(ctx) {
    ctx.textBaseline = "alphabetic";
    ctx.font = T.font;
    if ("letterSpacing" in ctx) ctx.letterSpacing = T.spacing;
    ctx.fillText(T.rest, T.restX, T.baseline);
  }

  function buildTitle() {
    var hr = hero.getBoundingClientRect(), tr = title.getBoundingClientRect();
    var cs = getComputedStyle(title);
    T.text = title.textContent.trim();
    T.font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
    T.spacing = cs.letterSpacing === "normal" ? "0px" : cs.letterSpacing;
    var fontPx = parseFloat(cs.fontSize);
    T.fontPx = fontPx;
    T.x = tr.left - hr.left;
    T.y = tr.top - hr.top + tr.height / 2;

    var off = document.createElement("canvas");
    off.width = Math.ceil(W); off.height = Math.ceil(H);
    var o = off.getContext("2d");
    // the baseline that textBaseline "middle" at T.y would use
    o.font = T.font;
    if ("letterSpacing" in o) o.letterSpacing = T.spacing;
    var fm = o.measureText(T.text);
    T.baseline = T.y + ((fm.fontBoundingBoxAscent || fontPx * 0.9) - (fm.fontBoundingBoxDescent || fontPx * 0.25)) / 2;
    T.rest = T.text; T.restX = T.x;
    o.fillStyle = "#fff";
    paintTitle(o);
    var data;
    try { data = o.getImageData(0, 0, off.width, off.height).data; } catch (e) { return false; }

    var step = W > 640 ? 3 : 2;
    var x0 = Math.max(0, Math.floor(T.x - fontPx * 0.2)), x1 = Math.min(off.width, Math.ceil(T.x + tr.width + fontPx * 0.4));
    var y0 = Math.max(0, Math.floor(T.y - fontPx)), y1 = Math.min(off.height, Math.ceil(T.y + fontPx));
    var span = Math.max(1, x1 - x0), i = 0;
    T.grains = [];
    T.buckets = TITLE_SHADES.map(function () { return []; }).concat([[]]);
    for (var y = y0; y < y1; y += step) {
      for (var x = x0; x < x1; x += step) {
        if (data[(y * off.width + x) * 4 + 3] > 140) {
          i++;
          var g = { hx: x, hy: y, x: x, y: y, vx: 0, vy: 0, r: step * (0.36 + rand(i) * 0.2), phase: rand(i + 555) * Math.PI * 2 };
          var b = rand(i + 9999) < 0.09 ? TITLE_SHADES.length
                : Math.min(TITLE_SHADES.length - 1, Math.floor(((x - x0) / span) * TITLE_SHADES.length * 1.15));
          T.grains.push(g);
          T.buckets[b].push(g);
        }
      }
    }
    return true;
  }

  function drawTitle() {
    tctx.clearRect(0, 0, W, H);
    tctx.fillStyle = "rgba(22, 18, 15, 0.05)";       // a faint ghost of the word
    paintTitle(tctx);
    fillBuckets(tctx, T.buckets, TITLE_SHADES.concat([TITLE_ACCENT]));
  }

  // ---------------- the background patterns ----------------

  var F = { grains: [], buckets: [] };
  var TEXT = ".hero-title, .hero-sub, .lede, .badge, .buttons, .stats";
  var DENSITY = 2.6;   // px between grains in the shapes

  // filled shapes, as lists of grain homes around (cx, cy)
  // a glyph (δ by default), sampled into homes centered on (0, 0) and `height` px tall
  function deltaGlyph(height, ch) {
    ch = ch || "δ";
    var o = document.createElement("canvas").getContext("2d");
    o.font = DELTA_FONT.replace("{size}", 200);
    var m = o.measureText(ch);
    var size = 200 * height / Math.max(1, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
    o.font = DELTA_FONT.replace("{size}", size.toFixed(1));
    m = o.measureText(ch);
    var gw = Math.ceil(m.actualBoundingBoxLeft + m.actualBoundingBoxRight), gh = Math.ceil(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
    var off = document.createElement("canvas");
    off.width = gw + 8; off.height = gh + 8;
    var c = off.getContext("2d");
    c.font = o.font; c.fillStyle = "#fff";
    c.fillText(ch, 4 + m.actualBoundingBoxLeft, 4 + m.actualBoundingBoxAscent);
    var data;
    try { data = c.getImageData(0, 0, off.width, off.height).data; } catch (e) { return { pts: [], width: 0 }; }
    var pts = [];
    for (var y = 0; y < off.height; y += DENSITY) {
      for (var x = 0; x < off.width; x += DENSITY) {
        var xi = Math.round(x), yi = Math.round(y);
        if (data[(yi * off.width + xi) * 4 + 3] > 140) pts.push([x - off.width / 2, y - off.height / 2]);
      }
    }
    return { pts: pts, width: off.width };
  }
  // the glyphs on the right side: [height as a fraction of the hero's, tilt in degrees
  // (positive is clockwise), glyph, nudge right and nudge down after placement, as fractions
  // of the hero's height]; the first is placed lower and the second higher
  var RIGHT_DELTAS = [[0.42, 12, "δ", 0.04, 0.06], [0.24, -18, "Δ", -0.045, 0]];

  // a deterministic spot for a δ of `height` px, mostly clear of the card and of `taken`
  function placeDelta(height, rects, taken, seed) {
    var best = null, bestScore = Infinity, s = seed, half = height / 2;
    for (var a = 0; a < 240; a++) {
      var x = W * (0.56 + rand(++s) * 0.5), y = H * (0.04 + rand(++s) * 0.92), score = 0;
      // overlap with the card, the stats, and the text, as a fraction of the δ's box
      rects.forEach(function (r) {
        var ox = Math.max(0, Math.min(x + half * 0.6, r[2] + 16) - Math.max(x - half * 0.6, r[0] - 16));
        var oy = Math.max(0, Math.min(y + half, r[3] + 16) - Math.max(y - half, r[1] - 16));
        score += (ox * oy) / (height * 1.2 * height * 0.6) * 2;
      });
      // off the canvas: a little is fine, most of it is not
      var off = Math.max(0, x + half * 0.6 - W) + Math.max(0, half - y) + Math.max(0, y + half - H);
      score += off / height * 0.6;
      // never touch another δ: compare boxes (enlarged for the tilt) with a margin
      var hw = half * 0.75, hh = half * 1.05, margin = 18;
      taken.forEach(function (t) {
        var ox = Math.min(x + hw, t[0] + t[3]) - Math.max(x - hw, t[0] - t[3]) + margin;
        var oy = Math.min(y + hh, t[1] + t[4]) - Math.max(y - hh, t[1] - t[4]) + margin;
        if (ox > 0 && oy > 0) score += 10 + (ox * oy) / (hw * hh);
      });
      if (score < bestScore) { bestScore = score; best = [x, y, half, hw, hh]; }
    }
    return best;
  }

  function buildField() {
    if (!fieldOn()) return;
    var hr = hero.getBoundingClientRect(), card = hero.querySelector(".cache-card");
    var homes = [];

    // the left edge: a δ as tall as the hero, about two thirds of it showing
    var glyph = deltaGlyph(H * 0.94), shift = glyph.width * 0.1;
    glyph.pts.forEach(function (p) { var x = p[0] + shift; if (x >= 0) homes.push([x, H * 0.5 + p[1]]); });

    // the right side: a capital Δ and a smaller δ, tilted
    function rectsOf(selector) {
      return Array.prototype.map.call(hero.querySelectorAll(selector), function (el) {
        var r = el.getBoundingClientRect();
        return [r.left - hr.left, r.top - hr.top, r.right - hr.left, r.bottom - hr.top];
      });
    }
    var textRects = rectsOf(TEXT), avoid = textRects.concat(card ? rectsOf(".cache-card") : []);
    var taken = [];
    RIGHT_DELTAS.forEach(function (spec, k) {
      var h = H * spec[0], spot = placeDelta(h, avoid, taken, 1000 + k * 977);
      taken.push(spot);
      spot = [spot[0] + H * spec[3], spot[1] + H * spec[4]];
      var a = spec[1] * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
      deltaGlyph(h, spec[2]).pts.forEach(function (p) {
        var x = spot[0] + p[0] * cos - p[1] * sin, y = spot[1] + p[0] * sin + p[1] * cos;
        if (x >= 0 && x <= W && y >= 0 && y <= H) homes.push([x, y]);
      });
    });

    F.grains = []; F.buckets = FIELD_SHADES.map(function () { return []; });
    homes.forEach(function (h, i) {
      var g = { hx: h[0], hy: h[1], vx: 0, vy: 0, r: 1.0 + rand(i + 3) * 0.45, phase: rand(i + 101) * Math.PI * 2 };
      // start a little scattered, so that the shapes assemble once on load
      g.x = reduced ? h[0] : h[0] + (rand(i + 31) - 0.5) * 120;
      g.y = reduced ? h[1] : h[1] + (rand(i + 77) - 0.5) * 120;
      F.grains.push(g);
      F.buckets[Math.floor(rand(i + 211) * FIELD_SHADES.length)].push(g);
    });
  }

  function drawField() {
    if (!fieldOn()) return;
    fctx.clearRect(0, 0, W, H);
    fillBuckets(fctx, F.buckets, FIELD_SHADES);
  }

  // ---------------- the loop ----------------

  function build() {
    var hr = hero.getBoundingClientRect();
    W = hr.width; H = hr.height;
    dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    sizeCanvas(titleCanvas, tctx);
    if (fieldOn()) sizeCanvas(fieldCanvas, fctx);
    if (!buildTitle()) return;
    buildField();
    hero.classList.add("grains-live");
    drawField();
    drawTitle();
  }

  function loop(t) {
    if (!running) return;
    // the hand reaches about a quarter of the letter height into the title
    physics(T.grains, t, 0.032, 0.875, 0.012, Math.max(42, Math.min(105, T.fontPx * 0.4725)), 2.6);
    if (fieldOn()) physics(F.grains, t, 0.03, 0.88, 0.006, Math.max(70, Math.min(122.5, W * 0.07875)), 2.6);
    pointer.px = pointer.x; pointer.py = pointer.y;
    drawField();
    drawTitle();
    requestAnimationFrame(loop);
  }
  function setRunning(on) {
    if (reduced || on === running) return;
    running = on;
    if (on) requestAnimationFrame(loop);
  }

  hero.addEventListener("pointermove", function (e) {
    var r = hero.getBoundingClientRect();
    var x = e.clientX - r.left, y = e.clientY - r.top;
    if (!pointer.active) { pointer.px = x; pointer.py = y; }
    pointer.x = x; pointer.y = y; pointer.active = true;
  });
  hero.addEventListener("pointerleave", function () { pointer.active = false; });

  var resizeTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(build, 180);
  });

  // sample only once the real font has loaded, or the grains would form the fallback face
  var started = false;
  function start() {
    if (started) return;
    started = true;
    build();
    new IntersectionObserver(function (entries) { setRunning(entries[0].isIntersecting); }).observe(hero);
  }
  if (document.fonts && document.fonts.ready) {
    var deltaFont = document.fonts.load(DELTA_FONT.replace("{size}", 100), "δΔ").catch(function () {});
    Promise.all([document.fonts.ready, deltaFont]).then(start);
    setTimeout(start, 1600);
  } else {
    start();
  }
})();
