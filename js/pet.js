// Who the dog is: name, kind, coat, collar and hat, chosen in a panel with a pet to turn around, and saved here.
const Pet = (() => {
  const KEY = 'nuoithucung.pet';
  const MAX = 12;
  const CHOICES = { kind: KINDS, coat: DOG_COATS, collar: COLLARS, hat: HATS };
  const pet = { name: '' };
  for (const kind in CHOICES) pet[kind] = Object.keys(CHOICES[kind])[0];
  let changed = () => {};
  const panel = document.getElementById('pet');
  const view = document.getElementById('pet-view');
  const under = view.getContext('2d'), over = document.getElementById('pet-front').getContext('2d');
  const FACING = 0.5; // turned a little to the side when the panel opens
  let yaw = FACING;
  const tidy = text => String(text).replace(/\s+/g, ' ').trim().slice(0, MAX);

  try {
    fill(JSON.parse(localStorage.getItem(KEY)));
  } catch { /* storage blocked or damaged: use the defaults */ }

  // Only takes what makes sense
  function fill(saved) {
    if (saved && typeof saved.name === 'string') pet.name = tidy(saved.name);
    for (const kind in CHOICES) {
      if (saved && Object.hasOwn(CHOICES[kind], saved[kind])) pet[kind] = saved[kind];
    }
  }

  const kind = () => KINDS[pet.kind];
  // The chosen colour the way this kind wears it
  function look() {
    const all = { ...DOG_COATS[pet.coat], ...kind().look, ...(kind().coats || {})[pet.coat] };
    return all.plainEars ? { ...all, ear: all.fur } : all;
  }
  const capital = text => text[0].toUpperCase() + text.slice(1);

  // Puts the name into a sentence; without a name it is just "chó", "the dog"...
  function say(text) {
    text = tr(text).replaceAll('{cry}', kind().cry);
    if (pet.name) return text.replaceAll('{dog}', () => pet.name);
    return text.replace(/(^|[.!?] )\{dog\}/g, `$1${capital(kind().called)}`).replaceAll('{dog}', kind().called);
  }

  function apply() {
    Dog.wear(look(), COLLARS[pet.collar], HATS[pet.hat], kind());
    document.getElementById('name').textContent = pet.name || tr('Nuôi Thú Cưng');
    document.title = (pet.name ? `${pet.name} – ` : '') + tr('Nuôi Thú Cưng');
    changed();
  }

  function set(kind, value) {
    pet[kind] = value;
    if (kind === 'kind') { // every kind starts in its own colour
      pet.coat = KINDS[value].coat || Object.keys(DOG_COATS)[0];
      panel.querySelector(`[name=coat][value=${pet.coat}]`).checked = true;
    }
    save();
    apply();
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(pet));
    } catch { /* storage blocked: lasts until the page is closed */ }
  }

  // Becomes the pet of another device
  function load(saved) {
    fill(saved);
    save();
    showChosen();
    apply();
  }

  function showChosen() {
    document.getElementById('pet-name').value = pet.name;
    for (const radio of panel.querySelectorAll('[type=radio]')) radio.checked = radio.value === pet[radio.name];
  }

  // What to call the pet of a save: its name, or its kind when it has none
  const nameOf = saved => tidy(saved.name || '') || (KINDS[saved.kind] || kind()).label;

  function addChoice(kind, id) {
    const item = CHOICES[kind][id];
    const label = document.createElement('label');
    const radio = document.createElement('input');
    const swatch = document.createElement('span');
    radio.type = 'radio';
    radio.name = kind;
    radio.value = id;
    radio.addEventListener('change', () => set(kind, id));
    if (item.icon) swatch.textContent = item.icon;
    else if (item.cone) swatch.innerHTML = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="${item.cone}" fill="${item.main}"/></svg>`;
    else swatch.style.background = item.ear ? `linear-gradient(135deg, ${item.fur} 50%, ${item.ear} 50%)` : item.main;
    label.append(radio, swatch, item.label);
    document.getElementById(`${kind}-choices`).append(label);
  }

  function showTab(name) {
    for (const tab of panel.querySelectorAll('[data-tab]')) tab.setAttribute('aria-pressed', String(tab.dataset.tab === name));
    for (const page of panel.querySelectorAll('[data-page]')) page.hidden = page.dataset.page !== name;
  }

  // The pet as it looks now, on its own in the panel. grown = 0 to 1
  function preview(time, grown) {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const width = view.clientWidth, height = view.clientHeight;
    const w = Math.round(width * ratio), h = Math.round(height * ratio);
    for (const layer of [under, over]) {
      if (layer.canvas.width !== w || layer.canvas.height !== h) {
        layer.canvas.width = w;
        layer.canvas.height = h;
      }
      layer.setTransform(ratio, 0, 0, ratio, 0, 0);
      layer.clearRect(0, 0, width, height);
    }
    const pose = Dog.poseAt('stand', time);
    pose.eye *= Math.min(1, Math.max(0.05, Math.abs((time % 3.7) - 0.1) / 0.09)); // blinks
    pose.grown = grown;
    const fit = Math.min(height / (120 + 20 * grown), width / (128 + 16 * grown)); // room for tall ears, hats and long bodies
    Dog.draw(under, over, width / 2, height * 0.9, fit, yaw, pose, time);
  }

  function letTurn() {
    let from = null;
    view.addEventListener('pointerdown', e => {
      from = e.clientX;
      view.setPointerCapture(e.pointerId);
    });
    view.addEventListener('pointermove', e => {
      if (from === null) return;
      yaw += (e.clientX - from) * 0.012;
      from = e.clientX;
    });
    for (const end of ['pointerup', 'pointercancel']) view.addEventListener(end, () => { from = null; });
    view.addEventListener('keydown', e => {
      const way = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!way) return;
      e.preventDefault();
      yaw += way * 0.25;
    });
  }

  // Calls back whenever something changes, and once now.
  function start(callback) {
    changed = callback;
    const input = document.getElementById('pet-name');
    input.maxLength = MAX;
    input.addEventListener('input', () => set('name', tidy(input.value)));
    for (const kind in CHOICES) for (const id in CHOICES[kind]) addChoice(kind, id);
    for (const tab of panel.querySelectorAll('[data-tab]')) tab.addEventListener('click', () => showTab(tab.dataset.tab));
    showTab('name');
    document.getElementById('edit').addEventListener('click', () => {
      showChosen();
      yaw = FACING;
      panel.showModal();
    });
    letTurn();
    // A click outside the panel closes it, but not a drag that only ends there
    let pressed = null;
    panel.addEventListener('pointerdown', e => { pressed = e.target; });
    panel.addEventListener('click', e => { if (e.target === panel && pressed === panel) panel.close(); });
    apply();
  }

  return {
    say, start, preview, load, nameOf,
    snapshot: () => ({ ...pet }),
    get kind() { return kind(); },
    get kindName() { return pet.kind; },
    get noun() { return capital(kind().noun); },
    get fur() { return look().fur; },
    get choosing() { return panel.open; }
  };
})();
