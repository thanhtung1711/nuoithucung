// The language of the texts. The ones in the code are Vietnamese; js/lang/*.js hold the others, looked up by the
// Vietnamese text. A text that is missing there stays Vietnamese. Changing the language loads the page again.
const Lang = (() => {
  const KEY = 'nuoithucung.lang';
  const HELLO = { vi: 'Xin chào!', en: 'Hello!', ru: 'Привет!' };
  const NAMES = { vi: 'Tiếng Việt', en: 'English', ru: 'Русский' };
  const code = pick();
  const texts = LANG_TEXTS[code] || {};

  // What was chosen before, else the language of the device, else English
  function pick() {
    let chosen = null;
    try {
      chosen = localStorage.getItem(KEY);
      if (!Object.hasOwn(NAMES, chosen)) {
        // Who played before there were languages keeps Vietnamese
        chosen = localStorage.getItem('nuoithucung.care') ? 'vi'
          : (navigator.languages || []).map(name => name.slice(0, 2).toLowerCase()).find(name => Object.hasOwn(NAMES, name)) || 'en';
        localStorage.setItem(KEY, chosen);
      }
    } catch { /* storage blocked */ }
    return Object.hasOwn(NAMES, chosen) ? chosen : 'en';
  }

  const look = key => (Object.hasOwn(texts, key) ? texts[key] : undefined);

  // The text in this language, with {name} replaced by values.name. What is not in values stays, like {dog}.
  // about = what it is about, for words that need several translations: looks for 'about:text' first
  function tr(text, values = {}, about = '') {
    const found = look(`${about}:${text}`) ?? look(text) ?? text;
    return found.replace(/\{(\w+)\}/g, (all, name) => (Object.hasOwn(values, name) ? values[name] : all));
  }

  // Every text in a part of data.js
  function translate(part, about) {
    for (const key in part) {
      if (typeof part[key] === 'string') part[key] = tr(part[key], {}, about);
      else if (part[key] && typeof part[key] === 'object') translate(part[key], about);
    }
  }

  function translatePage() {
    document.documentElement.lang = code;
    const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode, text = node.data.trim();
      if (text && look(text)) node.data = node.data.replace(text, look(text));
    }
    for (const name of ['aria-label', 'title', 'placeholder', 'content']) {
      for (const item of document.querySelectorAll(`[${name}]`)) item.setAttribute(name, tr(item.getAttribute(name)));
    }
    if (code !== 'vi') document.querySelector('link[rel="manifest"]').href = `manifest.${code}.webmanifest`;
  }

  for (const id in KINDS) {
    KINDS[id].called = tr(KINDS[id].noun, {}, 'called'); // inside a sentence: "the dog"
    translate(KINDS[id], id);
  }
  for (const [part, about] of [[DOG_COATS, 'coat'], [COLLARS, 'collar'], [HATS, 'hat'], [ROOM_STYLES.wall, 'wall'], [ROOM_STYLES.rug, 'rug'],
    [ROOM_STYLES.curtain, 'curtain'], [TV_CHANNELS, 'tv'], [CARE.ages, 'age'], [CARE.needs, 'need'], [SPOTS], [HELP], [BREATH], [TOYS], [FOODS], [CARE_ACTIONS], [CARE_GROUPS],
    [BATH_STEPS], [VET_STEPS], [PRESENTS], [TRICKS]]) translate(part, about);
  translatePage();

  // Says hello in the new language while the page loads again; index.html fades it out after that
  function greet(hello) {
    const page = document.documentElement;
    try {
      sessionStorage.setItem('nuoithucung.hello', hello);
    } catch { /* storage blocked: only fades in */ }
    document.getElementById('pet').close(); // it would stay in front
    page.dataset.hello = hello;
    page.getBoundingClientRect(); // so that it starts from nothing
    page.classList.add('hello');
    setTimeout(() => location.reload(), 650); // the pet is saved as the page closes
  }

  // One button for each language, in its own words
  for (const id in NAMES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.lang = id;
    b.textContent = NAMES[id];
    b.setAttribute('aria-pressed', String(id === code));
    b.addEventListener('click', () => {
      if (id === code) return;
      try {
        localStorage.setItem(KEY, id);
      } catch { return; /* storage blocked: it could not be remembered */ }
      greet(HELLO[id]);
    });
    document.getElementById('languages').append(b);
  }

  return { code, tr };
})();
const { tr } = Lang;
