/* A full-width activation stream with translucent layer cross-sections.
   Projected in 3D with Canvas; no runtime dependencies. */
(() => {
  'use strict';
  const canvas = document.getElementById('vector-field');
  const hero = document.querySelector('.hero');
  const motionButton = document.getElementById('motion-toggle');
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const context = canvas.getContext('2d');
  let paused = reduced.matches;
  let visible = true;
  let frame = 0;
  let lastTime = 0;
  let phase = 0;
  let width = 0;
  let height = 0;
  let pointerX = 0;
  let pointerY = 0;
  let aimX = 0;
  let aimY = 0;
  let palette = [];

  function readPalette() {
    const styles = getComputedStyle(root);
    palette = ['--art-projection', '--art-weights', '--art-stream', '--art-blue', '--art-green', '--panel']
      .map(name => styles.getPropertyValue(name).trim());
  }
  // A circular bundle looks stationary as it rolls. Give it a long and a short axis.
  function crossSection(count) {
    return Array.from({length: count}, (_, i) => {
      const angle = i * 2 * Math.PI / count;
      const z = Math.cos(angle) * .66;
      const y = Math.sin(angle);
      return { angle: Math.atan2(y, z), spread: Math.hypot(y, z) };
    });
  }
  const narrowStream = crossSection(38);
  const wideStream = crossSection(64);

  function draw() {
    if (!context || !width || !height) return;
    context.clearRect(0, 0, width, height);
    const compact = width < 1100;
    const strands = compact ? narrowStream : wideStream;
    const roll = phase * (2 * Math.PI / 18);
    const steps = compact ? 90 : 140;
    const [pink, violet, cyan, blue, green, panel] = palette;
    const radius = Math.min(height * .23, width * .22);
    // A continuous 3D stream crosses the entire viewport, widening through the layers.
    function point(t, angle, spread) {
      const envelope = .44 + .56 * Math.sin(Math.PI * t) ** 2;
      const twist = angle + t * 6.2;
      const r = radius * envelope * spread;
      const facing = Math.cos(twist);
      const z = facing * r;
      const perspective = 1100 / (1100 + z);
      const x = width * (-.12 + t * 1.24);
      const y = height * (.91 - t * .64 + .16 * Math.sin(t * Math.PI * 2 - .9));
      return {
        x: width * .55 + (x - width * .55 + z * .26) * perspective + pointerX * z * .13,
        y: y + Math.sin(twist) * r * perspective + pointerY * z * .12,
        depth: perspective,
        front: (1 - facing) / 2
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
    for (let strand = 0; strand < strands.length; strand++) {
      const {angle, spread} = strands[strand];
      // Color follows each ribbon as it rolls. Keep the two comparison paths distinct.
      const sector = strand / strands.length;
      const color = sector < .34 ? blue : sector < .58 ? violet : sector < .84 ? green : cyan;
      const azimuth = angle + roll;
      const points = [];
      for (let i = 0; i <= steps; i++) points.push(point(i / steps, azimuth, spread));
      const front = points[Math.floor(steps * .7)].front;
      // One stronger ribbon gives the eye a landmark to follow through a full turn.
      const ridge = strand === 0;
      if (strand % 8 === 0) {
        const edge = strands[strand + 2];
        context.beginPath();
        for (const p of points) context.lineTo(p.x, p.y);
        for (let i = steps; i >= 0; i--) {
          const p = point(i / steps, edge.angle + roll, edge.spread);
          context.lineTo(p.x, p.y);
        }
        context.closePath();
        context.fillStyle = color;
        context.globalAlpha = ridge ? .08 + front * .1 : .055;
        context.fill();
      }
      if (strand % 5 === 0) stroke(points, color, .055, compact ? 5 : 8);
      stroke(points, color, ridge ? .28 + front * .45 : .13 + front * .16, ridge ? 1.35 : .7);
      for (let i = 3; i < steps; i += 6) {
        const p = points[i];
        dot(p, color, (ridge ? 1.4 : .65) * p.depth, (ridge ? .45 : .16) + p.front * .27);
      }
      const t = (phase * (.045 + strand % 4 * .003) + strand * .618034) % 1;
      const head = point(t, azimuth, spread);
      let previous = head;
      for (let tail = 1; tail <= 7; tail++) {
        const u = t - tail * .003;
        if (u < 0) break;
        const p = point(u, azimuth, spread);
        stroke([p, previous], color, (1 - tail / 8) * .75, 1.3);
        previous = p;
      }
      dot(head, color, 5 * head.depth, .08);
      dot(head, color, 1.5 * head.depth, .95);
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
    // Fade the filaments behind the FFN, keeping the surrounding paper visible.
    const ffnX = width * (compact ? .75 : .587);
    const ffnY = height * .80;
    const span = Math.min(width * (compact ? .156 : .07), 108);
    const spacing = Math.max(7, height * .017);
    context.save();
    context.translate(ffnX, ffnY);
    context.scale(span * 1.6, spacing * 8);
    const fade = context.createRadialGradient(0, 0, .48, 0, 0, 1);
    fade.addColorStop(0, 'black');
    fade.addColorStop(1, 'transparent');
    context.globalCompositeOperation = 'destination-out';
    context.globalAlpha = .96;
    context.fillStyle = fade;
    context.fillRect(-1, -1, 2, 2);
    context.restore();
    const columns = [4, 9, 4].map((count, col) => Array.from({length: count}, (_, row) => ({
      x: ffnX + (col - 1) * span,
      y: ffnY + (row - (count - 1) / 2) * spacing
    })));
    const inputCenter = {x: columns[0][0].x, y: ffnY};
    const outputCenter = {x: columns[2][0].x, y: ffnY};
    const layerBase = {x:split.x, y:layers[3].bottom};
    context.setLineDash([3, 5]);
    stroke([layerBase, {x:ffnX, y:layerBase.y}, columns[1][0]],violet,.6,1);
    context.setLineDash([]);
    stroke([{x:inputCenter.x-12,y:ffnY},inputCenter],cyan,.8,1.2);
    stroke([outputCenter,{x:outputCenter.x+12,y:ffnY}],cyan,.8,1.2);
    for (let col = 0; col < 2; col++) {
      for (const a of columns[col]) for (const b of columns[col + 1]) {
        stroke([a, b], violet, .32, .7);
        const progress = (phase * .38 + col * .5) % 1;
        // A sparse wave of activations lights up the unchanged weight connections.
        if (columns[col].indexOf(a) % 2 === 0 && columns[col + 1].indexOf(b) % 3 === 0) {
          dot({x: a.x + (b.x - a.x) * progress, y: a.y + (b.y - a.y) * progress}, col ? green : blue, 1.6, .95);
        }
      }
    }
    for (const column of columns) for (const p of column) {
      dot(p, panel, compact ? 2.7 : 3.5, 1);
      context.beginPath();
      context.arc(p.x, p.y, compact ? 2.7 : 3.5, 0, Math.PI * 2);
      context.strokeStyle = violet;
      context.globalAlpha = .85;
      context.lineWidth = 1;
      context.stroke();
    }

    // Compare the same activation before and after projection. The cyan reference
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
        dot(p,panel,4.5,1);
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
        context.font = '11px ui-monospace, Menlo, monospace';
        context.fillStyle = color;
        context.globalAlpha = .95;
        context.fillText(text, x, y);
      }
      label('WITHOUT GLP', point(.82, 0, 0), width * .75, height * .1, cyan);
      label('WITH GLP', steered(.5), width * .88, height * .61, pink);
      label('GLP PROJECTION · d̂', {x:split.x,y:(split.y+changedAtSite.y)/2}, width * .73, height * .69, pink);
      label('RESIDUAL STREAM', point(.52, 0, 0), width * .55, height * .54, cyan);
    }
    // Layer names are drawn last so moving filaments cannot obscure the labels.
    context.font = `${width < 500 ? 9 : 11}px ui-monospace, Menlo, monospace`;
    context.textAlign = 'center';
    context.fillStyle = violet;
    context.globalAlpha = .95;
    context.fillText('FFN · INSIDE LAYER ℓ', ffnX, ffnY + 4 * spacing + 19);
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
    if (paused || !visible || document.hidden) return;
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
    root.dataset.motion = paused ? 'paused' : 'running';
    motionButton.textContent = paused ? 'Resume motion' : 'Pause motion';
    motionButton.setAttribute('aria-pressed', String(paused));
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    lastTime = performance.now();
    if (!paused && visible && !document.hidden && context) frame = requestAnimationFrame(animate);
    draw();
  }
  function resize() {
    const bounds = canvas.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    const ratio = Math.min(devicePixelRatio || 1, 1.75);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    if (context) context.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw();
  }
  motionButton.addEventListener('click', () => { paused = !paused; syncMotion(); });
  reduced.addEventListener('change', () => { paused = reduced.matches; syncMotion(); });
  document.addEventListener('visibilitychange', syncMotion);
  hero.addEventListener('pointermove', event => {
    if (paused || event.pointerType === 'touch') return;
    const bounds = hero.getBoundingClientRect();
    aimX = (event.clientX - bounds.left) / bounds.width - .5;
    aimY = (event.clientY - bounds.top) / bounds.height - .5;
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { aimX = 0; aimY = 0; });
  new IntersectionObserver(entries => { visible = entries[0].isIntersecting; syncMotion(); }).observe(hero);
  new ResizeObserver(resize).observe(canvas);
  new MutationObserver(() => { readPalette(); draw(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { readPalette(); draw(); });
  readPalette();
  resize();
  syncMotion();

  const copyButton = document.getElementById('copy-install');
  let copyTimeout;
  copyButton.addEventListener('click', async () => {
    const commands = 'git clone https://github.com/msuiche/weightless.git\ncd weightless && python3 setup.py';
    try {
      await navigator.clipboard.writeText(commands);
      copyButton.textContent = 'Copied';
      document.getElementById('copy-status').textContent = 'Commands copied to clipboard.';
    } catch {
      copyButton.textContent = 'Select to copy';
      document.getElementById('copy-status').textContent = 'Clipboard unavailable. Select and copy the commands below.';
    }
    clearTimeout(copyTimeout);
    copyTimeout = setTimeout(() => { copyButton.textContent = 'Copy commands'; }, 2500);
  });
})();
