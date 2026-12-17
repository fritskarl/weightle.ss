// project-carousel.js — featured-projects carousel (scroll-snap + arrows +
// counter) and live GitHub star counts with a baked-in fallback.
// Static site, no dependencies. Respects prefers-reduced-motion.
(function () {
  "use strict";

  var track = document.getElementById("projects-track");
  var prev = document.getElementById("projects-prev");
  var next = document.getElementById("projects-next");
  var count = document.getElementById("projects-count");
  if (!track || !prev || !next || !count) return;

  var cards = Array.prototype.slice.call(track.querySelectorAll(".project-card"));
  var smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function pad(n) { return n < 10 ? "0" + n : "" + n; }

  function current() {
    var w = track.clientWidth || 1;
    var i = Math.round(track.scrollLeft / w);
    return Math.max(0, Math.min(cards.length - 1, i));
  }

  function update() {
    var i = current();
    count.textContent = pad(i + 1) + " / " + pad(cards.length);
    prev.disabled = i === 0;
    next.disabled = i === cards.length - 1;
  }

  function go(i) {
    i = Math.max(0, Math.min(cards.length - 1, i));
    track.scrollTo({ left: i * track.clientWidth, behavior: smooth ? "smooth" : "auto" });
  }

  prev.addEventListener("click", function () { go(current() - 1); });
  next.addEventListener("click", function () { go(current() + 1); });
  track.addEventListener("scroll", function () { window.requestAnimationFrame(update); }, { passive: true });

  // keyboard arrows when the track (or a card in it) has focus
  track.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") { e.preventDefault(); go(current() - 1); }
    if (e.key === "ArrowRight") { e.preventDefault(); go(current() + 1); }
  });

  window.addEventListener("resize", update);
  update();

  // Live star counts: baked-in data-stars is the fallback; the GitHub API
  // refreshes it when reachable. Anonymous, one request per repo, silent fail.
  cards.forEach(function (card) {
    var repo = card.getAttribute("data-repo");
    var chip = card.querySelector(".star-chip");
    if (!repo || !chip) return;
    fetch("https://api.github.com/repos/" + repo, { headers: { Accept: "application/vnd.github+json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && typeof d.stargazers_count === "number") {
          chip.textContent = "\u2605 " + d.stargazers_count;
          chip.setAttribute("data-stars", String(d.stargazers_count));
          chip.title = d.stargazers_count + " GitHub stars";
        }
      })
      .catch(function () { /* keep the fallback number */ });
  });
})();
