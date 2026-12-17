// render-vectors.js — the #files section from vectors.json.
// The JSON is the source of truth: add a vector there, reload, done.
// Fail-visible: a fetch/parse error prints the error into the section
// instead of leaving an empty list that looks like "no vectors".
(function () {
  "use strict";
  var ALT = { us: "United States", cn: "China", eu: "European Union" };
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  fetch("vectors.json?v=20261209")
    .then(function (r) {
      if (!r.ok) throw new Error("vectors.json " + r.status);
      return r.json();
    })
    .then(function (data) {
      var host = document.getElementById("vector-list");
      var frag = document.createDocumentFragment();
      data.vectors.forEach(function (v) {
        var a = document.createElement("a");
        a.className = "file";
        a.href = v.url;
        a.innerHTML =
          '<span class="num">' + esc(v.num) + "</span>" +
          '<span class="name"><img class="country-flag" src="flags/' +
          esc(v.flag) + '.svg" width="21" height="14" alt="Publisher: ' +
          esc(ALT[v.flag] || "") + '" title="Publisher: ' + esc(ALT[v.flag] || "") +
          '"><b>' + esc(v.glp) + "</b>. " + esc(v.model) + "</span>" +
          '<span class="meta">' + esc(v.meta) + "</span>" +
          '<span class="arrow" aria-hidden="true">→</span>';
        frag.appendChild(a);
      });
      host.textContent = "";
      host.appendChild(frag);
    })
    .catch(function (err) {
      document.getElementById("vector-list").textContent =
        "vector list failed to load: " + err;
    });
})();
