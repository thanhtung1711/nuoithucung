// What the pet gets up to by itself while nobody asks for anything: small acts from WHIMS,
// then a nap, then all over again. game.js says when it is free and where it may go.
const Whims = (() => {
  const W = WHIM_TIMES;
  let time = 0;
  let act = null;         // { name, at, turn, side }: the latest act, kept so that its pose can fade out
  let busy = false;       // the act is going on
  let power = 0;          // how much of its pose shows, 0 to 1
  let hop = 0;
  let nextAt = W.first, acts = 0, napUntil = 0;
  let butterfly = null;   // x, y = spot on the ground in pixels, h = height above it in dog units

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const between = ([from, to]) => from + Math.random() * (to - from);
  // Eased 0 to 1 between two moments of the act
  function share(from, to) {
    const k = clamp(((time - act.at) / WHIMS[act.name].time - from) / (to - from), 0, 1);
    return k * k * (3 - 2 * k);
  }
  const chasing = () => busy && butterfly && act.name === 'butterfly' && share(0.18, 0.19) > 0 && share(0.8, 0.81) < 1;

  function start(name) {
    act = { name, at: time, side: Math.random() < 0.5 ? -1 : 1 };
    busy = true;
    if (name === 'butterfly') butterfly = null; // step() lets a new one in
  }

  function stop() {
    busy = false;
    if (butterfly) butterfly.leaving = true;
    nextAt = time + between(W.gap);
  }

  function choose(cheerful, outdoors) {
    const names = Object.keys(WHIMS).filter(name =>
      (!act || name !== act.name) && (cheerful || WHIMS[name].calm) && (outdoors || !WHIMS[name].outdoors));
    start(names[Math.floor(Math.random() * names.length)]);
  }

  // free = nothing else to do, idle = seconds without moving,
  // near = right under the butterfly, area = { left, right, top, bottom, scale } for the butterfly
  function step(dt, now, { free, idle, cheerful, outdoors, near, area }) {
    time = now;
    if (!free) {
      if (busy) stop();
      napUntil = acts = 0;
      nextAt = Math.max(nextAt, time + W.first);
    } else if (busy) {
      if (time - act.at > WHIMS[act.name].time) {
        stop();
        acts++;
      }
    } else if (napUntil) {
      if (time > napUntil) { // wakes up and stretches
        napUntil = acts = 0;
        start('stretch');
      }
    } else if (idle > 2.5 && time > nextAt) {
      if (acts >= W.actsBeforeNap) napUntil = time + W.nap;
      else choose(cheerful, outdoors);
    }
    power += ((busy ? 1 : 0) - power) * (1 - Math.exp(-9 * dt));
    hop += ((near && chasing() ? 1 : 0) - hop) * (1 - Math.exp(-8 * dt));
    if (busy && act.name === 'butterfly' && !butterfly) {
      butterfly = { x: act.side < 0 ? area.left - 60 * area.scale : area.right + 60 * area.scale, y: area.top, h: 130, side: act.side, leaving: false };
    }
    if (butterfly) fly(dt, area);
  }

  function fly(dt, { left, right, top, bottom, scale }) {
    const b = butterfly, t = time - act.at;
    if (busy && share(0.8, 0.81) === 1) b.leaving = true;
    const reach = Math.min((right - left) * 0.34, 190 * scale);
    const to = b.leaving
      ? { x: b.x - b.side * 200 * scale, y: b.y, h: b.h + 170 }
      : { x: (left + right) / 2 + reach * Math.sin(t * 0.75 + b.side), y: top + (bottom - top) * (0.45 + 0.35 * Math.sin(t * 0.9)), h: 72 + 12 * Math.sin(t * 2.3) };
    const k = 1 - Math.exp(-(b.leaving ? 1 : 1.8) * dt);
    for (const key of ['x', 'y', 'h']) b[key] += (to[key] - b[key]) * k;
    if (b.leaving && b.y - b.h * scale < -80 * scale) butterfly = null;
  }

  // Changes the pose the pet has anyway. yaw = which way it faces
  function pose(p, yaw) {
    if (!act || power < 0.01) return;
    const side = Math.sin(yaw) < 0 ? 'l' : 'r', out = side === 'l' ? 1 : -1; // the side nearest to the viewer
    if (act.name === 'stretch') { // front down and long, a yawn, then up again
      const on = share(0.06, 0.3) * (1 - share(0.74, 0.96)) * power;
      const yawn = share(0.3, 0.45) * (1 - share(0.62, 0.74)) * power;
      p.chestY -= 14 * on;
      p.chestZ -= 1 * on;
      p.headY += (-24 + 8 * yawn) * on;
      p.headZ += 3 * on;
      p.headPitch += 0.1 * on + 0.35 * yawn;
      p.pelvisY += 4 * on;
      p.pelvisZ -= 4 * on;
      p.flZ += 17 * on;
      p.frZ += 15 * on;
      p.tailLift += 0.35 * on;
      p.ear += 0.3 * yawn;
      p.mouth = Math.max(p.mouth * (1 - on), yawn);
      p.tongue = Math.max(p.tongue * (1 - on), 0.5 * yawn);
      p.eye *= 1 - 0.95 * Math.max(yawn, 0.4 * on);
    } else if (act.name === 'scratch') { // a hind paw behind the ear, with breaks
      const on = share(0.05, 0.2) * (1 - share(0.84, 1)) * power;
      const beat = Math.sin(time * 34) * (Math.sin(time * 2.6) > -0.6 ? 1 : 0.1) * on;
      const leg = 'b' + side;
      p[leg + 'X'] += 9 * out * on;
      p[leg + 'Y'] += 30 * on + 3.5 * beat;
      p[leg + 'Z'] += 3 * on + 2.5 * beat;
      p.pelvisX -= 3 * out * on;
      p.headRoll -= (0.42 + 0.05 * beat) * out * on;
      p.headYaw += 0.25 * out * on;
      p.headY -= 6 * on;
      p.eye *= 1 - 0.75 * on;
    } else if (act.name === 'roll') { // onto the back, wriggles, and over to the other side
      const on = share(0.14, 0.32), over = share(0.76, 0.92), play = on * (1 - over) * power;
      p.roll = (Math.PI * (on + over) + 0.3 * Math.sin(time * 6) * play) * (busy ? 1 : power);
      ['fl', 'fr', 'bl', 'br'].forEach((leg, i) => {
        p[leg + 'Y'] += 5 * Math.sin(time * 9 + i * 1.7) * play;
        p[leg + 'Z'] += ((i < 2 ? -8 : 3) + 4 * Math.cos(time * 9 + i * 1.7)) * play;
      });
      p.headYaw += 0.3 * Math.sin(time * 4) * play;
      p.tailSide += 0.6 * Math.sin(time * 11) * play;
      p.eye += (1 - p.eye) * power;
      p.zzz *= 1 - power;
      p.mouth = Math.max(p.mouth, 0.5 * play);
      p.tongue = Math.max(p.tongue, 0.8 * play);
    } else { // follows it with its eyes and hops after it
      const jump = Math.max(0, Math.sin(time * 6.5)) * hop * power;
      p.headPitch += 0.28 * power;
      p.lift = 15 * jump;
      for (const leg of ['fl', 'fr']) {
        p[leg + 'Y'] += 7 * jump;
        p[leg + 'Z'] += 4 * jump;
      }
    }
  }

  // emoji(text, x, y, size) comes from the game
  function draw(ctx, scale, emoji) {
    if (!butterfly) return;
    const { x, y, h } = butterfly;
    ctx.save();
    ctx.translate(x, y - h * scale);
    ctx.rotate(0.2 * Math.sin(time * 3));
    ctx.scale(0.35 + 0.65 * Math.abs(Math.sin(time * 11)), 1); // flaps
    emoji('🦋', 0, 0, 25);
    ctx.restore();
  }

  return {
    step, pose, draw, stop, start,
    leave() { // somewhere else now: the butterfly stays behind
      stop();
      butterfly = null;
    },
    get name() { return busy ? act.name : null; },
    get from() { return busy ? WHIMS[act.name].from : null; },
    get turn() { return busy ? WHIMS[act.name].turn : 0; },
    get napping() { return napUntil > 0; },
    get butterfly() { return butterfly; },
    get chasing() { return Boolean(chasing()); }
  };
})();
