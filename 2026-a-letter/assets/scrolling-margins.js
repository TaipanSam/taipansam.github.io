(() => {
  const scenes = [...document.querySelectorAll('[data-margin]')].map(scene => {
    const rail = scene.querySelector('.doodle-rail');
    return {scene, rail, art: rail.firstElementChild};
  });
  const bars = document.querySelector('.illustrated-list.bars');
  const replay = bars.querySelector('.martini-replay');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const visual = window.visualViewport;
  let frame = 0;
  let replayStart = null;
  let holdGlass = false;
  let outerView = null;
  // A same-origin reader can expose its actual scroll area directly. Bounds
  // from each ancestor are mapped back into the article's viewport.
  const hosts = [];
  let hostWindow = window;
  while (hostWindow !== hostWindow.parent) {
    let element;
    try { element = hostWindow.frameElement; } catch { break; }
    if (!element) break;
    const parent = hostWindow.parent;
    const clips = [];
    for (let el = element.parentElement; el && el !== parent.document.documentElement; el = el.parentElement) {
      if (/^(auto|scroll|hidden|clip|overlay)$/.test(parent.getComputedStyle(el).overflowY)) clips.push(el);
    }
    hosts.push({element, parent, clips});
    hostWindow = parent;
  }
  const hasRemoteHost = hostWindow !== hostWindow.parent;

  // In a nested reader, sticky insets are relative to the nearest scrolling box.
  let scrollBox = scenes[0].scene.parentElement;
  while (scrollBox && scrollBox !== document.body &&
         !/^(auto|scroll|hidden|overlay)$/.test(getComputedStyle(scrollBox).overflowY)) {
    scrollBox = scrollBox.parentElement;
  }
  if (scrollBox === document.body) scrollBox = null;

  function draw(now) {
    frame = 0;
    let top = visual?.offsetTop || 0;
    let bottom = top + (visual?.height || innerHeight);
    const box = scrollBox?.getBoundingClientRect();
    const boxTop = box ? box.top + scrollBox.clientTop : 0;
    if (box) {
      top = Math.max(top, boxTop);
      bottom = Math.min(bottom, boxTop + scrollBox.clientHeight);
    }
    if (outerView) {
      top = Math.max(top, outerView.top);
      bottom = Math.min(bottom, outerView.bottom);
    }
    let origin = 0;
    for (const {element, parent, clips} of hosts) {
      origin += element.getBoundingClientRect().top + element.clientTop;
      const port = parent.visualViewport;
      const visibleTop = port?.offsetTop || 0;
      top = Math.max(top, visibleTop - origin);
      bottom = Math.min(bottom, visibleTop + (port?.height || parent.innerHeight) - origin);
      for (const el of clips) {
        const clipTop = el.getBoundingClientRect().top + el.clientTop;
        top = Math.max(top, clipTop - origin);
        bottom = Math.min(bottom, clipTop + el.clientHeight - origin);
      }
    }
    const height = bottom - top;
    if (height <= 0) return;
    const embeddedScroll = !!outerView || (hosts.length && (top > 2 || bottom < (visual?.height || innerHeight) - 2));
    document.documentElement.classList.toggle('outer-scroll-reader', !!embeddedScroll);

    const layout = scenes.map(({rail, art}) => [rail.getBoundingClientRect(), art.offsetHeight]);
    scenes.forEach(({scene, rail}, index) => {
      const [bounds, artHeight] = layout[index];
      const travel = Math.max(0, bounds.height - artHeight);
      // While following the text, the drawing also descends gently on screen.
      // Finish when the whole drawing and the final item are still in view.
      const drift = motion.matches ? 0 : Math.min(height * .24, travel * .35, Math.max(0, height - artHeight - 24));
      const start = top + (height - artHeight - drift) / 2;
      const fraction = Math.max(0, Math.min(1, (start - bounds.top) / Math.max(1, travel - drift)));
      const inset = embeddedScroll ? travel * fraction : start - boxTop + drift * fraction;
      const value = inset.toFixed(2) + 'px';
      const property = embeddedScroll ? '--outer-offset' : '--follow-inset';
      if (rail.style.getPropertyValue(property) !== value) rail.style.setProperty(property, value);
      if (motion.matches) return;
      let pose = fraction;
      if (scene === bars && replayStart !== null) {
        pose = Math.min(1, (now - replayStart) / 3800);
        if (pose < 1) schedule();
        else { replayStart = null; holdGlass = true; }
      } else if (scene === bars && holdGlass) pose = 1;
      const offset = (-pose).toFixed(4) + 's';
      if (scene.style.getPropertyValue('--doodle-offset') !== offset) scene.style.setProperty('--doodle-offset', offset);
    });
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function followScroll() {
    replayStart = null;
    holdGlass = false;
    schedule();
  }
  function followPreference() {
    for (const {scene} of scenes) scene.classList.toggle('tracks-scroll', !motion.matches);
    replay.hidden = motion.matches;
    followScroll();
  }

  // Some readers scroll an outer page instead of the iframe containing the
  // essay. Intersection rectangles include that clipping even across origins.
  if (hasRemoteHost && 'IntersectionObserver' in window) {
    const page = document.documentElement;
    const visible = new Set();
    let timer = 0;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.target === page) {
          const rect = entry.intersectionRect;
          const clipped = entry.isIntersecting && (rect.top > 2 || rect.bottom < innerHeight - 2);
          outerView = clipped ? {top: rect.top, bottom: rect.bottom} : null;
        } else if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      schedule();
      // A long article can retain the same intersection ratio as its parent
      // scrolls. Recheck while a rail is visible, sampling more often when clipped.
      if (visible.size && !document.hidden && !timer) {
        timer = window.setTimeout(() => {
          timer = 0;
          observer.unobserve(page);
          observer.observe(page);
        }, outerView ? 32 : 160);
      }
    });
    observer.observe(page);
    for (const {rail} of scenes) observer.observe(rail);
  }

  replay.addEventListener('click', () => {
    replayStart = performance.now();
    holdGlass = false;
    schedule();
  });
  window.addEventListener('scroll', followScroll, {capture: true, passive: true});
  for (const {parent} of hosts) {
    parent.addEventListener('scroll', followScroll, {capture: true, passive: true});
    parent.addEventListener('resize', schedule);
    parent.visualViewport?.addEventListener('scroll', schedule);
    parent.visualViewport?.addEventListener('resize', schedule);
  }
  window.addEventListener('resize', schedule);
  visual?.addEventListener('scroll', schedule);
  visual?.addEventListener('resize', schedule);
  window.addEventListener('pageshow', followScroll);
  window.addEventListener('load', schedule);
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(schedule);
    for (const {rail, art} of scenes) { observer.observe(rail); observer.observe(art); }
  }
  document.fonts?.ready.then(schedule);
  motion.addEventListener('change', followPreference);
  followPreference();
})();
