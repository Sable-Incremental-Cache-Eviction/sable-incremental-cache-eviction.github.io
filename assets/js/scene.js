// Interactive parts of the Sable website:
//   - --mx and --my (-1..1) on each [data-scene], from the pointer: the background blobs
//     shift with them, each by its own depth, and the cache card tilts;
//   - the cache card on the home page: each rule update evicts 1 to 10 random entries.
// With prefers-reduced-motion, nothing moves.
(function () {
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------------- card tilt ----------------

  function startTilt(scene) {
    if (reduceMotion) return;
    var frame = 0, x = 0, y = 0;
    scene.addEventListener("pointermove", function (e) {
      var r = scene.getBoundingClientRect();
      x = ((e.clientX - r.left) / r.width) * 2 - 1;
      y = ((e.clientY - r.top) / r.height) * 2 - 1;
      if (frame) return;
      frame = requestAnimationFrame(function () {
        frame = 0;
        scene.style.setProperty("--mx", x.toFixed(3));
        scene.style.setProperty("--my", y.toFixed(3));
      });
    });
    scene.addEventListener("pointerleave", function () {
      scene.style.setProperty("--mx", 0);
      scene.style.setProperty("--my", 0);
    });
  }

  // ---------------- cache card ----------------

  function startCache(card) {
    var tiles = Array.prototype.slice.call(card.querySelectorAll(".tiles b"));
    var count = card.querySelector(".evicted-count");
    var update = card.querySelector(".update");
    var total = tiles.length;

    function pick(k) {
      var idx = tiles.map(function (_, i) { return i; });
      for (var i = idx.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = idx[i]; idx[i] = idx[j]; idx[j] = tmp;
      }
      return idx.slice(0, k).map(function (i) { return tiles[i]; });
    }

    function cycle() {
      var chosen = pick(1 + Math.floor(Math.random() * 10));
      update.classList.add("show");
      setTimeout(function () {
        chosen.forEach(function (b) { b.classList.add("hot"); });
      }, 450);
      setTimeout(function () {
        chosen.forEach(function (b) { b.classList.remove("hot"); b.classList.add("gone"); });
        count.textContent = chosen.length;
      }, 1050);
      setTimeout(function () {
        update.classList.remove("show");
        chosen.forEach(function (b) { b.classList.remove("gone"); });
      }, 2500);
    }

    card.querySelector(".total").textContent = total;
    if (reduceMotion) {
      pick(3).forEach(function (b) { b.classList.add("gone"); });
      count.textContent = 3;
      update.classList.add("show");
      return;
    }
    cycle();
    setInterval(cycle, 3400);
  }

  document.querySelectorAll("[data-scene]").forEach(startTilt);
  document.querySelectorAll(".cache-card").forEach(startCache);
})();
