// Every sound except the bark is made here from noise and simple tones, so there
// are no files to load. Browsers only allow sound after a click, tap or key press.
const Sound = (() => {
  const KEY = 'nuoithucung.muted';
  const VOLUME = 1.6; // of everything but the bark
  const Context = window.AudioContext || window.webkitAudioContext;
  const barkFile = new Audio(DOG_CLIPS.bark.sound);
  barkFile.preload = 'auto';

  let audio = null, out = null, noise = null;
  let muted = false;
  const loops = {};
  try { muted = localStorage.getItem(KEY) === '1'; } catch { /* storage blocked */ }
  barkFile.muted = muted;

  function wake(e) {
    // A finger only counts as a gesture once it is lifted
    if (!Context || (e.type === 'pointerdown' && e.pointerType !== 'mouse')) return;
    if (!audio) {
      audio = new Context();
      out = audio.createGain();
      out.gain.value = muted ? 0 : VOLUME;
      out.connect(audio.destination);
      noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (audio.state !== 'running' && !document.hidden) audio.resume().catch(() => {});
  }
  for (const type of ['pointerdown', 'pointerup', 'click', 'keydown']) window.addEventListener(type, wake, true);
  document.addEventListener('visibilitychange', () => {
    if (!audio) return;
    if (document.hidden) audio.suspend().catch(() => {});
    else audio.resume().catch(() => {});
  });

  const ready = () => audio && audio.state === 'running' && !muted;

  function filter(type, frequency, q, to) {
    const f = audio.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = q;
    f.connect(to);
    return f;
  }

  function noiseSource(to) {
    const source = audio.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    source.connect(to);
    return source;
  }

  // One short burst of filtered noise.
  function puff(delay, length, volume, frequency, q, attack = 0.004) {
    const at = audio.currentTime + delay;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0005, at + length);
    gain.connect(out);
    const source = noiseSource(filter('bandpass', frequency, q, gain));
    source.start(at, Math.random() * 1.9);
    source.stop(at + length + 0.02);
  }

  // A tone that glides through [seconds, frequency] points
  function voice(delay, length, points, type, volume, dullness) {
    const at = audio.currentTime + delay;
    const tone = audio.createOscillator(), gain = audio.createGain();
    tone.type = type;
    tone.frequency.setValueAtTime(points[0][1], at);
    for (const [t, frequency] of points.slice(1)) tone.frequency.linearRampToValueAtTime(frequency, at + t);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + length * 0.2);
    gain.gain.linearRampToValueAtTime(0, at + length);
    tone.connect(filter('lowpass', dullness, 1, gain));
    gain.connect(out);
    tone.start(at);
    tone.stop(at + length + 0.02);
  }

  const once = {
    chew() {
      for (let i = 0; i < 4; i++) puff(i * 0.022 + Math.random() * 0.015, 0.05, 0.5, 1100 + Math.random() * 1500, 1.5);
    },
    scrub() {
      puff(0, 0.13, 0.16, 2600 + Math.random() * 1200, 1, 0.04);
    },
    shake() {
      for (let i = 0; i < 9; i++) puff(i * 0.085, 0.08, 0.32 * Math.sin(Math.PI * (i + 1) / 10), 900 + (i % 2) * 500, 0.8, 0.02);
    },
    bounce(strength) {
      const at = audio.currentTime;
      const tone = audio.createOscillator(), gain = audio.createGain();
      tone.frequency.setValueAtTime(330, at);
      tone.frequency.exponentialRampToValueAtTime(150, at + 0.1);
      gain.gain.setValueAtTime(0.28 * strength, at);
      gain.gain.exponentialRampToValueAtTime(0.0005, at + 0.14);
      tone.connect(gain);
      gain.connect(out);
      tone.start(at);
      tone.stop(at + 0.16);
      puff(0, 0.03, 0.3 * strength, 1400, 1);
    },
    // Two calls, timed like the barks
    meow() {
      for (const delay of [0.12, 0.67]) voice(delay, 0.42, [[0, 520], [0.12, 880], [0.42, 480]], 'sawtooth', 0.2, 1500);
    },
    squeak() {
      for (const delay of [0.2, 0.75]) voice(delay, 0.16, [[0, 1500], [0.06, 2300], [0.16, 1700]], 'sine', 0.13, 5000);
    },
    beat() {
      voice(0, 0.12, [[0, 95], [0.12, 55]], 'sine', 0.5, 400);
      voice(0.2, 0.12, [[0, 80], [0.12, 45]], 'sine', 0.4, 400);
    },
    sneeze() {
      puff(0, 0.3, 0.5, 2300, 0.7, 0.02);
    },
    growl() {
      for (let i = 0; i < 9; i++) puff(i * 0.045, 0.05, 0.42, 240 + (i % 3) * 30, 2.5);
    },
    click() {
      puff(0, 0.025, 0.3, 2400, 2);
    },
    thud() { // a door falling shut, softly
      voice(0, 0.16, [[0, 120], [0.16, 60]], 'sine', 0.4, 400);
      puff(0, 0.07, 0.25, 420, 1);
    },
    drop() { // on the window
      puff(0, 0.035, 0.03 + Math.random() * 0.05, 1800 + Math.random() * 2600, 4);
    },
    // The fire and the aquarium on the television. Only short sounds: noise that goes on sounds like wind.
    crackle() { // a few dry ticks
      for (let i = 0, n = 1 + Math.random() * 4; i < n; i++) puff(i * 0.03 + Math.random() * 0.03, 0.012 + Math.random() * 0.016, 0.08 + Math.random() * 0.2, 2200 + Math.random() * 3200, 1.5, 0.001);
    },
    pop() { // a knot in the wood
      puff(0, 0.05, 0.5, 750 + Math.random() * 500, 1.5, 0.001);
      puff(0.012, 0.02, 0.3, 3200, 1, 0.001);
    },
    bubble() { // a few in a row, each a little higher
      const low = 300 + Math.random() * 220;
      for (let i = 0, n = 2 + Math.random() * 4; i < n; i++) {
        const from = low * (1 + i * 0.13);
        voice(i * 0.1 + Math.random() * 0.04, 0.07, [[0, from], [0.07, from * 1.8]], 'sine', 0.07, 2500);
      }
    },
    whoosh() {
      puff(0, 0.35, 0.3, 1300, 0.8, 0.15);
    },
    dizzy() { // a wobbling tone sliding down
      const at = audio.currentTime;
      const tone = audio.createOscillator(), gain = audio.createGain();
      const wobble = audio.createOscillator(), depth = audio.createGain();
      tone.frequency.setValueAtTime(760, at);
      tone.frequency.exponentialRampToValueAtTime(230, at + 1.5);
      wobble.frequency.value = 7;
      depth.gain.value = 45;
      wobble.connect(depth);
      depth.connect(tone.frequency);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.13, at + 0.05);
      gain.gain.linearRampToValueAtTime(0, at + 1.55);
      tone.connect(gain);
      gain.connect(out);
      for (const node of [tone, wobble]) {
        node.start(at);
        node.stop(at + 1.6);
      }
    },
    ding() {
      [660, 990].forEach((frequency, i) => {
        const at = audio.currentTime + i * 0.11;
        const tone = audio.createOscillator(), gain = audio.createGain();
        tone.type = 'triangle';
        tone.frequency.value = frequency;
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(0.16, at + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0005, at + 0.45);
        tone.connect(gain);
        gain.connect(out);
        tone.start(at);
        tone.stop(at + 0.5);
      });
    },
    snore() { // rattling breath in, soft breath out
      const at = audio.currentTime;
      const gain = audio.createGain();
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.5, at + 0.6);
      gain.gain.linearRampToValueAtTime(0, at + 1);
      gain.connect(out);
      const flutter = audio.createGain(), rattle = audio.createOscillator(), depth = audio.createGain();
      flutter.gain.value = 0.5;
      rattle.frequency.value = 27;
      depth.gain.value = 0.5;
      rattle.connect(depth);
      depth.connect(flutter.gain);
      flutter.connect(gain);
      const source = noiseSource(filter('bandpass', 380, 2, flutter));
      for (const node of [source, rattle]) {
        node.start(at);
        node.stop(at + 1.05);
      }
      puff(1.3, 0.9, 0.08, 900, 0.7, 0.3);
    }
  };

  // Sounds that go on for as long as they are wanted.
  const lasting = {
    water(gain) {
      noiseSource(filter('highpass', 1100, 0.5, filter('lowpass', 6500, 0.5, gain))).start();
      return 0.09;
    },
    rain(gain) { // a soft hiss over a low murmur
      const hiss = audio.createGain();
      hiss.gain.value = 0.3;
      hiss.connect(gain);
      noiseSource(filter('highpass', 900, 0.4, filter('lowpass', 4200, 0.4, hiss))).start();
      noiseSource(filter('lowpass', 420, 0.3, gain)).start(0, 1);
      return 0.13;
    },
    waves(gain) { // swells and draws back, never quite silent
      const swell = audio.createGain(), slow = audio.createOscillator(), depth = audio.createGain();
      swell.gain.value = 0.55;
      slow.frequency.value = 0.111; // as often as the water runs up the sand (beach.js)
      depth.gain.value = 0.4;
      slow.connect(depth);
      depth.connect(swell.gain);
      swell.connect(gain);
      noiseSource(filter('lowpass', 620, 0.3, swell)).start();
      noiseSource(filter('bandpass', 2100, 0.4, filter('lowpass', 3600, 0.3, swell))).start(0, 1);
      slow.start();
      return 0.15;
    },
    dryer(gain) {
      noiseSource(filter('bandpass', 850, 0.6, gain)).start();
      const motor = audio.createOscillator(), level = audio.createGain();
      motor.type = 'sawtooth';
      motor.frequency.value = 176;
      level.gain.value = 0.12;
      motor.connect(filter('lowpass', 700, 0.7, level));
      level.connect(gain);
      motor.start();
      return 0.16;
    }
  };

  function play(name, strength = 1) {
    if (ready()) once[name](strength);
  }

  // fade = seconds or so to come and go
  function hold(name, on, fade = 0.08) {
    if (!audio) return;
    let l = loops[name];
    if (!l) {
      if (!on) return;
      const gain = audio.createGain();
      gain.gain.value = 0;
      gain.connect(out);
      l = loops[name] = { gain, volume: lasting[name](gain), on: false };
    }
    if (l.on === on) return;
    l.on = on;
    l.gain.gain.setTargetAtTime(on ? l.volume : 0, audio.currentTime, fade);
  }

  function bark() {
    barkFile.currentTime = 0;
    barkFile.play().catch(() => {}); // sound blocked or missing: bark silently
  }

  return {
    play, hold, bark,
    get muted() { return muted; },
    set muted(value) {
      muted = value;
      barkFile.muted = value;
      if (audio) out.gain.setTargetAtTime(value ? 0 : VOLUME, audio.currentTime, 0.02);
      try { localStorage.setItem(KEY, value ? '1' : '0'); } catch { /* storage blocked */ }
    }
  };
})();
