// Render the canonical GLP specification. No Markdown is copied into the site.
(function () {
  "use strict";

  var RAW_URL = "https://raw.githubusercontent.com/msuiche/weightless/refs/heads/main/docs/spec/GLP.md";
  var statusEl = document.getElementById("spec-status");
  var contentEl = document.getElementById("spec-content");
  var tocEl = document.getElementById("spec-toc");
  var versionEl = document.getElementById("spec-version");

  function slugify(text) {
    return text.toLowerCase().trim()
      .replace(/[`*_~]/g, "")
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "") || "section";
  }

  function configureMarked() {
    var ids = new Map();
    var renderer = {
      heading: function (token) {
        var depth = token.depth;
        var html = this.parser.parseInline(token.tokens);
        var plain = html.replace(/<[^>]+>/g, "");
        var base = slugify(plain);
        var count = ids.get(base) || 0;
        ids.set(base, count + 1);
        var id = count ? base + "-" + count : base;
        return "<h" + depth + ' id="' + id + '">' + html + "</h" + depth + ">";
      }
    };
    marked.use({ gfm: true, breaks: false, renderer: renderer });
  }

  function enhanceDocument() {
    // Keep the Markdown title's permalink on the page's single heading.
    var title = contentEl.querySelector(":scope > h1:first-child");
    if (title) {
      document.querySelector(".spec-title h1").id = title.id;
      title.remove();
    }

    contentEl.querySelectorAll("table").forEach(function (table) {
      var wrap = document.createElement("div");
      wrap.className = "table-wrap";
      table.parentNode.insertBefore(wrap, table);
      wrap.appendChild(table);
    });

    contentEl.querySelectorAll("a[href]").forEach(function (a) {
      var href = a.getAttribute("href");
      if (/^https?:\/\//.test(href)) {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      }
    });

    var toc = document.createDocumentFragment();
    contentEl.querySelectorAll("h2[id], h3[id]").forEach(function (heading) {
      var a = document.createElement("a");
      a.href = "#" + heading.id;
      a.className = heading.tagName === "H3" ? "toc-h3" : "toc-h2";
      a.textContent = heading.textContent;
      toc.appendChild(a);
    });
    tocEl.textContent = "";
    tocEl.appendChild(toc);
  }

  function showVersion(markdown) {
    var versions = [];
    var match;
    var re = /spec_version\s*(?:=|`|)\s*(\d+)/g;
    while ((match = re.exec(markdown)) !== null) versions.push(Number(match[1]));
    if (versions.length) {
      versionEl.textContent = "v" + Math.max.apply(Math, versions);
      versionEl.hidden = false;
    }
  }

  function showError(error) {
    statusEl.className = "spec-error";
    statusEl.textContent = "The specification could not be loaded: " + error.message;
    var link = document.createElement("a");
    link.href = RAW_URL;
    link.textContent = " Read the canonical Markdown.";
    statusEl.appendChild(link);
  }

  function load() {
    if (!window.marked || !window.DOMPurify) {
      showError(new Error("the Markdown renderer failed to initialize"));
      return;
    }
    configureMarked();
    fetch(RAW_URL, { headers: { "Accept": "text/plain" } })
      .then(function (response) {
        if (!response.ok) throw new Error("GLP.md returned HTTP " + response.status);
        return response.text();
      })
      .then(function (markdown) {
        var rendered = marked.parse(markdown, { async: false });
        contentEl.innerHTML = DOMPurify.sanitize(rendered, {
          USE_PROFILES: { html: true },
          ADD_ATTR: ["id"]
        });
        enhanceDocument();
        showVersion(markdown);
        statusEl.hidden = true;
      })
      .catch(showError);
  }

  if (window.matchMedia("(max-width: 900px)").matches) {
    document.getElementById("toc-disclosure").removeAttribute("open");
  }

  load();
})();
