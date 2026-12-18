/* Cover art for the weightle.ss edition: the site's activation-stream hero.
   Drawing code ported from weightless.msuiche.com/background.js at commit 12016f0.
   The art bleeds past the 16:9 slide to the whole window, as the site's hero fills the
   viewport (print keeps the slide box), labels are sized for projection, and motion
   follows the deck's active slide instead of an IntersectionObserver. */
(() => {
  'use strict';
  const live = document.getElementById('vector-field');
  const cover = live.closest('.cover');
  const paper = cover.querySelector('.hero-paper');
  const button = cover.querySelector('.hero-motion');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let context = live.getContext('2d');
  let width = 0;
  let height = 0;
  const labelFont = '500 15px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
  let paused = reduced.matches;
  let frame = 0;
  let lastTime = 0;
  let phase = 0;
  let pointerX = 0;
  let pointerY = 0;
  let aimX = 0;
  let aimY = 0;
  let palette = [];

  function readPalette() {
    const styles = getComputedStyle(document.documentElement);
    palette = ['--art-projection', '--art-weights', '--art-stream', '--ok', '--bg-card'].map(name => styles.getPropertyValue(name).trim());
  }
  document.addEventListener('modechange', () => { readPalette(); still(); draw(); });
  function draw() {
    if (!context || !width || !height) return;
    context.clearRect(0, 0, width, height);
    const compact = width < 1100;
    const strands = compact ? 38 : 64;
    const steps = compact ? 90 : 140;
    const [pink, violet, cyan, green] = palette;
    const radius = Math.min(height * .23, width * .22);
    // A continuous 3D stream crosses the entire viewport, widening through the layers.
    function point(t, angle, spread = 1, fixed = false) {
      const envelope = .44 + .56 * Math.sin(Math.PI * t) ** 2;
      const twist = angle + t * 6.2 + (fixed ? 0 : phase * .16);
      const r = radius * envelope * spread;
      const z = Math.cos(twist) * r;
      const perspective = 1100 / (1100 + z);
      const x = width * (-.12 + t * 1.24);
      const y = height * (.91 - t * .64 + .16 * Math.sin(t * Math.PI * 2 - .9));
      return {
        x: width * .55 + (x - width * .55 + Math.cos(twist) * r * .26) * perspective + pointerX * z * .13,
        y: y + Math.sin(twist) * r * perspective + pointerY * z * .12,
        depth: perspective,
        front: (Math.cos(twist) + 1) / 2
      };
    }
    function stroke(points, color, alpha, weight) {
      context.beginPath();
      points.forEach((p, i) => { if (i) context.lineTo(p.x, p.y); else context.moveTo(p.x, p.y); });
      context.strokeStyle = color;
      context.globalAlpha = alpha;
      context.lineWidth = weight;
      context.lineCap = 'round';
      context.stroke();
    }
    function dot(p, color, r, alpha) {
      context.beginPath();
      context.arc(p.x, p.y, r, 0, Math.PI * 2);
      context.fillStyle = color;
      context.globalAlpha = alpha;
      context.fill();
    }
    const splitT = .66;
    const split = point(splitT, 0, 0);
    function steered(t, strand = 0) {
      const p = point(splitT + (1 - splitT) * t, 0, 0);
      return {
        x: p.x,
        y: p.y + height * (.075 + .13 * Math.sin(t * Math.PI / 2))
          + strand * Math.sin(t * Math.PI) * (compact ? 2 : 3)
      };
    }
    // Shared layer planes span BOTH activation states. These are model layers,
    // not vectors or individual tokens; the parameters are identical on both paths.
    const layers = [.14, .31, .48, splitT, .77, .87].map((t, index) => {
      const original = point(t, 0, 0);
      const changed = t >= splitT ? steered((t - splitT) / (1 - splitT)) : original;
      const halfWidth = Math.max(10, width * .018);
      const margin = Math.max(28, height * .095);
      const top = original.y - margin, bottom = changed.y + margin;
      const shear = height * .018;
      const corners = [
        {x:original.x-halfWidth,y:top+shear}, {x:original.x+halfWidth,y:top-shear},
        {x:original.x+halfWidth,y:bottom-shear}, {x:original.x-halfWidth,y:bottom+shear}
      ];
      context.beginPath();
      corners.forEach((p, i) => { if (i) context.lineTo(p.x,p.y); else context.moveTo(p.x,p.y); });
      context.closePath();
      context.fillStyle = violet;
      context.globalAlpha = .075;
      context.fill();
      stroke([...corners,corners[0]], violet, .55, 1);
      for (let row = 1; row < 10; row++) {
        const y = top + (bottom-top) * row / 10;
        stroke([{x:original.x-halfWidth,y:y+shear},{x:original.x+halfWidth,y:y-shear}],violet,.13,.6);
        for (let col = -1; col <= 1; col++) {
          const x = original.x + col * halfWidth * .55;
          context.fillStyle = violet;
          context.globalAlpha = .48;
          context.fillRect(x-1,y-col*shear*.55-1,2,2);
        }
      }
      return {index,original,changed,top,bottom,halfWidth};
    });
    for (let strand = 0; strand < strands; strand++) {
      const angle = strand / strands * Math.PI * 2;
      const sector = strand / strands;
      const color = sector < .34 ? cyan : sector < .58 ? violet : sector < .84 ? green : cyan;
      const points = [];
      for (let i = 0; i <= steps; i++) points.push(point(i / steps, angle));
      if (strand % 8 === 0) {
        // Thin iridescent surfaces give the stream volume between its moving filaments.
        const edge = [];
        for (let i = steps; i >= 0; i--) edge.push(point(i / steps, angle + .2));
        context.beginPath();
        [...points, ...edge].forEach((p, i) => { if (i) context.lineTo(p.x, p.y); else context.moveTo(p.x, p.y); });
        context.closePath();
        context.fillStyle = color;
        context.globalAlpha = .05;
        context.fill();
      }
      // A few broad, low-opacity traces create a soft luminous surface.
      if (strand % 5 === 0) stroke(points, color, .045, compact ? 5 : 8);
      stroke(points, color, .11 + points[Math.floor(steps * .7)].front * .15, .7);
      for (let i = 3; i < steps; i += 6) {
        const p = points[i];
        dot(p, color, .65 * p.depth, .16 + p.front * .27);
      }
      const t = (phase * (.045 + strand % 4 * .003) + strand * .618034) % 1;
      const head = point(t, angle);
      for (let tail = 7; tail > 0; tail--) {
        const u = t - tail * .003;
        if (u < 0) continue;
        stroke([point(u, angle), point(u + .003, angle)], color, (1 - tail / 8) * .65, 1.3);
      }
      dot(head, color, 5 * head.depth, .055);
      dot(head, color, 1.4 * head.depth, .9);
    }
    // The residual stream has an unbroken core, with signals moving through fixed layers.
    const core = [];
    for (let i = 0; i <= steps; i++) core.push(point(i / steps, 0, 0));
    stroke(core, cyan, .035, 18);
    stroke(core, cyan, .12, 6);
    stroke(core, cyan, .65, 1.4);
    for (let i = 0; i < 7; i++) {
      const t = (phase * .065 + i / 7) % 1;
      for (let tail = 1; tail <= 12; tail++) {
        const u = t - tail * .002;
        if (u >= 0) stroke([point(u, 0, 0), point(u + .002, 0, 0)], cyan, (1 - tail / 13) * .85, 2.8);
      }
      dot(point(t, 0, 0), cyan, 6, .12);
      dot(point(t, 0, 0), cyan, 2, 1);
    }
    // An inset shows the FFN within layer ℓ; it is not another processing layer.
    // Fixed connections expand and contract the activation.
    const ffnY = height * (compact ? .855 : .79);
    // A quiet enclosure separates FFN connections from the stream behind them.
    context.beginPath();
    context.roundRect(width * (width < 361 ? .62 : compact ? .5 : .475), height * (compact ? .81 : .686), width * (width < 361 ? .34 : compact ? .43 : .164), height * (compact ? .09 : .205), 10);
    context.fillStyle = palette[4];
    context.globalAlpha = .84;
    context.fill();
    context.strokeStyle = violet;
    context.globalAlpha = .34;
    context.lineWidth = .8;
    context.stroke();
    const columns = [4, 9, 4].map((count, col) => Array.from({length: count}, (_, row) => ({
      x: width * (width < 361 ? .66 + col * .135 : compact ? .55 + col * .16 : .49 + col * .067),
      y: ffnY + (row - (count - 1) / 2) * height * (compact ? .0065 : .017)
    })));
    const inputCenter = {x: columns[0][0].x, y: ffnY};
    const outputCenter = {x: columns[2][0].x, y: ffnY};
    const insetRight = width * (width < 361 ? .96 : compact ? .93 : .639);
    const insetTop = height * (compact ? .81 : .686);
    context.setLineDash([3, 5]);
    stroke([{x:layers[3].original.x,y:layers[3].bottom},{x:insetRight,y:insetTop}],violet,.45,.8);
    context.setLineDash([]);
    stroke([{x:inputCenter.x-12,y:ffnY},inputCenter],cyan,.8,1.2);
    stroke([outputCenter,{x:outputCenter.x+12,y:ffnY}],cyan,.8,1.2);
    for (let col = 0; col < 2; col++) {
      for (const a of columns[col]) for (const b of columns[col + 1]) {
        stroke([a, b], violet, .32, .7);
        const progress = (phase * .38 + col * .5) % 1;
        // A sparse wave of activations lights up the unchanged weight connections.
        if (columns[col].indexOf(a) % 2 === 0 && columns[col + 1].indexOf(b) % 3 === 0) {
          dot({x: a.x + (b.x - a.x) * progress, y: a.y + (b.y - a.y) * progress}, col ? green : cyan, 1.4, .8);
        }
      }
    }
    for (const column of columns) for (const p of column) {
      dot(p, palette[4], compact ? 2.7 : 3.5, 1);
      context.beginPath();
      context.arc(p.x, p.y, compact ? 2.7 : 3.5, 0, Math.PI * 2);
      context.strokeStyle = violet;
      context.globalAlpha = .85;
      context.lineWidth = 1;
      context.stroke();
    }

    // Compare the same activation before and after projection. The blue reference
    // keeps its original trajectory; pink shows the changed activation, not waste.
    const reference = [];
    for (let i = 0; i <= 80; i++) reference.push(point(splitT + (1 - splitT) * i / 80, 0, 0));
    context.setLineDash([5, 6]);
    stroke(reference, cyan, .9, 1.5);
    context.setLineDash([]);
    for (let strand = -4; strand <= 4; strand++) {
      const branch = [];
      for (let i = 0; i <= 80; i++) branch.push(steered(i / 80, strand));
      stroke(branch, pink, strand === 0 ? .9 : .22, strand === 0 ? 1.8 : .7);
      if (strand === 0) stroke(branch, pink, .07, 12);
    }
    // Matching pulse phases make the two trajectories directly comparable.
    for (let i = 0; i < 4; i++) {
      const t = (phase * .12 + i / 4) % 1;
      for (const [p, color] of [[steered(t), pink], [point(splitT + (1 - splitT) * t, 0, 0), cyan]]) {
        dot(p, color, 7, .09);
        dot(p, color, 2, 1);
      }
    }
    // Show subtraction locally at the intervention. Differences farther downstream
    // also include subsequent model computation and are not the removed vector.
    const changedAtSite = steered(0);
    context.setLineDash([2, 5]);
    stroke([{x:split.x,y:split.y-height*.035},{x:split.x,y:changedAtSite.y+height*.025}],pink,.55,1);
    context.setLineDash([]);
    stroke([split,changedAtSite],pink,.95,1.8);
    stroke([{x:changedAtSite.x-4,y:changedAtSite.y-7},changedAtSite,{x:changedAtSite.x+4,y:changedAtSite.y-7}],pink,.95,1.2);
    // Mark where the two states enter each shared downstream layer.
    for (const layer of layers.filter(layer => layer.index >= 4)) {
      for (const [p,color] of [[layer.original,cyan],[layer.changed,pink]]) {
        dot(p,palette[4],4.5,1);
        dot(p,color,2.5,1);
      }
    }
    const r = compact ? 5 : 8;
    stroke([{x:split.x,y:split.y-r},{x:split.x+r,y:split.y},{x:split.x,y:split.y+r},{x:split.x-r,y:split.y},{x:split.x,y:split.y-r}], pink, .9, 1.3);
    dot(split, pink, 15, .08);
    // Callouts stay in open space; the legend describes the mobile illustration.
    if (!compact) {
      function label(text, anchor, x, y, color) {
        stroke([anchor, {x, y: y + 6}], color, .35, .7);
        context.font = labelFont;
        context.fillStyle = color;
        context.globalAlpha = .95;
        context.fillText(text, x, y);
      }
      label('WITHOUT GLP', point(.82, 0, 0), width * .75, height * .1, cyan);
      label('WITH GLP', steered(.73), width * .85, height * .64, pink);
      label('GLP PROJECTION · d̂', {x:split.x,y:(split.y+changedAtSite.y)/2}, width * .73, height * .69, pink);
      label('FFN · INSIDE LAYER ℓ', columns[1][8], width * .51, height * .91, violet);
      label('RESIDUAL STREAM', point(.52, 0, 0), width * .57, height * .62, cyan);
    }
    // Layer names are drawn last so moving filaments cannot obscure the labels.
    context.font = labelFont;
    context.textAlign = 'center';
    for (const layer of layers.filter(layer => layer.index >= 3)) {
      const name = layer.index === 3 ? 'LAYER ℓ' : `LAYER ℓ+${layer.index-3}`;
      const x = Math.min(width-context.measureText(name).width/2-8,layer.original.x);
      context.fillStyle = violet;
      context.globalAlpha = .95;
      context.fillText(name,x,layer.top-height*.018-9);
    }
    context.textAlign = 'left';
    context.globalAlpha = 1;
  }
  function animate(time) {
    frame = 0;
    if (paused || !cover.classList.contains('active') || document.hidden) return;
    // Cap drawing at 30 fps, and avoid jumps after a backgrounded tab returns.
    if (time - lastTime >= 32) {
      phase += Math.min(time - lastTime, 64) / 1000;
      pointerX += (aimX - pointerX) * .06;
      pointerY += (aimY - pointerY) * .06;
      lastTime = time;
      draw();
    }
    frame = requestAnimationFrame(animate);
  }
  function syncMotion() {
    button.textContent = paused ? 'Play cover motion' : 'Pause cover motion';
    button.setAttribute('aria-pressed', String(!paused));
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    lastTime = performance.now();
    if (!paused && !document.hidden && cover.classList.contains('active')) frame = requestAnimationFrame(animate);
    draw();
  }
  button.addEventListener('click', () => { paused = !paused; syncMotion(); });
  reduced.addEventListener('change', () => { paused = reduced.matches; syncMotion(); });
  document.addEventListener('visibilitychange', syncMotion);
  cover.addEventListener('pointermove', event => {
    if (paused || event.pointerType === 'touch') return;
    const bounds = cover.getBoundingClientRect();
    aimX = (event.clientX - bounds.left) / bounds.width - .5;
    aimY = (event.clientY - bounds.top) / bounds.height - .5;
  }, { passive: true });
  cover.addEventListener('pointerleave', () => { aimX = 0; aimY = 0; });
  new MutationObserver(syncMotion).observe(cover, { attributes: true, attributeFilter: ['class'] });
  // The bleed box is the window expressed in slide units; the deck's transform scales it back to the viewport.
  const scale = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--scale')) || 1;
  function fit(canvas, w, h, ratio) {
    width = w; height = h;
    canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
    context = canvas.getContext('2d');
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  function bleed() {
    const s = scale(), w = innerWidth / s, h = innerHeight / s, style = cover.style;
    style.setProperty('--bleed-x', `${(1600 - w) / 2}px`); style.setProperty('--bleed-y', `${(900 - h) / 2}px`);
    style.setProperty('--bleed-w', `${w}px`); style.setProperty('--bleed-h', `${h}px`);
    fit(live, w, h, Math.min(Math.max((devicePixelRatio || 1) * s, 1), 2)); draw();
  }
  addEventListener('resize', bleed);
  // The printed cover is a still of the slide box, painted ahead of the print pass and flushed by a
  // one-pixel readback: a canvas that was never on screen prints from its recorded commands, flattened onto white.
  function still() {
    const w = width, h = height;
    fit(paper, 1600, 900, Math.min(devicePixelRatio || 1, 2)); draw();
    context.getImageData(0, 0, 1, 1);
    context = live.getContext('2d'); width = w; height = h;
  }
  readPalette();
  bleed();
  still();
  syncMotion();
})();
