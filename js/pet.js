// Who the dog is: name, coat, collar and hat, chosen in a small panel and saved here.
const Pet = (() => {
  const KEY = 'nuoithucung.pet';
  const MAX = 12;
  const CHOICES = { kind: KINDS, coat: DOG_COATS, collar: COLLARS, hat: HATS };
  const pet = { name: '' };
  for (const kind in CHOICES) pet[kind] = Object.keys(CHOICES[kind])[0];
  let changed = () => {};
  const panel = document.getElementById('pet');
  const tidy = text => String(text).replace(/\s+/g, ' ').trim().slice(0, MAX);

  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && typeof saved.name === 'string') pet.name = tidy(saved.name);
    for (const kind in CHOICES) {
      if (saved && Object.hasOwn(CHOICES[kind], saved[kind])) pet[kind] = saved[kind];
    }
  } catch { /* storage blocked or damaged: use the defaults */ }

  const kind = () => KINDS[pet.kind];
  const capital = text => text[0].toUpperCase() + text.slice(1);

  // Puts the name into a sentence; without a name it is just "chó", "mèo"...
  function say(text) {
    text = text.replaceAll('{cry}', kind().cry);
    if (pet.name) return text.replaceAll('{dog}', () => pet.name);
    return text.replace(/(^|[.!?] )\{dog\}/g, `$1${capital(kind().noun)}`).replaceAll('{dog}', kind().noun);
  }

  function apply() {
    Dog.wear(DOG_COATS[pet.coat], COLLARS[pet.collar], HATS[pet.hat], kind());
    document.getElementById('name').textContent = pet.name || 'Nuôi Thú Cưng';
    document.title = pet.name ? `${pet.name} – Nuôi Thú Cưng` : 'Nuôi Thú Cưng';
    changed();
  }

  function set(kind, value) {
    pet[kind] = value;
    try {
      localStorage.setItem(KEY, JSON.stringify(pet));
    } catch { /* storage blocked: lasts until the page is closed */ }
    apply();
  }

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
      input.value = pet.name;
      for (const radio of panel.querySelectorAll('[type=radio]')) radio.checked = radio.value === pet[radio.name];
      panel.showModal();
    });
    // A click outside the panel closes it
    panel.addEventListener('click', e => { if (e.target === panel) panel.close(); });
    apply();
  }

  return {
    say, start,
    get kind() { return kind(); },
    get noun() { return capital(kind().noun); },
    get fur() { return DOG_COATS[pet.coat].fur; },
    get panelHeight() { return panel.open ? panel.offsetHeight : 0; }
  };
})();
