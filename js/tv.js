// The television in the room. A tap on it opens a panel with the channels, the next tap switches it off.
// The channels are drawn here on the canvas. A video from a link is an element of its own between the room and the pet;
// it can also be made bigger, in front of everything, where its own buttons can be reached.
const TV = (() => {
  const panel = document.getElementById('tv'), stage = document.getElementById('stage');
  let channel = null; // key of TV_CHANNELS, null = off
  let shown = null;   // what is in the picture, also while it fades out
  let power = 0;      // 0 to 1
  let asked = false;  // tapped, the panel opens when the finger is up

  const KEY = 'nuoithucung.tv'; // the last link, on this device
  const YOUTUBE = 'https://www.youtube-nocookie.com';
  const LINK = { glow: '190, 200, 225' };
  const box = document.getElementById('tv-video'), controls = document.getElementById('tv-controls');
  const size = document.getElementById('tv-size'), input = document.getElementById('tv-link'), note = document.getElementById('tv-note');
  let glass = null;     // where the television is, as it was drawn last
  let big = false;
  let quiet = false;    // the video has been told to be silent
  let playing = false, patience = 0; // until when it may take to start, ms

  function watch(name) {
    if (channel === 'link') stopVideo();
    channel = name;
    if (name) shown = name;
  }

  // ---------- A video from a link ----------

  // { id, start } on YouTube, { url } of a file, or null
  function read(text) {
    let url;
    try {
      url = new URL(/^https?:/i.test(text) ? text : `https://${text}`);
    } catch { return null; }
    const host = url.hostname.replace(/^(www|m|music)\./, ''), path = url.pathname.split('/');
    let id = null;
    if (host === 'youtu.be') id = path[1];
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') id = ['shorts', 'live', 'embed'].includes(path[1]) ? path[2] : url.searchParams.get('v');
    if (/^[\w-]{11}$/.test(id || '')) {
      const [, h = 0, m = 0, s = 0] = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(url.searchParams.get('t') || url.searchParams.get('start') || '') || [];
      return { id, start: h * 3600 + m * 60 + Number(s) };
    }
    const allowed = url.protocol === 'https:' || location.protocol !== 'https:'; // browsers refuse the others
    return allowed && /\.(mp4|m4v|mov|webm)$/i.test(url.pathname) ? { url: url.href } : null;
  }

  function open(text) {
    const found = read(text.trim());
    if (!found) return say('Link này chưa xem được. Hãy dán link YouTube hoặc link file .mp4.');
    if (found.id && location.protocol === 'file:') return say('Game đang mở từ file nên YouTube không phát được. Hãy mở game bằng địa chỉ web.');
    try {
      localStorage.setItem(KEY, text.trim());
    } catch { /* storage blocked: not remembered */ }
    watch('link');
    panel.close();
    quiet = Sound.muted;
    playing = false;
    patience = performance.now() + 5000;
    box.append(found.id ? youtube(found) : file(found));
    enlarge(innerWidth <= 480 || innerHeight <= 480); // the television is tiny on phones
  }

  function youtube({ id, start }) {
    const frame = document.createElement('iframe');
    const wishes = { enablejsapi: 1, autoplay: 1, playsinline: 1, rel: 0, loop: 1, playlist: id, start, mute: quiet ? 1 : 0, origin: location.origin };
    frame.src = `${YOUTUBE}/embed/${id}?${new URLSearchParams(wishes)}`;
    frame.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
    frame.referrerPolicy = 'strict-origin-when-cross-origin'; // YouTube wants to know which page it is on
    frame.title = 'YouTube';
    frame.addEventListener('load', () => send({ event: 'listening', id: 1, channel: 'widget' })); // then it tells what it does
    return frame;
  }

  function file({ url }) {
    const video = document.createElement('video');
    Object.assign(video, { src: url, loop: true, playsInline: true, muted: quiet, controls: big });
    video.addEventListener('playing', () => { playing = true; });
    video.addEventListener('error', () => {
      if (!video.isConnected) return;
      watch(null);
      panel.showModal();
      say('Không mở được video này.');
    });
    video.play().catch(() => {}); // not allowed by itself: step() makes it bigger, with its buttons
    return video;
  }

  function send(message) {
    const frame = box.firstElementChild;
    if (frame && frame.contentWindow) frame.contentWindow.postMessage(JSON.stringify(message), YOUTUBE);
  }
  addEventListener('message', e => {
    const frame = box.firstElementChild;
    if (!frame || e.origin !== YOUTUBE || e.source !== frame.contentWindow) return;
    try {
      const { info } = JSON.parse(e.data);
      if (info && info.playerState === 1) playing = true;
    } catch { /* not for us */ }
  });

  function hush(now) {
    quiet = now;
    const video = box.firstElementChild;
    if (video instanceof HTMLVideoElement) video.muted = now;
    else send({ event: 'command', func: now ? 'mute' : 'unMute', args: [] });
  }

  function stopVideo() {
    box.replaceChildren();
    box.hidden = controls.hidden = true;
  }

  function enlarge(now) {
    big = now;
    box.classList.toggle('big', big);
    controls.classList.toggle('big', big);
    size.textContent = big ? '↙' : '⛶';
    size.title = tr(big ? 'Thu về tivi' : 'Phóng to');
    size.setAttribute('aria-label', size.title);
    const video = box.firstElementChild;
    if (video instanceof HTMLVideoElement) video.controls = big;
  }
  size.addEventListener('click', () => {
    patience = Infinity; // chosen by hand, so it stays
    enlarge(!big);
  });
  document.getElementById('tv-off').addEventListener('click', () => watch(null));

  // Puts the video on the television, or in front of the room. camera = { x, y, z } as in game.js
  function follow({ x, y, z }) {
    if (channel !== 'link' || !glass) return;
    let at = { left: x + glass.x * z, top: y + glass.y * z, width: glass.width * z, height: glass.height * z };
    if (big) { // beside the buttons on the right, and never smaller than YouTube allows
      const phone = innerWidth <= 480, width = phone ? innerWidth - 80 : Math.min(720, innerWidth - 160, Math.max(200, innerHeight - 220) * 16 / 9);
      at = { left: phone ? 8 : (innerWidth - width) / 2, top: 8, width, height: Math.max(200, width * 9 / 16) };
    }
    const inner = big ? at.width : 384; // on the television the player is a small copy of a full one
    box.style.cssText = `width: ${inner}px; height: ${at.height * inner / at.width}px; transform: translate(${at.left}px, ${at.top}px) scale(${at.width / inner})`;
    controls.style.transform = big ? `translate(${at.left}px, ${at.top + at.height + 6}px)` : `translate(${at.left + at.width - 30}px, ${at.top + at.height + 4}px)`;
    box.hidden = controls.hidden = false;
  }

  function say(text) {
    note.textContent = tr(text);
  }
  document.getElementById('tv-ok').addEventListener('click', e => {
    e.preventDefault(); // the panel stays when the link is no good
    open(input.value);
  });
  input.addEventListener('input', () => { note.textContent = ''; });

  function touch() {
    if (channel) watch(null);
    else asked = true;
  }
  // Not before the click: on phones it would land on the panel
  stage.addEventListener('pointerdown', () => { asked = false; });
  stage.addEventListener('click', () => {
    if (!asked) return;
    asked = false;
    note.textContent = '';
    panel.showModal();
  });

  function build() {
    try {
      input.value = localStorage.getItem(KEY) || '';
    } catch { /* storage blocked */ }
    const row = document.getElementById('tv-channels');
    for (const name in TV_CHANNELS) {
      const b = document.createElement('button'), icon = document.createElement('span');
      b.type = 'button';
      b.dataset.channel = name;
      icon.textContent = TV_CHANNELS[name].icon;
      b.append(icon, TV_CHANNELS[name].label);
      b.addEventListener('click', () => {
        watch(name);
        panel.close();
      });
      row.append(b);
    }
    panel.addEventListener('click', e => { if (e.target === panel) panel.close(); }); // a click outside
  }
  build();

  // here = the room is in view
  function step(dt, here) {
    if (!here) {
      watch(null);
      power = 0;
    }
    power += ((channel ? 1 : 0) - power) * (1 - Math.exp(-7 * dt));
    if (channel === 'link') {
      if (quiet !== Sound.muted) hush(Sound.muted);
      if (!playing && !big && performance.now() > patience) enlarge(true); // it waits for a tap on its own button, or has something to say
    }
    if (channel === 'fire' && Math.random() < 4.5 * dt) Sound.play('crackle');
    if (channel === 'fire' && Math.random() < 0.5 * dt) Sound.play('pop');
    if (channel === 'fish' && Math.random() < 0.8 * dt) Sound.play('bubble');
  }

  // ---------- The pictures, 100 wide and tall high ----------

  const oval = (g, x, y, rx, ry, fill) => {
    g.fillStyle = fill;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  };
  const fade = (g, tall, from, to) => {
    const b = g.createLinearGradient(0, 0, 0, tall);
    b.addColorStop(0, from);
    b.addColorStop(1, to);
    g.fillStyle = b;
    g.fillRect(0, 0, 100, tall);
  };

  const pictures = {
    link(g, tall) { // behind the video
      g.fillStyle = '#15141A';
      g.fillRect(0, 0, 100, tall);
    },

    fire(g, tall, time) {
      fade(g, tall, '#2A1512', '#4A2016');
      g.fillStyle = 'rgba(0, 0, 0, 0.22)'; // bricks
      for (let row = 0; row * 8 < tall; row++) {
        g.fillRect(0, row * 8, 100, 0.8);
        for (let x = row % 2 * 8; x < 100; x += 16) g.fillRect(x, row * 8, 0.8, 8);
      }
      const floor = tall - 7, glow = g.createRadialGradient(50, floor, 0, 50, floor, 52);
      glow.addColorStop(0, `rgba(255, 140, 40, ${0.55 + 0.08 * Math.sin(time * 7)})`);
      glow.addColorStop(1, 'rgba(255, 110, 30, 0)');
      g.fillStyle = glow;
      g.fillRect(0, 0, 100, tall);
      for (const [fill, size, lag] of [['#E2541E', 1, 0], ['#F98A25', 0.74, 1.3], ['#FFD45C', 0.44, 2.1]]) {
        g.fillStyle = fill;
        for (const [x, high, beat] of [[33, 0.5, 2.9], [43, 0.72, 2.3], [53, 0.82, 2.6], [62, 0.64, 3.1], [70, 0.44, 2.7]]) {
          const wide = 8.5 * size, sway = 3 * Math.sin(time * beat + x + lag);
          const top = floor - tall * high * size * (1 + 0.14 * Math.sin(time * beat * 1.7 + x * 2 + lag));
          g.beginPath();
          g.moveTo(x - wide, floor);
          g.bezierCurveTo(x - wide * 1.2, floor - (floor - top) * 0.5, x + sway * 0.3, floor - (floor - top) * 0.6, x + sway, top);
          g.bezierCurveTo(x + wide * 0.5 + sway * 0.4, floor - (floor - top) * 0.6, x + wide * 1.3, floor - (floor - top) * 0.45, x + wide, floor);
          g.fill();
        }
      }
      for (let i = 0; i < 7; i++) { // sparks
        const k = (time * 0.35 + i * 0.37) % 1;
        g.globalAlpha = 1 - k;
        oval(g, 36 + (i * 17) % 32 + 3 * Math.sin(time * 2 + i), floor - k * tall * 0.9, 0.6, 0.6, '#FFC766');
      }
      g.globalAlpha = 1;
      g.lineCap = 'round';
      g.lineWidth = 6;
      for (const [x0, y0, x1, y1, ink] of [[28, 2, 70, -1, '#5B3422'], [33, -2, 75, 2, '#744530']]) {
        g.strokeStyle = ink;
        g.beginPath();
        g.moveTo(x0, floor + y0);
        g.lineTo(x1, floor + y1);
        g.stroke();
      }
    },

    fish(g, tall, time) {
      fade(g, tall, '#5CC3E0', '#1C6796');
      g.fillStyle = 'rgba(255, 255, 255, 0.1)'; // light from above
      for (const x of [14, 42, 74]) {
        const sway = 4 * Math.sin(time * 0.4 + x);
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + 9, 0);
        g.lineTo(x + 20 + sway, tall);
        g.lineTo(x + sway, tall);
        g.fill();
      }
      oval(g, 30, tall + 4, 48, 10, '#E3C88F');
      oval(g, 82, tall + 5, 40, 11, '#D6B87C');
      g.lineCap = 'round';
      for (const [x, high, ink] of [[10, 20, '#3C9A6B'], [15, 28, '#2F8560'], [20, 16, '#3C9A6B'], [84, 25, '#2F8560'], [89, 17, '#3C9A6B']]) {
        const sway = 3 * Math.sin(time * 0.9 + x);
        g.strokeStyle = ink;
        g.lineWidth = 2.6;
        g.beginPath();
        g.moveTo(x, tall - 3);
        g.bezierCurveTo(x + sway, tall - high * 0.4, x - sway, tall - high * 0.7, x + sway * 1.4, tall - high);
        g.stroke();
      }
      for (const [level, size, speed, ink, fin, lag] of [[0.26, 1, 6, '#F58A3C', '#FFD0A0', 0], [0.47, 0.75, -8.5, '#F7CE46', '#FFF0B4', 40], [0.66, 1.15, 4.5, '#E5688A', '#F9BCCB', 90], [0.36, 0.6, -6, '#8E7CD8', '#CFC6F5', 110]]) {
        const way = Math.sign(speed), run = ((time * Math.abs(speed) + lag) % 130) - 15;
        g.save();
        g.translate(way > 0 ? run : 100 - run, tall * level + 1.5 * Math.sin(time * 1.1 + lag));
        g.scale(way * size, size);
        const flap = Math.sin(time * 7 + lag);
        g.fillStyle = fin;
        g.beginPath();
        g.moveTo(-5, 0);
        g.lineTo(-11, -4 + flap);
        g.lineTo(-11, 4 + flap);
        g.fill();
        oval(g, 0, 0, 7, 4.2, ink);
        oval(g, -0.5, 1 + 0.4 * flap, 2.4, 1.3, fin);
        oval(g, 4, -1, 1.1, 1.1, '#FFFFFF');
        oval(g, 4.3, -1, 0.6, 0.6, '#2A2A33');
        g.restore();
      }
      g.strokeStyle = 'rgba(255, 255, 255, 0.6)';
      g.lineWidth = 0.5;
      for (let i = 0; i < 8; i++) {
        const k = (time * 0.16 + i * 0.29) % 1;
        g.beginPath();
        g.arc((i < 5 ? 62 : 28) + 1.6 * Math.sin(time * 2 + i * 2), tall * (0.95 - k), 0.7 + (i % 3) * 0.5, 0, Math.PI * 2);
        g.stroke();
      }
    },

    rain(g, tall, time) {
      fade(g, tall, '#6C8296', '#A9BAC4');
      oval(g, 24, tall * 0.84, 46, tall * 0.34, '#6E8D84');
      oval(g, 84, tall * 0.88, 44, tall * 0.42, '#5B7C75');
      g.fillStyle = '#4E7C86'; // a lake
      g.fillRect(0, tall * 0.74, 100, tall);
      g.lineWidth = 0.5;
      for (let i = 0; i < 9; i++) { // rings on the water
        const k = (time * 0.7 + i * 0.31) % 1;
        g.strokeStyle = `rgba(225, 240, 245, ${0.7 * (1 - k)})`;
        g.beginPath();
        g.ellipse((i * 37 + Math.floor(time * 0.7 + i * 0.31) * 23) % 100, tall * (0.8 + (i % 4) * 0.055), 1 + 5 * k, 0.4 + 1.5 * k, 0, 0, Math.PI * 2);
        g.stroke();
      }
      g.strokeStyle = 'rgba(235, 244, 250, 0.55)';
      g.beginPath();
      for (let i = 0; i < 46; i++) {
        const y = ((time * (1.2 + (i % 5) * 0.14) + i * 0.37) % 1) * (tall + 12) - 8, x = (i * 37) % 104;
        g.moveTo(x, y);
        g.lineTo(x - 1.2, y + 6);
      }
      g.stroke();
    }
  };

  // at = { x, y, width, height } of the glass on the screen
  function draw(g, at, time) {
    glass = at;
    if (!at || power < 0.01 || !shown) return;
    const { x, y, width, height } = at, { glow } = TV_CHANNELS[shown] || LINK;
    g.save();
    g.beginPath();
    g.rect(x, y, width, height);
    g.clip();
    g.globalAlpha = power;
    g.translate(x, y);
    g.scale(width / 100, width / 100);
    pictures[shown](g, height / width * 100, time);
    g.restore();
    const strength = power * (0.06 + 0.3 * Daylight.light.dark); // its light on the wall around it
    const cx = x + width / 2, cy = y + height / 2, far = width * 1.15;
    const light = g.createRadialGradient(cx, cy, width * 0.3, cx, cy, far);
    light.addColorStop(0, `rgba(${glow}, ${strength})`);
    light.addColorStop(1, `rgba(${glow}, 0)`);
    g.save();
    g.globalCompositeOperation = 'screen';
    g.beginPath();
    g.rect(cx - far, cy - far, 2 * far, 2 * far);
    g.rect(x, y, width, height); // but not on the picture itself
    g.clip('evenodd');
    g.fillStyle = light;
    g.fillRect(cx - far, cy - far, 2 * far, 2 * far);
    g.restore();
  }

  return {
    touch, step, draw, follow,
    get rains() { return channel === 'rain'; }
  };
})();
