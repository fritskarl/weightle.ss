// Escape closes the innermost disclosure and returns focus to its button.
(function () {
  var nav = document.querySelector("nav"), btn = document.getElementById("nav-toggle");
  var resources = document.getElementById("resources-toggle");
  function setOpen(open) {
    if (!open) resources.setAttribute("aria-expanded", "false");
    nav.classList.toggle("open", open);
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    btn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }
  btn.addEventListener("click", function () { setOpen(!nav.classList.contains("open")); });
  resources.addEventListener("click", function () {
    resources.setAttribute("aria-expanded", String(resources.getAttribute("aria-expanded") !== "true"));
  });
  function dismiss(e) {
    if (!nav.contains(e.target) || e.target.closest("a") && e.type === "click") setOpen(false);
    else if (!resources.parentElement.contains(e.target)) resources.setAttribute("aria-expanded", "false");
  }
  document.addEventListener("click", dismiss);
  document.addEventListener("focusin", dismiss);
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (resources.getAttribute("aria-expanded") === "true") {
      resources.setAttribute("aria-expanded", "false");
      resources.focus();
    } else if (nav.classList.contains("open")) {
      setOpen(false);
      btn.focus();
    }
  });
  matchMedia("(max-width: 960px)").addEventListener("change", function () { setOpen(false); });
})();

// light/dark theme: OS preference by default, manual toggle persisted to
// localStorage. data-theme attribute wins over the media query (see CSS).
(function () {
  var root = document.documentElement, btn = document.getElementById("theme-toggle");
  var mq = window.matchMedia("(prefers-color-scheme: light)");
  function effective() {
    return root.getAttribute("data-theme") || (mq.matches ? "light" : "dark");
  }
  function paint() {
    var light = effective() === "light";
    btn.classList.toggle("is-light", light);
    btn.setAttribute("aria-label", "Switch to " + (light ? "dark" : "light") + " theme");
  }
  paint();
  btn.addEventListener("click", function () {
    var t = effective() === "light" ? "dark" : "light";
    root.setAttribute("data-theme", t);
    localStorage.setItem("theme", t);
    paint();
  });
  mq.addEventListener("change", function () {
    if (localStorage.getItem("theme")) return;   // manual choice wins
    paint();
  });
})();
