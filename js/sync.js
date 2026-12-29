// The same pet on several devices. A save is kept online under a long random code: whoever
// has the code has the pet. Without a code nothing is ever sent.
const Sync = (() => {
  const URL_ = 'https://nuoithucung-e611a-default-rtdb.asia-southeast1.firebasedatabase.app/pets/';
  const KEY = 'nuoithucung.sync';
  const EVERY = 20;       // seconds between two looks at the online save
  const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'; // none that look alike
  const LENGTH = 20;
  // code = null when this device plays alone, seen = stamp of the online save it last had,
  // touched = when something last changed here that is not online yet, 0 = all sent,
  // mark = the pet as it was then
  const state = { me: random(8), code: null, seen: 0, touched: 0, mark: '' };
  let game = null;        // { busy(), refresh() } from game.js
  let working = false;
  let offer = null;       // { code, online }: a pet found online, waiting for a choice

  const $ = id => document.getElementById(id);
  const input = $('sync-code'), note = $('sync-note');

  function random(length) {
    return Array.from(crypto.getRandomValues(new Uint32Array(length)), n => LETTERS[n % LETTERS.length]).join('');
  }

  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && typeof saved.me === 'string') state.me = saved.me;
    if (saved && isCode(saved.code)) Object.assign(state, { code: saved.code, seen: Number(saved.seen) || 0, touched: Number(saved.touched) || 0, mark: saved.mark });
  } catch { /* storage blocked or damaged: plays alone */ }

  function isCode(text) { return typeof text === 'string' && /^[a-z0-9]{20}$/.test(text); }

  function keep() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch { /* storage blocked: lasts until the page is closed */ }
  }

  // Everything that only changes by playing. The bars also drop by themselves, but filling one adds growth.
  function mark() {
    const { growth, asleep, skill, facts, found } = Care.snapshot();
    return JSON.stringify([growth, asleep, skill, facts, found, Pet.snapshot()]);
  }

  // Playing here, not just an open page, is what makes this device's pet the newest
  function notice() {
    const now = mark();
    if (now === state.mark) return;
    Object.assign(state, { mark: now, touched: Date.now() });
    keep();
  }

  // ---------- Online ----------

  // The online save as { at, by, care, pet }, or null when there is none
  async function read(code) {
    const answer = await fetch(`${URL_}${code}.json`, { cache: 'no-store', signal: AbortSignal.timeout(10000) });
    if (!answer.ok) throw new Error(answer.status);
    const found = await answer.json();
    if (!found) return null;
    const save = JSON.parse(found.save);
    return { at: found.at, by: save.by, care: save.care || {}, pet: save.pet || {} };
  }

  // Sent as plain text so that it also gets through while the page is closing
  async function write(code, closing = false) {
    const save = JSON.stringify({ by: state.me, care: Care.snapshot(), pet: Pet.snapshot() });
    const answer = await fetch(`${URL_}${code}.json?x-http-method-override=PUT`, {
      method: 'POST', headers: { 'Content-Type': 'text/plain' }, keepalive: closing,
      signal: closing ? undefined : AbortSignal.timeout(10000),
      body: JSON.stringify({ at: { '.sv': 'timestamp' }, save })
    });
    if (!answer.ok) throw new Error(answer.status);
    return (await answer.json()).at;
  }

  async function send() {
    notice();
    const from = state.touched, code = state.code, at = await write(code);
    notice(); // may have gone on meanwhile
    if (state.code !== code) return; // stopped in the meantime
    state.seen = at;
    if (state.touched === from) state.touched = 0;
    keep();
  }

  // Takes over the online pet. Presents, tricks and growth from here are never lost.
  function take(online) {
    const more = Care.load(online.care, true);
    Pet.load(online.pet);
    Care.save();
    state.seen = online.at;
    state.mark = mark();
    state.touched = more ? Date.now() : 0;
    keep();
    game.refresh();
  }

  async function sync() {
    if (!state.code || working || offer) return;
    working = true;
    try {
      const code = state.code, online = await read(code);
      if (state.code !== code) return;
      notice();
      const news = online && online.at !== state.seen && online.by !== state.me;
      if (news && state.touched < online.at) {
        if (game.busy()) return; // in the middle of something: next time
        take(online);
      } else if (news) Care.merge(online.care); // played here last, but keep what the other one found
      if (state.touched || !online) await send();
      tell(`Đã đồng bộ lúc ${new Date().toLocaleTimeString('vi', { hour: '2-digit', minute: '2-digit' })}.`);
    } catch {
      tell('Chưa có mạng. Cứ chơi, lát nữa game tự lưu.');
    } finally {
      working = false;
    }
  }

  // ---------- Panel ----------

  function tell(text) { note.textContent = text; }

  function show() {
    const page = $('sync');
    page.dataset.state = offer ? 'choose' : state.code ? 'on' : 'off';
    input.readOnly = Boolean(state.code);
    if (state.code) input.value = state.code.match(/.{5}/g).join('-');
  }

  async function create() {
    const code = random(LENGTH);
    tell('Đang tạo mã...');
    try {
      const was = mark(), at = await write(code);
      Object.assign(state, { code, seen: at, touched: 0, mark: was });
      keep();
      tell('Nhập mã này ở máy kia. Giữ kỹ, ai có mã là vào được.');
    } catch {
      tell('Chưa tạo được mã. Kiểm tra mạng rồi thử lại.');
    }
    show();
  }

  async function join() {
    const code = input.value.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!isCode(code)) return tell('Mã có 20 chữ và số. Xem lại giúp nhé.');
    tell('Đang tìm...');
    try {
      const online = await read(code);
      if (!online) return tell('Không tìm thấy mã này.');
      offer = { code, online };
      $('sync-theirs').textContent = `Lấy ${Pet.nameOf(online.pet)} (theo mã)`;
      $('sync-mine').textContent = `Giữ ${Pet.nameOf(Pet.snapshot())} (máy này)`;
      tell('Hai máy sẽ nuôi chung một con. Con còn lại sẽ mất.');
    } catch {
      tell('Chưa tìm được. Kiểm tra mạng rồi thử lại.');
    }
    show();
  }

  async function choose(theirs) {
    const { code, online } = offer;
    offer = null;
    Object.assign(state, { code, seen: online.at, touched: 0 });
    if (theirs) {
      if (Care.load(online.care)) state.touched = Date.now(); // the book here had more in it
      Pet.load(online.pet);
      Care.save();
      game.refresh();
    } else {
      Care.addPresents(online.care);
      state.touched = Date.now();
    }
    state.mark = mark();
    keep();
    show();
    await sync();
  }

  async function copy() {
    input.select();
    try {
      await navigator.clipboard.writeText(input.value);
      tell('Đã chép mã.');
    } catch {
      tell('Nhấn giữ vào mã để chép.');
    }
  }

  function leave() {
    Object.assign(state, { code: null, seen: 0, touched: 0 });
    keep();
    tell('Máy này đã thôi đồng bộ. Mã ở trên vẫn dùng lại được.');
    show();
  }

  function start(from) {
    game = from;
    $('sync-create').addEventListener('click', create);
    $('sync-join').addEventListener('click', join);
    $('sync-copy').addEventListener('click', copy);
    $('sync-leave').addEventListener('click', leave);
    $('sync-theirs').addEventListener('click', () => choose(true));
    $('sync-mine').addEventListener('click', () => choose(false));
    input.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      e.preventDefault(); // would close the panel
      if (!state.code && !offer) join();
    });
    $('pet').addEventListener('close', () => { // no answer: nothing changes
      offer = null;
      show();
    });
    tell(state.code ? 'Đang đồng bộ...' : 'Tạo mã ở máy này rồi nhập ở máy kia, hoặc ngược lại.');
    show();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) sync();
      else if (state.code) {
        Care.save();
        notice();
        if (state.touched) write(state.code, true).catch(() => {}); // goes again next time if it did not get through
      }
    });
    window.addEventListener('online', sync);
    setInterval(() => { if (!document.hidden) sync(); }, EVERY * 1000);
    sync();
  }

  return { start };
})();
