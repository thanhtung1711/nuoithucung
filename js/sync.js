// The same pet on several devices. Signing in with Google keeps one save per account online.
// Without signing in the pet stays on this device and nothing is ever sent.
const Sync = (() => {
  const BASE = 'https://nuoithucung-e611a-default-rtdb.asia-southeast1.firebasedatabase.app/';
  // Not secret: the rules in the database decide who may read and write
  const CONFIG = {
    apiKey: 'AIzaSyDfFCuNFBtZuF8LDeW2KVm1pyaGLnnCMAk',
    authDomain: 'nuoithucung-e611a.firebaseapp.com',
    projectId: 'nuoithucung-e611a',
    appId: '1:698059678989:web:77798c75123ef78fe87c44'
  };
  const SDK = 'https://www.gstatic.com/firebasejs/12.15.0/'; // only loaded when signing in is needed
  const KEY = 'nuoithucung.sync';
  const EVERY = 20;       // seconds between two looks at the online save
  const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'; // none that look alike
  // uid = account this pet belongs to, stays after signing out, on = signed in,
  // seen = stamp of the online save it last had, mark = the pet as it was then,
  // touched = when something last changed here that is not online yet, 0 = all sent,
  // code = from before there were accounts: the code this pet was shared with
  const state = { me: random(8), uid: null, on: false, seen: 0, touched: 0, mark: '', code: null };
  let game = null;        // { busy(), refresh() } from game.js
  let working = false;
  let offer = null;       // { user, online }: the account has another pet, waiting for a choice
  let loading = null;     // promise of the sign-in library
  let auth = null, lib = null;
  let token = '';         // the last one used, for when the page is closing

  const $ = id => document.getElementById(id);
  const note = $('sync-note'), login = $('sync-login');

  function random(length) {
    return Array.from(crypto.getRandomValues(new Uint32Array(length)), n => LETTERS[n % LETTERS.length]).join('');
  }

  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && typeof saved.me === 'string') {
      state.me = saved.me;
      if (/^[a-z0-9]{20}$/.test(saved.code)) state.code = saved.code;
      if (typeof saved.uid === 'string') Object.assign(state, { uid: saved.uid, on: Boolean(saved.on) });
      Object.assign(state, { seen: Number(saved.seen) || 0, touched: Number(saved.touched) || 0, mark: saved.mark });
    }
  } catch { /* storage blocked or damaged: plays alone */ }

  function keep() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch { /* storage blocked: lasts until the page is closed */ }
  }

  // Everything that only changes by playing. The bars also drop by themselves, but filling one adds growth.
  function mark() {
    const { growth, asleep, skill, facts, found, room } = Care.snapshot();
    const chosen = Object.keys(room).length ? [room] : []; // left out when untouched, so marks from before there were choices still match
    return JSON.stringify([growth, asleep, skill, facts, found, Pet.snapshot(), ...chosen]);
  }

  // Playing here, not just an open page, is what makes this device's pet the newest
  function notice() {
    const now = mark();
    if (now === state.mark) return;
    Object.assign(state, { mark: now, touched: Date.now() });
    keep();
  }

  // ---------- Account ----------

  // Loads the library once; after a failure the next call tries again
  function ready() {
    loading ||= Promise.all([import(`${SDK}firebase-app.js`), import(`${SDK}firebase-auth.js`)]).then(async ([app, module]) => {
      lib = module;
      auth = lib.getAuth(app.initializeApp(CONFIG));
      auth.languageCode = Lang.code;
      await auth.authStateReady();
      if (auth.currentUser && !state.on) await lib.signOut(auth); // left without choosing a pet
    }).catch(error => {
      loading = null;
      throw error;
    });
    return loading;
  }

  // ---------- Online ----------

  const place = async user => `users/${user.uid}.json?auth=${token = await user.getIdToken()}`;

  // The online save as { at, by, code, care, pet }, or null when there is none
  async function read(path) {
    const answer = await fetch(BASE + path, { cache: 'no-store', signal: AbortSignal.timeout(10000) });
    if (!answer.ok) throw new Error(answer.status);
    const found = await answer.json();
    if (!found) return null;
    const save = JSON.parse(found.save);
    return { at: found.at, by: save.by, code: save.code, care: save.care || {}, pet: save.pet || {} };
  }

  // Sent as plain text so that it also gets through while the page is closing
  async function write(path, closing = false) {
    const save = JSON.stringify({ by: state.me, code: state.code, care: Care.snapshot(), pet: Pet.snapshot() });
    const answer = await fetch(`${BASE}${path}&x-http-method-override=PUT`, {
      method: 'POST', headers: { 'Content-Type': 'text/plain' }, keepalive: closing,
      signal: closing ? undefined : AbortSignal.timeout(10000),
      body: JSON.stringify({ at: { '.sv': 'timestamp' }, save })
    });
    if (!answer.ok) throw new Error(answer.status);
    return (await answer.json()).at;
  }

  async function send(user) {
    notice();
    const from = state.touched, at = await write(await place(user));
    notice(); // may have gone on meanwhile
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

  const isNews = online => Boolean(online) && online.at !== state.seen && online.by !== state.me;

  // The same pet was played with elsewhere: the last one played with wins
  function settle(online) {
    if (!isNews(online)) return;
    if (state.touched < online.at) take(online);
    else Care.merge(online.care); // played here last, but keep what the other one found
  }

  async function sync() {
    if (state.uid || state.code) notice(); // also while signed out, to know later which one is the newest
    if (!state.on || working) return;
    working = true;
    try {
      await ready();
      const user = auth.currentUser;
      if (!user || user.uid !== state.uid) { // signed out in another tab, or by Google
        state.on = false;
        keep();
        tell('Đăng nhập lại để sao lưu tiếp nhé.');
        return;
      }
      const online = await read(await place(user));
      notice();
      if (isNews(online) && state.touched < online.at && game.busy()) return; // in the middle of something: next time
      settle(online);
      if (state.touched || !online) await send(user);
      tell(tr('Đã sao lưu lúc {time}.', { time: new Date().toLocaleTimeString(Lang.code, { hour: '2-digit', minute: '2-digit' }) }));
    } catch {
      tell('Chưa sao lưu được. Cứ chơi, lát nữa game tự thử lại.');
    } finally {
      working = false;
      show();
    }
  }

  // ---------- Panel ----------

  function tell(text) { note.textContent = tr(text); }

  function show() {
    $('sync').dataset.state = offer ? 'choose' : state.on ? 'on' : 'off';
    $('sync-who').textContent = (state.on && auth && auth.currentUser && auth.currentUser.email) || tr('Đã đăng nhập');
  }

  // The library has to be there before the click, or the browser blocks the Google window
  async function prepare() {
    if (location.protocol === 'file:') {
      login.disabled = true;
      return tell('Thú đang lưu trên máy này. Muốn sao lưu thì mở game bằng địa chỉ web rồi đăng nhập.');
    }
    if (auth || login.disabled) return;
    login.disabled = true;
    try {
      await ready();
    } catch {
      if (!state.on) tell('Chưa mở được phần đăng nhập. Kiểm tra mạng rồi bấm lại thẻ này.');
      return;
    } finally {
      login.disabled = false;
    }
    show();
  }

  async function enter() {
    if (!auth) return prepare();
    if (working) return;
    working = login.disabled = true;
    tell('Đang chờ bạn đăng nhập...');
    try {
      const { user } = await lib.signInWithPopup(auth, new lib.GoogleAuthProvider());
      tell('Đang tìm bản lưu...');
      await link(user);
    } catch (error) {
      if (auth.currentUser) await lib.signOut(auth).catch(() => {});
      tell({
        'auth/popup-closed-by-user': 'Chưa đăng nhập. Thú vẫn lưu trên máy này.',
        'auth/cancelled-popup-request': 'Chưa đăng nhập. Thú vẫn lưu trên máy này.',
        'auth/popup-blocked': 'Trình duyệt đang chặn cửa sổ đăng nhập. Cho phép rồi thử lại nhé.'
      }[error.code] || 'Chưa đăng nhập được. Kiểm tra mạng rồi thử lại.');
    } finally {
      working = login.disabled = false;
      show();
    }
    if (state.on) await sync();
  }

  // Ties the pet here to the account, or asks when the account already has another one
  async function link(user) {
    const online = await read(await place(user));
    if (state.code && !state.uid) { // shared with a code until now: start from its newest save
      const shared = await read(`pets/${state.code}.json`);
      notice();
      settle(shared);
    }
    const same = state.uid === user.uid || (online && online.code && online.code === state.code);
    if (online && !same) {
      if (!Pet.choosing) return lib.signOut(auth); // the panel was closed meanwhile
      offer = { user, online };
      $('sync-theirs').textContent = tr('Lấy {pet} (tài khoản)', { pet: Pet.nameOf(online.pet) });
      $('sync-mine').textContent = tr('Giữ {pet} (máy này)', { pet: Pet.nameOf(Pet.snapshot()) });
      return tell('Mỗi tài khoản nuôi một con. Con còn lại sẽ mất.');
    }
    if (!online) Object.assign(state, { mark: mark(), touched: Date.now() });
    Object.assign(state, { uid: user.uid, on: true });
    keep();
  }

  async function choose(theirs) {
    if (!offer) return;
    const { user, online } = offer;
    offer = null;
    Object.assign(state, { uid: user.uid, on: true, seen: online.at, touched: 0 });
    if (theirs) {
      state.code = online.code || null;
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

  async function leave() {
    if (working) return;
    working = $('sync-leave').disabled = true;
    try {
      await ready();
      notice();
      const user = auth.currentUser;
      if (state.touched && user && user.uid === state.uid) await send(user).catch(() => {}); // stays marked as not sent
      await lib.signOut(auth);
      state.on = false;
      token = '';
      keep();
      tell('Đã đăng xuất. Thú vẫn ở trên máy này.');
    } catch {
      tell('Chưa đăng xuất được. Kiểm tra mạng rồi thử lại.');
    } finally {
      working = $('sync-leave').disabled = false;
      show();
    }
  }

  function start(from) {
    game = from;
    login.addEventListener('click', enter);
    $('sync-leave').addEventListener('click', leave);
    $('sync-theirs').addEventListener('click', () => choose(true));
    $('sync-mine').addEventListener('click', () => choose(false));
    $('sync-tab').addEventListener('click', prepare);
    $('pet').addEventListener('close', () => { // no answer: nothing changes
      if (!offer) return;
      offer = null;
      lib.signOut(auth).catch(() => {});
      tell('Chưa đăng nhập. Thú vẫn lưu trên máy này.');
      show();
    });
    tell(state.on ? 'Đang sao lưu...'
      : state.code && !state.uid ? 'Mã thú cưng đã được thay bằng tài khoản Google. Đăng nhập để nuôi chung tiếp.'
      : 'Thú đang lưu trên máy này. Đăng nhập để không bị mất và chơi được trên máy khác.');
    show();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) sync();
      else if (state.on && token) {
        Care.save();
        notice();
        if (state.touched) write(`users/${state.uid}.json?auth=${token}`, true).catch(() => {}); // goes again next time if it did not get through
      }
    });
    window.addEventListener('online', sync);
    setInterval(() => { if (!document.hidden) sync(); }, EVERY * 1000);
    sync();
  }

  return { start };
})();
