// On a phone the texts slide away to the left and the buttons beside them to the right, to clear the sky:
// with their handles or with a swipe. How far they go is in style.css; larger screens show everything.
(() => {
  const KEY = 'nuoithucung.tucked', SWIPE = 28; // px
  const body = document.body, by = id => document.getElementById(id);
  // way = where it goes: -1 left, 1 right
  const sides = {
    info: { way: -1, handle: by('tuck-info'), parts: [document.querySelector('header')], show: 'Hiện bảng thông tin', hide: 'Cất bảng thông tin' },
    side: { way: 1, handle: by('tuck-side'), parts: ['mute', 'open-book', 'calm', 'breathe', 'tuck-side'].map(by), show: 'Hiện các nút', hide: 'Cất các nút' }
  };
  let swiped = false; // the click that ends a swipe is not a press

  function tuck(name, away) {
    const { way, handle, show, hide } = sides[name];
    body.classList.toggle(`tuck-${name}`, away);
    handle.textContent = away === (way < 0) ? '›' : '‹';
    handle.title = tr(away ? show : hide);
    handle.setAttribute('aria-label', handle.title);
    handle.setAttribute('aria-expanded', String(!away));
  }
  const tucked = name => body.classList.contains(`tuck-${name}`);
  function change(name, away) {
    tuck(name, away);
    try {
      localStorage.setItem(KEY, JSON.stringify(Object.keys(sides).filter(tucked)));
    } catch { /* storage blocked: lasts until the page is closed */ }
  }

  let before = [];
  try {
    before = JSON.parse(localStorage.getItem(KEY)) || [];
  } catch { /* storage blocked or damaged: shows everything */ }
  for (const name in sides) {
    const { way, handle, parts } = sides[name];
    tuck(name, before.includes(name));
    handle.addEventListener('click', () => change(name, !tucked(name)));
    for (const part of parts) {
      let from = null;
      part.addEventListener('pointerdown', e => {
        from = e.clientX;
        swiped = false;
      });
      part.addEventListener('pointermove', e => {
        if (from === null || Math.abs(e.clientX - from) < SWIPE) return;
        change(name, Math.sign(e.clientX - from) === way);
        from = null;
        swiped = true;
      });
      for (const end of ['pointerup', 'pointercancel']) part.addEventListener(end, () => { from = null; });
      part.addEventListener('click', e => {
        if (!swiped) return;
        swiped = false;
        e.stopPropagation();
        e.preventDefault();
      }, true);
    }
  }
})();
