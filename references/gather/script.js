/* GATHER — scatter me, I gather.
   The word is sampled into grains. Each grain has a home, a spring
   back to it, and a memory of exactly where it belongs. Move through
   the word and grains scatter around your hand; click for a gust.
   Then they gather. Persistence is not never being scattered —
   it is knowing the way back. */
(function () {
  "use strict";
  var canvas = document.getElementById("field");
  var ctx = canvas.getContext("2d");
  var wordEl = document.getElementById("word");
  var readout = document.getElementById("readout");
  var stateEl = document.getElementById("state");
  var hint = document.getElementById("hint");
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var W = 0, H = 0, grains = [], fontPx = 100;
  var pointer = { x: -9999, y: -9999, px: -9999, py: -9999, active: false };
  var gusts = 0, homePct = 100, frame = 0, gustUntil = 0;

  /* deterministic-ish jitter so the grain field looks like itself */
  function rand(seed) {
    var x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function build() {
    W = window.innerWidth; H = window.innerHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    /* fit the word: measure at 100px, scale to the room */
    var probe = document.createElement("canvas").getContext("2d");
    probe.font = "900 100px 'Playfair Display', Georgia, serif";
    var w100 = probe.measureText("GATHER").width || 420;
    fontPx = Math.min((W * 0.92) / (w100 / 100), H * 0.52);
    wordEl.style.fontSize = fontPx + "px";

    /* sample the word offscreen */
    var off = document.createElement("canvas");
    off.width = W; off.height = H;
    var octx = off.getContext("2d");
    octx.font = "900 " + fontPx + "px 'Playfair Display', Georgia, serif";
    octx.textAlign = "center";
    octx.textBaseline = "middle";
    octx.fillStyle = "#fff";
    octx.fillText("GATHER", W / 2, H * 0.47);

    var step = W > 640 ? 4 : 2;
    var data;
    try {
      data = octx.getImageData(0, 0, W, H).data;
    } catch (e) {
      return; /* solid word stays — still reads */
    }
    grains = [];
    var i = 0;
    for (var y = 0; y < H; y += step) {
      for (var x = 0; x < W; x += step) {
        if (data[(y * W + x) * 4 + 3] > 140) {
          i++;
          grains.push({
            hx: x, hy: y, x: x, y: y, vx: 0, vy: 0,
            r: step * (0.34 + rand(i) * 0.2),
            accent: rand(i + 9999) < 0.09,
            phase: rand(i + 555) * Math.PI * 2
          });
        }
      }
    }
    document.body.classList.add("live");
    if (reduced) {
      hint.textContent = "reduced motion — the grains rest at home";
      draw(0);
      updateReadout();
    }
  }

  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    ctx.font = "900 " + fontPx + "px 'Playfair Display', Georgia, serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(239,230,212,0.055)";
    ctx.fillText("GATHER", W / 2, H * 0.47);
    var pass, g;
    for (pass = 0; pass < 2; pass++) {
      ctx.fillStyle = pass === 0 ? "#efe6d4" : "#ffb000";
      ctx.beginPath();
      for (var i = 0; i < grains.length; i++) {
        g = grains[i];
        if ((pass === 1) !== g.accent) continue;
        ctx.moveTo(g.x + g.r, g.y);
        ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }

  function step(t) {
    var radius = Math.max(80, Math.min(150, W * 0.11));
    var pvx = pointer.x - pointer.px, pvy = pointer.y - pointer.py;
    var home = 0;
    for (var i = 0; i < grains.length; i++) {
      var g = grains[i];
      /* spring home — the whole idea, in two lines */
      var k = t < gustUntil ? 0.010 : 0.032;
      g.vx += (g.hx - g.x) * k;
      g.vy += (g.hy - g.y) * k;
      /* idle breeze: a shimmer, never a scatter */
      g.vx += Math.sin(t * 0.0011 + g.phase) * 0.012;
      g.vy += Math.cos(t * 0.0009 + g.phase * 1.7) * 0.010;
      /* the hand: grains flee the pointer, and take its velocity */
      if (pointer.active) {
        var dx = g.x - pointer.x, dy = g.y - pointer.y;
        var d2 = dx * dx + dy * dy;
        if (d2 < radius * radius && d2 > 0.01) {
          var d = Math.sqrt(d2);
          var f = (1 - d / radius);
          g.vx += (dx / d) * f * f * 3.4 + pvx * f * 0.06;
          g.vy += (dy / d) * f * f * 3.4 + pvy * f * 0.06;
        }
      }
      g.vx *= 0.875; g.vy *= 0.875;
      g.x += g.vx; g.y += g.vy;
      var hx = g.x - g.hx, hy = g.y - g.hy;
      if (hx * hx + hy * hy < 36) home++;
    }
    homePct = grains.length ? Math.round((home / grains.length) * 100) : 100;
    pointer.px = pointer.x; pointer.py = pointer.y;
  }

  function updateReadout() {
    readout.textContent = W < 640
      ? "home " + homePct + "%"
      : "grains " + grains.length + " · home " + homePct + "%" + (gusts ? " · gusts " + gusts : "");
    var s = homePct >= 97 ? "gathered"
          : homePct >= 70 ? "gathering…"
          : homePct >= 35 ? "scattered"
          : "blown apart";
    if (stateEl.textContent !== s) stateEl.textContent = s;
  }

  function loop(t) {
    step(t);
    draw(t);
    if (++frame % 12 === 0) updateReadout();
    requestAnimationFrame(loop);
  }

  function gust(fromX) {
    gusts++; gustUntil = performance.now() + 950;
    var dir = fromX < W / 2 ? 1 : -1;
    for (var i = 0; i < grains.length; i++) {
      var g = grains[i];
      var lift = 1 - Math.abs(g.hy - H * 0.47) / (H * 0.5);
      g.vx += dir * (9 + rand(i + gusts * 7919) * 17) * (0.5 + lift);
      g.vy += (rand(i + gusts * 104729) - 0.62) * 13;
    }
    updateReadout();
  }

  var stage = document.getElementById("stage");
  stage.addEventListener("pointermove", function (e) {
    if (e.clientX === 0 && e.clientY === 0) return; /* spurious origin event */
    if (!pointer.active) { pointer.px = e.clientX; pointer.py = e.clientY; }
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true;
  });
  stage.addEventListener("pointerleave", function () { pointer.active = false; });
  stage.addEventListener("pointerdown", function (e) {
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true;
    if (!reduced) gust(e.clientX);
  });

  var resizeTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(build, 180);
  });

  /* build once the real face is in — measuring the fallback
     would sample the wrong word (the BREATHE/SWING lesson) */
  var started = false;
  function start() {
    if (started) return;
    started = true;
    build();
    updateReadout();
    if (!reduced) requestAnimationFrame(loop);
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(start);
    setTimeout(start, 1600); /* never leave the room empty */
  } else {
    start();
  }

  window.__gather = {
    state: function () {
      return { grains: grains.length, homePct: homePct, gusts: gusts, fontPx: Math.round(fontPx) };
    },
    gust: function () { gust(W * 0.2); },
    scatterAt: function (x, y) {
      pointer.px = pointer.x = x; pointer.py = pointer.y = y; pointer.active = true;
    },
    leave: function () { pointer.active = false; }
  };
})();
