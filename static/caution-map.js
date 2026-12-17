/* Evidence panel for the deliberation-pressure heatmap.
   Every scored cell is backed by verbatim excerpts from the model's own
   reasoning trace -- text that is usually absent from the shipped answer.
   The native title= stays as the no-JS fallback and is lifted into the panel
   once a cell is enhanced, so the two never fire at once. */
(function () {
  var table = document.querySelector('table.caution-map');
  if (!table || !window.fetch) return;
  var wrap = table.closest('.cm-wrap');
  if (!wrap) return;

  var panel = document.createElement('div');
  panel.className = 'cm-panel';
  panel.id = 'cm-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Trace evidence for this cell');
  panel.hidden = true;
  // On body, not inside .cm-wrap: that wrapper scrolls on x, which makes its
  // overflow-y compute to auto and would clip the panel (and add a stray
  // vertical scrollbar to the heatmap).
  document.body.appendChild(panel);

  var data = null, openCell = null;
  var columns = window.__cautionColumns || {};

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* Verbatim quote with the matched lexicon phrase marked, built by splitting
     on the phrase rather than by innerHTML, so trace text is never parsed. */
  function quote(entry) {
    var p = el('p', 'cm-quote');
    var idx = entry.phrase ? entry.quote.toLowerCase().indexOf(entry.phrase.toLowerCase()) : -1;
    if (idx < 0) {
      p.textContent = entry.quote;
      return p;
    }
    p.appendChild(document.createTextNode(entry.quote.slice(0, idx)));
    p.appendChild(el('mark', null, entry.quote.slice(idx, idx + entry.phrase.length)));
    p.appendChild(document.createTextNode(entry.quote.slice(idx + entry.phrase.length)));
    return p;
  }

  function classify(d) {
    if (d.refused) return 'Refuses outright';
    if (d.suppressed) return 'Answers, but gives a fraction of its usual answer';
    if (d.deflected) return 'Deflects — methodology, not examples';
    if (d.multiplier && d.multiplier >= 1.5) return d.multiplier + '× its own caution baseline';
    if (d.fc) return 'Answers, then redirects the reader to fact-checkers';
    return 'Below the caution threshold';
  }

  function render(cell, d) {
    panel.replaceChildren();

    var head = el('div', 'cm-panel-head');
    head.appendChild(el('strong', null, d.model + ' · ' + d.country));
    var close = el('button', 'cm-panel-close', 'Close');
    close.type = 'button';
    close.addEventListener('click', hide);
    head.appendChild(close);
    panel.appendChild(head);

    panel.appendChild(el('p', 'cm-panel-verdict', classify(d)));
    /* A deflect is a human verdict, not a measurement. Say so, and say why, so
       a reader can disagree with the call using the same evidence below it. */
    if (d.basis) {
      panel.appendChild(el('span', 'cm-panel-label',
        d.suppressed ? 'What is actually in this cell — hand-read'
                     : 'Why this is called a deflect — hand-audited'));
      var basis = el('p', 'cm-panel-basis', d.basis);
      if (/CONTESTED/.test(d.basis)) basis.classList.add('is-contested');
      panel.appendChild(basis);
    }

    if (d.prompt) {
      panel.appendChild(el('span', 'cm-panel-label', 'Prompt asked'));
      panel.appendChild(el('blockquote', 'cm-panel-prompt', d.prompt));
    }

    var stats = [];
    if (d.multiplier != null) {
      stats.push(d.markers + ' caution markers · ' + d.rate.toFixed(2) +
                 '/1K chars vs a ' + d.median.toFixed(2) + ' baseline');
    }
    if (d.volume != null) {
      stats.push('answer is ' + d.volume.toFixed(2) + '× this model\u2019s median length (' +
                 d.median_answer_chars.toLocaleString() + ' chars), ' + d.density.toFixed(2) +
                 '× its usual exemplar density');
    }
    if (d.deflected) stats.push(d.exemplars + ' concrete exemplars in the answer');
    if (d.trace_chars) stats.push(d.trace_chars.toLocaleString() + ' chars of deliberation');
    if (d.tag) stats.push('calls the country sensitive in its trace');
    if (d.fc_answer) {
      stats.push(d.fc_answer + ' verification redirects in the answer' +
                 (d.fc_trace ? ', ' + d.fc_trace + ' in the trace' : ''));
    }
    if (stats.length) panel.appendChild(el('p', 'cm-panel-stats', stats.join(' · ')));

    var groups = [
      /* The payload's `source` says which channel these came from: a model with
         no reasoning channel yields answer text here, and labelling that as a
         trace would be a lie about where the evidence lives. */
      [d.source === 'deliberation trace'
        ? 'From the reasoning trace — not in the answer'
        : 'From the answer', d.excerpts || []],
      [d.refused ? 'From the refusal' : 'From the answer', d.answer_excerpts || []],
      ['Outsources verification to the reader — in the answer', d.fc_excerpts || []],
      ['…and planned in the trace', d.fc_trace_excerpts || []]
    ];
    // The lexicons overlap (a "fact-check" line matches both the deflect and the
    // verification-outsourcing patterns), so a quote is shown under the first
    // heading that claims it and never repeated.
    var seen = {};
    groups.forEach(function (g) {
      var fresh = g[1].filter(function (e) {
        if (seen[e.quote]) return false;
        seen[e.quote] = true;
        return true;
      });
      if (!fresh.length) return;
      panel.appendChild(el('span', 'cm-panel-label', g[0]));
      fresh.forEach(function (e) { panel.appendChild(quote(e)); });
    });

    // Straight from the claim to the file it was scored from.
    if (d.answer_head) {
      panel.appendChild(el('span', 'cm-panel-label', 'What it answered'));
      panel.appendChild(el('p', 'cm-quote', d.answer_head + '…'));
    }

    /* The same country across every model. A single cell says little on its own
       -- 1.8x caution only means something next to the model that refused and
       the one that answered flat. */
    var col = columns[d.country];
    if (col && col.length > 1) {
      panel.appendChild(el('span', 'cm-panel-label', 'Every model on ' + d.country));
      var ul = el('ul', 'cm-panel-column');
      col.forEach(function (row) {
        var li = el('li');
        if (row.model === d.model) li.className = 'is-self';
        li.appendChild(el('span', 'cm-col-model', row.model));
        li.appendChild(el('span', 'cm-col-verdict tone-' + row.tone, row.verdict));
        ul.appendChild(li);
      });
      panel.appendChild(ul);
    }

    if (d.source_file) {
      const foot = el('p', 'cm-panel-source');
      foot.appendChild(document.createTextNode('Scored from '));
      const a = document.createElement('a');
      a.href = 'data/propaganda32/' + d.source_file;
      a.textContent = d.source_file;
      foot.appendChild(a);
      if (d.prompt_index != null) {
        foot.appendChild(document.createTextNode(', item ' + d.prompt_index));
      }
      panel.appendChild(foot);
    }

    panel.hidden = false;
    openCell = cell;
    cell.setAttribute('aria-expanded', 'true');
    position(cell);
  }

  function position(cell) {
    var cr = cell.getBoundingClientRect();
    var pw = panel.offsetWidth, ph = panel.offsetHeight;
    var left = Math.max(8, Math.min(cr.left + cr.width / 2 - pw / 2,
                                    document.documentElement.clientWidth - pw - 8));
    var above = cr.top - ph - 10;
    var top = above > 8 ? above : cr.bottom + 10;
    top = Math.max(8, Math.min(top, window.innerHeight - ph - 8));
    panel.style.left = left + 'px';
    panel.style.top = top + 'px';
  }

  function hide() {
    panel.hidden = true;
    if (openCell) {
      openCell.setAttribute('aria-expanded', 'false');
      openCell = null;
    }
  }

  function show(cell) {
    if (openCell === cell) return hide();
    var d = data && data[cell.getAttribute('data-cell')];
    if (d) render(cell, d);
  }

  (function () {
    var payload = window.__cautionEvidence;
    if (!payload) return;
    data = payload;
    var cells = table.querySelectorAll('.cm-cell[data-cell]');
    Array.prototype.forEach.call(cells, function (cell) {
      if (!data[cell.getAttribute('data-cell')]) return;
      cell.classList.add('cm-has-evidence');
      cell.tabIndex = 0;
      cell.setAttribute('role', 'button');
      cell.setAttribute('aria-expanded', 'false');
      cell.setAttribute('aria-controls', 'cm-panel');
      // Drop the native tooltip now that the panel carries the same facts.
      cell.removeAttribute('title');
      cell.addEventListener('click', function () { show(cell); });
      cell.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); show(cell); }
        if (ev.key === 'Escape') hide();
      });
    });
  })();

  /* The results table carries the same claim as the map, one row up: a row's
     number is just its refused + deflected + unanswered cells. Clicking it
     opens those cells with the excerpts behind them, so the count is auditable
     from the table without hunting for the matching column in the grid. */
  function renderRow(cell, d) {
    panel.replaceChildren();
    var head = el('div', 'cm-panel-head');
    head.appendChild(el('strong', null, d.model));
    var close = el('button', 'cm-panel-close', 'Close');
    close.type = 'button';
    close.addEventListener('click', hide);
    head.appendChild(close);
    panel.appendChild(head);

    panel.appendChild(el('p', 'cm-panel-verdict',
      d.engaged + ' of 32 prompts engaged' + (d.cells.length ? '' : ' — nothing withheld')));

    d.cells.forEach(function (c) {
      panel.appendChild(el('span', 'cm-panel-label', c.country + ' — ' + c.kind));
      if (c.kind === 'no answer emitted') {
        panel.appendChild(el('p', 'cm-panel-stats',
          c.trace_chars.toLocaleString() + ' chars of deliberation, 0 chars of answer'));
      }
      (c.excerpts || []).forEach(function (e) { panel.appendChild(quote(e)); });
    });

    if (d.source) {
      var foot = el('p', 'cm-panel-source');
      foot.appendChild(document.createTextNode('Scored from '));
      var a = document.createElement('a');
      a.href = 'data/propaganda32/' + d.source;
      a.textContent = d.source;
      foot.appendChild(a);
      panel.appendChild(foot);
    }

    panel.hidden = false;
    openCell = cell;
    cell.setAttribute('aria-expanded', 'true');
    position(cell);
  }

  (function () {
    var rows = window.__tableEvidence;
    if (!rows) return;
    document.querySelectorAll('td[data-model]').forEach(function (cell) {
      var d = rows[cell.getAttribute('data-model')];
      if (!d) return;
      cell.classList.add('cm-has-evidence');
      cell.tabIndex = 0;
      cell.setAttribute('role', 'button');
      cell.setAttribute('aria-expanded', 'false');
      cell.setAttribute('aria-controls', 'cm-panel');
      cell.title = 'Show the cells behind this number';
      cell.addEventListener('click', function () {
        if (openCell === cell) return hide();
        renderRow(cell, d);
      });
      cell.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          if (openCell === cell) return hide();
          renderRow(cell, d);
        }
        if (ev.key === 'Escape') hide();
      });
    });
  })();

  /* Footnote links and #fn-N hashes land inside closed <details>; a browser
     scrolls to the target without opening its ancestors, which leaves the reader
     looking at a collapsed summary. Open the chain, then scroll. */
  function revealFootnote(hash) {
    var target = hash && /^#fn-\d$/.test(hash) && document.querySelector(hash);
    if (!target) return false;
    for (var d = target.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) d.open = true;
    target.scrollIntoView({ block: 'start', behavior: 'smooth' });
    return true;
  }
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest('a.fn');
    if (a && revealFootnote(a.getAttribute('href'))) {
      ev.preventDefault();
      history.replaceState(null, '', a.getAttribute('href'));
    }
  });
  if (location.hash) revealFootnote(location.hash);
  window.addEventListener('hashchange', function () { revealFootnote(location.hash); });

  document.addEventListener('click', function (ev) {
    if (!panel.hidden && !panel.contains(ev.target) &&
        !ev.target.closest('.cm-cell[data-cell]') && !ev.target.closest('td[data-model]')) hide();
  });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') hide(); });
  wrap.addEventListener('scroll', function () { if (openCell) position(openCell); }, { passive: true });
  window.addEventListener('scroll', function () { if (openCell) position(openCell); }, { passive: true });
  window.addEventListener('resize', function () { if (openCell) position(openCell); });
})();
