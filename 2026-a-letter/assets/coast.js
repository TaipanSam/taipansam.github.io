(() => {
  const range = document.getElementById('sea');
  const canvas = document.getElementById('coast-map');
  const context = canvas.getContext('2d');
  if (!context) return;
  const controls = document.querySelector('.coast-controls');
  const output = document.getElementById('metres');
  const button = document.getElementById('play-map');
  const help = document.getElementById('coast-help');
  const sheets = new Map();
  let timer = null;
  let request = 0;
  let visibleLevel = -120;
  const pause = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    button.textContent = visibleLevel === 0 ? 'Replay rise' : 'Play rise';
  };
  const sheet = index => {
    if (!sheets.has(index)) {
      const task = new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Frame unavailable'));
        image.src = 'assets/coast-' + index + '.webp';
      }).catch(error => { sheets.delete(index); throw error; });
      sheets.set(index, task);
    }
    return sheets.get(index);
  };
  const reportLevel = value => {
    output.value = value === 0 ? '0 m' : '−' + Math.abs(value) + ' m';
    range.setAttribute('aria-valuetext', value === 0 ? 'Present sea level' : Math.abs(value) + ' metres below present sea level');
  };
  async function draw(value) {
    const revision = ++request;
    const frame = value + 120;
    const index = Math.floor(frame / 12);
    try {
      const source = await sheet(index);
      if (revision !== request) return false;
      const cell = frame % 12;
      context.drawImage(source, cell % 4 * 512, Math.floor(cell / 4) * 640, 512, 640, 0, 0, 512, 640);
      canvas.hidden = false;
      visibleLevel = value;
      range.value = String(value);
      reportLevel(value);
      help.textContent = 'Drag to change the coastline.';
      for (const old of sheets.keys()) {
        if (Math.abs(old - index) > 1) sheets.delete(old);
      }
      if (index < 10) sheet(index + 1).catch(() => {});
      return true;
    } catch (_) {
      if (revision !== request) return false;
      playing = false;
      pause();
      range.value = String(visibleLevel);
      reportLevel(visibleLevel);
      help.textContent = 'Map frame unavailable. Drag again to retry.';
      return false;
    }
  }
  let playing = false;
  function stop() { playing = false; pause(); }
  async function advance(value) {
    if (!playing || !(await draw(value)) || !playing) return;
    if (value === 0) { stop(); return; }
    timer = setTimeout(() => advance(value + 1), 67);
  }
  range.addEventListener('input', () => {
    const value = Number(range.value);
    stop();
    draw(value).then(ok => { if (ok && !playing) pause(); });
  });
  button.addEventListener('click', () => {
    if (playing) { stop(); ++request; return; }
    playing = true;
    button.textContent = 'Pause rise';
    advance(visibleLevel === 0 ? -120 : visibleLevel);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { stop(); ++request; } });
  controls.hidden = false;
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { sheet(0).catch(() => {}); observer.disconnect(); }
    }, {rootMargin:'500px'});
    observer.observe(canvas.parentElement);
  }
  const openNote = () => {
    if (/^#note-\d+$/.test(location.hash)) {
      const note = document.getElementById(location.hash.slice(1));
      if (note) { note.closest('details').open = true; note.scrollIntoView(); }
    }
  };
  window.addEventListener('hashchange', openNote);
  openNote();
})();
