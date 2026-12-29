// How full, clean and happy the dog is: fades with time, is shown as three bars
// and saved on this device. Nothing bad happens at zero, the dog only looks sad.
const Care = (() => {
  const KEY = 'nuoithucung.care';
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
  const found = []; // keys of the presents from the walks, oldest first
  let growth = 0;
  let asleep = false;
  let at = Date.now();
  const bars = {};

  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && Number.isFinite(saved.at)) {
      for (const name of NAMES) if (Number.isFinite(saved[name])) add(name, saved[name] - level[name]);
      growth = Number.isFinite(saved.growth) ? Math.max(0, saved.growth) : 0;
      for (const trick in skill) {
        const known = saved.skill && saved.skill[trick];
        if (Number.isInteger(known)) skill[trick] = Math.min(5, Math.max(0, known));
      }
      for (const key in facts) {
        if (saved.facts && fits(key, saved.facts[key])) facts[key] = saved.facts[key];
      }
      // Older saves only have a count; presents used to come in the order of the list
      const known = Array.isArray(saved.found) ? saved.found
        : Object.keys(PRESENTS).slice(0, Math.min(6, Math.max(0, Number(saved.facts && saved.facts.presents) || 0)));
      for (const key of known) if (Object.hasOwn(PRESENTS, key) && !found.includes(key)) found.push(key);
      asleep = Boolean(saved.asleep);
      at = saved.at;
    }
  } catch { /* storage blocked or damaged: start fresh */ }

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

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...level, asleep, at, growth, skill, facts, found }));
    } catch { /* storage blocked: play without saving */ }
  }

  return {
    level, skill, facts, found, findPresent, age, add, pass, wants, build, show, save,
    get asleep() { return asleep; },
    set asleep(value) { asleep = value; }
  };
})();
