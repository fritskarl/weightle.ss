(function () {
  const slides = Array.from(document.querySelectorAll("section.slide"));
  const counter = document.getElementById("counter");
  const progress = document.getElementById("progress");
  const notes = document.getElementById("notes");
  const notesBody = document.getElementById("notes-body");
  let i = 0;
  function resize() {
    document.documentElement.style.setProperty('--scale', Math.min(innerWidth / 1600, innerHeight / 900));
  }
  addEventListener('resize', resize);
  resize();
  function show(n) {
    i = Math.max(0, Math.min(slides.length - 1, n));
    slides.forEach((s, k) => { s.classList.toggle("active", k === i); });
    counter.textContent = (i + 1) + " / " + slides.length;
    progress.style.width = ((i + 1) / slides.length * 100) + "%";
    const note = slides[i].querySelector(".note");
    notesBody.innerHTML = note ? note.innerHTML : "<em>No notes.</em>";
    location.hash = i + 1;
  }
  document.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || (e.target.closest("[data-interactive]") && [" ", "Enter"].includes(e.key))) return;
    if (["ArrowRight", "ArrowLeft", " ", "PageDown", "PageUp", "Home", "End"].includes(e.key)) e.preventDefault();
    if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") show(i + 1);
    else if (e.key === "ArrowLeft" || e.key === "PageUp") show(i - 1);
    else if (e.key === "Home") show(0);
    else if (e.key === "End") show(slides.length - 1);
    else if (e.key === "n" || e.key === "N") notes.classList.toggle("on");
    else if (e.key === "p" || e.key === "P") window.print();
    else if (e.key === "Escape") notes.classList.remove("on");
  });
  document.addEventListener("click", (e) => {
    if (notes.classList.contains("on") || e.target.closest("a, button, [data-interactive]")) return;
    show(i + (e.clientX > window.innerWidth / 2 ? 1 : -1));
  });
  window.addEventListener("hashchange", () => {
    const n = parseInt((location.hash || "").slice(1), 10);
    if (!isNaN(n) && n - 1 !== i) show(n - 1);
  });
  const h = parseInt((location.hash || "").slice(1), 10);
  show(isNaN(h) ? 0 : h - 1);
})();
