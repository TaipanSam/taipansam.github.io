(() => {
  'use strict';
  const one = (q, root = document) => root.querySelector(q);
  const all = (q, root = document) => Array.from(root.querySelectorAll(q));

  const view = one('#mode');
  if (view) {
    view.hidden = false;
    view.addEventListener('click', () => {
      const compact = one('.writing').classList.toggle('compact');
      view.textContent = compact ? 'Show summaries' : 'Titles only';
    });
  }

  const index = one('.case-index');
  if (index) {
    const input = one('#look'), clear = one('#clear'), result = one('.result');
    const normal = text => text.normalize('NFKD').toLowerCase()
      .replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'");
    const folders = all('details', index);
    const entries = all('.record', index).map(row => {
      const labels = [];
      let parent = row.closest('details');
      while (parent) {
        const label = parent.querySelector('summary').cloneNode(true);
        label.querySelector('.total')?.remove();
        labels.push(label.textContent);
        parent = parent.parentElement.closest('details');
      }
      return {row, text: normal([row.textContent, ...labels].join(' '))};
    });
    let saved;
    function search() {
      const query = normal(input.value.trim());
      if (query && !saved) saved = folders.map(el => el.open);
      const terms = query.split(/\s+/);
      let total = 0;
      for (const {row, text} of entries) {
        row.hidden = !terms.every(term => text.includes(term));
        if (!row.hidden) total++;
      }
      folders.forEach((el, i) => {
        const visible = all('.record:not([hidden])', el).length;
        el.hidden = visible === 0;
        one(':scope > summary .total', el).textContent = visible;
        if (query) el.open = visible > 0;
        else if (saved) el.open = saved[i];
      });
      if (!query) saved = undefined;
      clear.hidden = result.hidden = !query;
      result.textContent = total === 0 ? 'No matches. Try a different name or title.'
        : total === 1 ? '1 match' : total + ' matches';
    }
    one('.searchrow').hidden = false;
    input.addEventListener('input', search);
    clear.addEventListener('click', () => {input.value = ''; search(); input.focus();});
    search();
    function reveal() {
      const target = document.getElementById(location.hash.slice(1));
      if (!target || !index.contains(target)) return;
      if (input.value) {input.value = ''; search();}
      let parent = target.closest('details');
      while (parent) {
        parent.open = true;
        parent = parent.parentElement.closest('details');
      }
      target.scrollIntoView();
    }
    window.addEventListener('hashchange', reveal);
    if (location.hash) document.fonts.ready.then(reveal);
  }

  const viewer = one('#viewer');
  if (viewer && viewer.showModal) {
    const image = one('img', viewer);
    for (const link of all('.enlarge,.fullart')) {
      link.addEventListener('click', e => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        image.src = link.href;
        image.alt = one('img', link.closest('figure')).alt;
        one('#original').href = link.href;
        viewer.showModal();
      });
    }
    one('#close-viewer').addEventListener('click', () => viewer.close());
    viewer.addEventListener('click', e => {if (e.target === viewer) viewer.close();});
    viewer.addEventListener('close', () => image.removeAttribute('src'));
  }
})();
