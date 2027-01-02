// How full, clean and happy the dog is: fades with time, is shown as three bars
// and saved on this device (sync.js can share the save). Nothing bad happens at zero, the dog only looks sad.
const Care = (() => {
  const KEY = 'nuoithucung.care';
  const SHELF = 6; // presents that fit on it
  const NAMES = Object.keys(CARE.needs);
  const level = {};
  for (const name of NAMES) level[name] = CARE.needs[name].start;
  const skill = {}; // 0 to 5 for each trick
  for (const trick in TRICKS) skill[trick] = 0;
  // Smaller things to remember. Only these exact values are accepted when loading.
  const treats = Object.keys(FOODS).slice(1);
  const facts = { toy: 'ball', favourite: treats[Math.floor(Math.random() * treats.length)], tasted: false, place: 'yard', best: 0 };
  const allowed = { toy: Object.keys(TOYS), favourite: treats, tasted: [true, false], place: ['yard', 'room'] };
  const fits = (key, value) => (allowed[key] ? allowed[key].includes(value) : Number.isInteger(value) && value >= 0);
  const room = {};  // what was chosen for the room: a colour for each part of ROOM_STYLES, and shelf = keys of presents
  const found = []; // keys of the presents from the walks, oldest first
  let growth = 0;
  let asleep = false;
  let at = Date.now();
  const bars = {};

  try {
    load(JSON.parse(localStorage.getItem(KEY)));
  } catch { /* storage blocked or damaged: start fresh */ }

  // Takes over a save. same = it is the same pet from another device, so what it has learned
  // here stays too. Returns whether anything from here was more than the save had.
  function load(saved, same = false) {
    if (!saved || !Number.isFinite(saved.at)) return false;
    const before = { growth, best: facts.best, skill: { ...skill } };
    for (const name of NAMES) if (Number.isFinite(saved[name])) add(name, saved[name] - level[name]);
    growth = Number.isFinite(saved.growth) ? Math.max(0, saved.growth) : 0;
    for (const trick in skill) {
      const known = saved.skill && saved.skill[trick];
      skill[trick] = Number.isInteger(known) ? Math.min(5, Math.max(0, known)) : 0;
    }
    for (const key in facts) {
      if (saved.facts && fits(key, saved.facts[key])) facts[key] = saved.facts[key];
    }
    asleep = Boolean(saved.asleep);
    at = saved.at;
    const more = addPresents(saved);
    furnish(saved.room || {});
    return same ? keepBest(before) || more : more;
  }

  // Only takes what makes sense
  function furnish(saved) {
    for (const key in room) delete room[key];
    for (const part in ROOM_STYLES) if (Object.hasOwn(ROOM_STYLES[part], saved[part])) room[part] = saved[part];
    if (Array.isArray(saved.shelf)) room.shelf = [...new Set(saved.shelf)].filter(key => found.includes(key)).slice(0, SHELF);
  }

  // Keys of what stands on the shelf: what was chosen, otherwise the newest
  const shelf = () => room.shelf || found.slice(-SHELF);

  // Puts a present on the shelf or takes it off. On a full shelf it takes the place of the first one.
  function shelve(key) {
    const now = shelf();
    room.shelf = now.includes(key) ? now.filter(k => k !== key) : [...now.slice(now.length < SHELF ? 0 : 1), key];
  }

  // Older saves only have a count; presents used to come in the order of the list.
  // Returns whether the book here had some that the save did not.
  function addPresents(saved) {
    const known = (Array.isArray(saved.found) ? saved.found
      : Object.keys(PRESENTS).slice(0, Math.min(6, Math.max(0, Number(saved.facts && saved.facts.presents) || 0))))
      .filter(key => Object.hasOwn(PRESENTS, key));
    const more = found.some(key => !known.includes(key));
    for (const key of known) if (!found.includes(key)) found.push(key);
    return more;
  }

  // Never forgets what was learned. Returns whether the other one had more of anything.
  function keepBest(other) {
    let more = other.growth > growth || other.best > facts.best;
    growth = Math.max(growth, other.growth || 0);
    facts.best = Math.max(facts.best, other.best || 0);
    for (const trick in skill) {
      if (other.skill[trick] > skill[trick]) {
        skill[trick] = Math.min(5, other.skill[trick]);
        more = true;
      }
    }
    return more;
  }

  // Keeps everything as it is here and only adds what the other device found and learned
  function merge(saved) {
    addPresents(saved);
    keepBest({ growth: Number(saved.growth) || 0, best: Number(saved.facts && saved.facts.best) || 0, skill: saved.skill || {} });
  }

  function add(name, amount) {
    const before = level[name];
    level[name] = Math.min(100, Math.max(0, before + amount));
    growth += Math.max(0, level[name] - before) / 100;
  }

  // Uses the real clock, so time with the page closed or hidden counts too, but gently.
  function pass() {
    const now = Date.now(), gap = Math.max(0, now - at) / 1000;
    at = now;
    if (asleep) return;
    const away = gap > 60;
    for (const name of NAMES) {
      const lost = away ? gap * CARE.awayPerHour / 3600 : gap * CARE.needs[name].perMinute / 60;
      const lowest = away ? CARE.awayLowest : 0;
      if (level[name] > lowest) level[name] = Math.max(lowest, level[name] - lost);
    }
  }

  // Adds a present that is not in the book yet and returns it, or null when the book is full.
  function findPresent() {
    const left = Object.keys(PRESENTS).filter(key => !found.includes(key));
    if (!left.length) return null;
    const key = left[Math.floor(Math.random() * left.length)];
    found.push(key);
    if (room.shelf && room.shelf.length < SHELF) room.shelf.push(key);
    return PRESENTS[key];
  }

  // The most urgent need, or null when all is well.
  function wants() {
    const name = NAMES.reduce((a, b) => (level[b] < level[a] ? b : a));
    return level[name] < CARE.low ? name : null;
  }

  // Index of the age, and how far it is towards the next one (0 to 1).
  function age() {
    let i = CARE.ages.length - 1;
    while (growth < CARE.ages[i].from) i--;
    const next = CARE.ages[i + 1];
    return { index: i, share: next ? (growth - CARE.ages[i].from) / (next.from - CARE.ages[i].from) : 1 };
  }

  function build(parent) {
    for (const name of NAMES) {
      const row = document.createElement('div');
      const bar = document.createElement('div');
      const fill = document.createElement('i');
      row.className = 'need';
      row.append(`${CARE.needs[name].icon} ${CARE.needs[name].label}`);
      bar.className = 'bar';
      bar.setAttribute('role', 'progressbar');
      bar.setAttribute('aria-label', CARE.needs[name].label);
      fill.style.background = CARE.needs[name].color;
      bar.append(fill);
      row.append(bar);
      parent.append(row);
      bars[name] = { bar, fill, shown: -1 };
    }
  }

  function show() {
    for (const name of NAMES) {
      const b = bars[name], value = Math.round(level[name]);
      if (value === b.shown) continue;
      b.shown = value;
      b.fill.style.width = `${value}%`;
      b.bar.setAttribute('aria-valuenow', String(value));
    }
  }

  const snapshot = () => ({ ...level, asleep, at, growth, skill, facts, found, room });

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(snapshot()));
    } catch { /* storage blocked: play without saving */ }
  }

  return {
    level, skill, facts, found, room, shelf, shelve, findPresent, age, add, pass, wants, build, show, save, snapshot, load, merge, addPresents,
    get asleep() { return asleep; },
    set asleep(value) { asleep = value; }
  };
})();
