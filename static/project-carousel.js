// Native scroll snapping handles touch, trackpad and tab navigation.
(function () {
  "use strict";

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  document.querySelectorAll("[data-carousel]").forEach(section => {
    const id = section.dataset.carousel;
    const track = document.getElementById(id + "-track");
    const prev = document.getElementById(id + "-prev");
    const next = document.getElementById(id + "-next");
    const count = document.getElementById(id + "-count");
    const cards = Array.from(track.children);
    const toggle = document.getElementById(id + "-autoplay");
    const pad = n => String(n).padStart(2, "0");
    let step, visible, last;
    let resumeAt = 0;

    function current() {
      return Math.max(0, Math.min(last, Math.round(track.scrollLeft / step)));
    }

    let previousIndex;
    function update() {
      const i = current();
      if (i === previousIndex) return;
      previousIndex = i;
      const start = cards.indexOf(track.children[i]);
      const end = (start + visible - 1) % cards.length;
      const range = visible === 1 ? pad(start + 1) : `${pad(start + 1)}–${pad(end + 1)}`;
      const label = `${range} / ${pad(cards.length)}`;
      if (count.textContent !== label) count.textContent = label;
      const loop = track.classList.contains("rolling");
      prev.disabled = !loop && i === 0;
      next.disabled = !loop && i === last;
    }

    function measure() {
      step = cards.length > 1
        ? track.children[1].getBoundingClientRect().left - track.children[0].getBoundingClientRect().left
        : track.clientWidth;
      visible = cards.length - Math.round((track.scrollWidth - track.clientWidth) / step);
      last = cards.length - visible;
      previousIndex = undefined;
      prev.hidden = next.hidden = last === 0;
      if (toggle) syncAutoplay();
      else update();
    }

    // Reuse the offscreen card, keeping the visible cards at the same coordinates.
    function recycle(direction) {
      previousIndex = undefined;
      const offset = track.scrollLeft;
      if (direction > 0) track.append(track.firstElementChild);
      else track.prepend(track.lastElementChild);
      track.scrollLeft = offset - direction * step;
    }

    function hold() {
      resumeAt = performance.now() + 1800;
    }

    function move(delta) {
      if (track.classList.contains("rolling")) {
        hold();
        if (delta < 0 && current() === 0) recycle(-1);
        if (delta > 0 && current() === last) recycle(1);
      }
      track.scrollTo({ left: (current() + delta) * step, behavior: reduced.matches ? "instant" : "smooth" });
    }

    prev.addEventListener("click", () => move(-1));
    next.addEventListener("click", () => move(1));
    track.addEventListener("scroll", update, { passive: true });
    track.addEventListener("keydown", event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      if (!delta) return;
      event.preventDefault();
      if (event.target.parentElement === track && event.target.matches("a")) {
        const sibling = delta > 0 ? event.target.nextElementSibling : event.target.previousElementSibling;
        sibling?.focus();
      } else {
        move(delta);
      }
    });
    let inView = false;
    let paused = false;
    let dragging = false;
    let frame, previous, fraction;
    const root = document.documentElement;

    function advance(time) {
      // Accumulate subpixels so high refresh rates don't round the movement to zero.
      const elapsed = Math.min(time - previous, 64);
      previous = time;
      if (time >= resumeAt) {
        fraction += elapsed * .07;
        if (fraction >= 1) {
          const pixels = Math.floor(fraction);
          fraction -= pixels;
          if (track.scrollLeft + pixels >= track.scrollWidth - track.clientWidth) recycle(1);
          track.scrollLeft += pixels;
        }
      }
      frame = requestAnimationFrame(advance);
    }

    function syncAutoplay() {
      cancelAnimationFrame(frame);
      toggle.hidden = !last || reduced.matches || root.dataset.motion === "paused";
      const reading = track.matches(":focus-visible") || track.querySelector(":focus-visible");
      const running = !paused && !toggle.hidden && inView && !document.hidden && !reading && !dragging;
      // A pointer press or a pause must freeze the current position, not snap to another link.
      track.classList.toggle("rolling", !toggle.hidden && !reading);
      previousIndex = undefined;
      count.setAttribute("aria-live", running ? "off" : "polite");
      update();
      if (running) {
        previous = performance.now();
        fraction = 0;
        frame = requestAnimationFrame(advance);
      }
    }

    measure();
    new ResizeObserver(measure).observe(track);
    if (!toggle) return;

    toggle.addEventListener("click", () => {
      paused = !paused;
      toggle.classList.toggle("paused", paused);
      toggle.setAttribute("aria-label", paused ? "Resume automatic rotation" : "Pause automatic rotation");
      syncAutoplay();
    });
    track.addEventListener("pointerdown", () => {
      dragging = true;
      syncAutoplay();
    });
    function release() {
      if (!dragging) return;
      dragging = false;
      hold();
      syncAutoplay();
    }
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    track.addEventListener("wheel", hold, { passive: true });
    track.addEventListener("focusin", syncAutoplay);
    track.addEventListener("focusout", syncAutoplay);
    document.addEventListener("visibilitychange", syncAutoplay);
    reduced.addEventListener("change", syncAutoplay);
    new MutationObserver(syncAutoplay).observe(root, { attributes: true, attributeFilter: ["data-motion"] });
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncAutoplay();
    }).observe(track);
  });

  // Keep the baked-in star count if GitHub is unavailable.
  document.querySelectorAll(".project-card[data-repo]").forEach(function (card) {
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
