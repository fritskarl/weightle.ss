const tools = document.querySelector('.vector-tools');
const search = tools.querySelector('input');
const status = tools.querySelector('[role="status"]');
const toggle = tools.querySelector('button');
const list = document.getElementById('vector-list');
const empty = list.querySelector('.vector-empty');
const normalize = text => text.toLowerCase().replace(/[\s._-]+/g, '');
const groups = Array.from(list.querySelectorAll('details'), group => ({
  group,
  count: group.querySelector('.vector-count'),
  files: Array.from(group.querySelectorAll('a'), link => ({
    link,
    text: normalize(link.textContent + ' ' + link.pathname)
  }))
}));

function hasClosedGroup() {
  return groups.some(({group}) => !group.hidden && !group.open);
}

function updateToggle() {
  toggle.textContent = hasClosedGroup() ? 'Expand all' : 'Collapse all';
}

function fileCount(n) {
  return `${n} file${n === 1 ? '' : 's'}`;
}

let searching = false;
function filter() {
  const terms = search.value.split(/\s+/).map(normalize).filter(Boolean);
  let models = 0, total = 0;
  for (const entry of groups) {
    const {group, count, files} = entry;
    let matches = 0;
    for (const {link, text} of files) {
      link.hidden = !terms.every(term => text.includes(term));
      if (!link.hidden) matches++;
    }
    group.hidden = matches === 0;
    if (terms.length) {
      if (!searching) entry.wasOpen = group.open;
      group.open = !group.hidden;
    } else if (searching) {
      group.open = entry.wasOpen;
    }
    if (matches) {
      count.textContent = fileCount(matches);
      models++;
      total += matches;
    }
  }
  status.textContent = `${models} model${models === 1 ? '' : 's'} · ${fileCount(total)}`;
  searching = terms.length > 0;
  empty.hidden = total !== 0;
  toggle.hidden = total === 0;
  updateToggle();
}

search.addEventListener('input', filter);
document.querySelectorAll('.support-models a').forEach(link => {
  link.addEventListener('click', () => {
    search.value = link.textContent;
    filter();
    search.focus({ preventScroll: true });
  });
});
list.addEventListener('toggle', updateToggle, true);
toggle.addEventListener('click', () => {
  const expand = hasClosedGroup();
  for (const {group} of groups) if (!group.hidden) group.open = expand;
});
filter();
tools.hidden = false;
