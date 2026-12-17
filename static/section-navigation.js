/* Leave native scrolling and focused controls alone; arrows on the page move by section. */
(() => {
  'use strict';
  const sections = [...document.querySelectorAll('main > header.hero, main > section, body > footer')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let navigating = false;
  let timeout;
  const release = () => { navigating = false; clearTimeout(timeout); };
  document.addEventListener('scrollend', release);
  window.addEventListener('wheel', release, { passive: true });
  window.addEventListener('touchstart', release, { passive: true });

  document.addEventListener('keydown', event => {
    if (!['ArrowDown', 'ArrowUp'].includes(event.key) || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.target.closest('a, button, input, textarea, select, summary, [contenteditable], [tabindex], [role="button"], [role="dialog"]')) return;
    if (getSelection()?.toString() || document.querySelector('[role="dialog"]:not([hidden])')) return;
    // Land where an anchor click would: honour each section's scroll-margin as well as the page's scroll-padding.
    const inset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const tops = sections.map(section => {
      const margin = parseFloat(getComputedStyle(section).scrollMarginTop) || 0;
      return Math.max(0, scrollY + section.getBoundingClientRect().top - inset - margin);
    });
    const next = event.key === 'ArrowDown'
      ? tops.find(top => top > scrollY + 2)
      : tops.slice().reverse().find(top => top < scrollY - 2);
    if (next === undefined) return;
    event.preventDefault();
    if (event.repeat || navigating) return;
    navigating = !reduced.matches;
    timeout = setTimeout(release, 1200);
    window.scrollTo({ top: next, behavior: reduced.matches ? 'instant' : 'smooth' });
  });
})();
