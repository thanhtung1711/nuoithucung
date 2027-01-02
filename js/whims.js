// What the pet gets up to by itself while nobody asks for anything: small acts from WHIMS,
// picked by its character in NATURES, then a nap, then all over again. game.js says when it is free and where it may go.
const Whims = (() => {
  const nature = () => NATURES[Pet.kindName];
  let time = 0;
  let act = null;         // { name, at, turn, side }: the latest act, kept so that its pose can fade out
  let busy = false;       // the act is going on
  let power = 0;          // how much of its pose shows, 0 to 1
  let hop = 0;
  let setOff = 0;         // when it left for the spot
  let there = true;       // reached the spot of the act, if it has one
  let spin = 0;           // how far it has turned on the spot
  let nextAt = FIRST_WHIM, acts = 0, napUntil = 0;
  let butterfly = null;   // x, y = spot on the ground in pixels, h = height above it in dog units

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const between = ([from, to]) => from + Math.random() * (to - from);
  // Eased 0 to 1 between two moments of the act
  function share(from, to) {
    const k = clamp(((time - act.at) / WHIMS[act.name].time - from) / (to - from), 0, 1);
    return k * k * (3 - 2 * k);
  }
  // Up and down again between two moments of the act, 0 to 1 to 0
  function leap(from, to) {
    const k = clamp(((time - act.at) / WHIMS[act.name].time - from) / (to - from), 0, 1);
    return Math.sin(Math.PI * k);
  }
  const turning = () => busy && act.name === 'tail' && share(0.12, 0.86) % 1 > 0;
  const chasing = () => busy && butterfly && act.name === 'butterfly' && share(0.18, 0.19) > 0 && share(0.8, 0.81) < 1;

  function start(name) {
    act = { name, at: time, side: Math.random() < 0.5 ? -1 : 1 };
    busy = true;
    there = !WHIMS[name].spot;
    setOff = time;
    if (name === 'butterfly') butterfly = null; // step() lets a new one in
  }

  function stop() {
    busy = false;
    if (butterfly) butterfly.leaving = true;
    nextAt = time + between(nature().gap);
  }

  function choose(cheerful, outdoors) {
    const wet = Rain.on && outdoors;
    const names = Object.keys(WHIMS).filter(name => {
      const w = WHIMS[name];
      return (!act || name !== act.name) && (cheerful || w.calm) && !(outdoors ? w.indoors : w.outdoors)
        && !(w.rain && !wet) && !(w.dry && wet) && !(w.evening && Room.warmth < 0.3);
    });
    const weights = names.map(name => (nature().likes[name] ?? (WHIMS[name].own ? 0 : 1))
      * (name === 'shelter' ? 12 : name === 'sill' && Rain.on ? 2.5 : 1)); // rain is worth watching
    let pick = Math.random() * weights.reduce((sum, w) => sum + w, 0);
    start(names.find((name, i) => (pick -= weights[i]) < 0) || 'stretch');
  }

  // free = nothing else to do, idle = seconds without moving,
  // away = dog units to the spot of the act, near = right under the butterfly, area = { left, right, top, bottom, scale } for the butterfly
  function step(dt, now, { free, idle, cheerful, outdoors, away = 0, near, area }) {
    time = now;
    if (!free) {
      if (busy) stop();
      napUntil = acts = 0;
      nextAt = Math.max(nextAt, time + FIRST_WHIM);
    } else if (busy && !there) {
      act.at = time; // the act starts on arrival
      if (away < 5) there = true;
      else if (time - setOff > 9) stop(); // something is in the way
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
      if (acts >= nature().acts) napUntil = time + nature().nap;
      else choose(cheerful, outdoors);
    }
    power += ((busy && there ? 1 : 0) - power) * (1 - Math.exp(-9 * dt));
    hop += ((near && chasing() ? 1 : 0) - hop) * (1 - Math.exp(-8 * dt));
    if (busy && act.name === 'tail') spin = act.side * 4 * Math.PI * share(0.12, 0.86);
    else if (busy && act.name === 'binky') spin = 0.55 * (leap(0.1, 0.45) - leap(0.5, 0.85)) * act.side;
    else spin = Math.atan2(Math.sin(spin), Math.cos(spin)) * Math.exp(-9 * dt); // called away halfway: turns back the short way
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
    } else if (act.name === 'tail') { // round and round after its own tail
      const on = share(0.04, 0.16) * (1 - share(0.82, 0.96)) * power;
      p.headYaw += 0.75 * act.side * on;
      p.headY -= 7 * on;
      p.tailSide -= 0.8 * act.side * on;
      p.mouth = Math.max(p.mouth, 0.45 * on);
      p.tongue = Math.max(p.tongue, 0.6 * on);
    } else if (act.name === 'wiggle') { // shakes its behind and looks over its shoulder
      const on = share(0.22, 0.34) * (1 - share(0.84, 0.97)) * power, beat = Math.sin(time * 13) * on;
      p.pelvisX += 4.5 * beat;
      p.pelvisY += 2 * on;
      p.chestY -= 5 * on;
      p.headY -= 4 * on;
      p.headYaw -= 0.85 * (Math.sin(yaw) < 0 ? -1 : 1) * on;
      p.tailSide += 1.1 * beat;
    } else if (act.name === 'howl') { // twice, without a sound
      const call = Math.max(share(0.12, 0.24) * (1 - share(0.42, 0.52)), share(0.54, 0.64) * (1 - share(0.84, 0.96))) * power;
      p.headPitch += 0.8 * call;
      p.headY += 3 * call;
      p.ear += 0.35 * call;
      p.mouth = p.mouth * (1 - call) + (0.5 + 0.08 * Math.sin(time * 9)) * call;
      p.tongue *= 1 - call;
      p.eye *= 1 - 0.95 * call;
    } else if (act.name === 'prance') { // high steps on the spot, chin up
      const on = share(0.06, 0.18) * (1 - share(0.84, 0.97)) * power, beat = Math.sin(time * 6);
      for (const [leg, lift] of [['fl', beat], ['fr', -beat], ['br', beat], ['bl', -beat]]) {
        const up = Math.max(0, lift) * on;
        p[leg + 'Y'] += (leg[0] === 'f' ? 20 : 7) * up;
        p[leg + 'Z'] += (leg[0] === 'f' ? 9 : 1) * up;
      }
      p.chestY += 1.5 * Math.abs(beat) * on;
      p.headY += 3 * on;
      p.headPitch += 0.2 * on;
      p.headRoll += 0.07 * beat * on;
      p.tailLift += 0.2 * on;
    } else if (act.name === 'groom') { // wipes its face with a front paw
      const on = share(0.06, 0.2) * (1 - share(0.86, 0.98)) * power, beat = Math.sin(time * 7) * on, leg = 'f' + side;
      p[leg + 'Y'] += 34 * on + 4 * beat;
      p[leg + 'Z'] += 17 * on;
      p[leg + 'X'] += out * 3 * on;
      p.headY += (-5 - 1.5 * Math.sin(time * 7)) * on;
      p.headPitch -= 0.12 * on;
      p.headRoll -= 0.16 * out * on;
      p.eye *= 1 - 0.9 * on;
    } else if (act.name === 'binky') { // two twisting jumps
      const up = Math.max(leap(0.1, 0.45), leap(0.5, 0.85)) * power;
      p.lift = 24 * up;
      for (const leg of ['bl', 'br']) {
        p[leg + 'Z'] -= 8 * up;
        p[leg + 'Y'] += 5 * up;
      }
      for (const leg of ['fl', 'fr']) p[leg + 'Y'] += 6 * up;
      p.headRoll += 0.2 * act.side * up;
      p.ear += 0.4 * up;
    } else if (act.name === 'sill') { // looks out, now and then tilts its head
      p.headPitch += (0.3 + 0.06 * Math.sin(time * 0.9)) * power;
      p.headRoll += 0.22 * Math.sin(time * 0.7) ** 3 * power;
      p.headYaw += 0.3 * Math.sin(time * 0.45) * power;
      p.tailSide = p.tailSide * (1 - power) + 0.5 * Math.sin(time * 1.6) * power;
      p.mouth *= 1 - power;
      p.tongue *= 1 - power;
    } else if (act.name === 'rug') { // curled up, half awake
      p.zzz *= 1 - power;
      p.eye += ((Math.sin(time * 0.8) > 0.2 ? 0.55 : 0.05) - p.eye) * power;
      p.headYaw += 0.35 * power;
      p.headRoll += 0.08 * Math.sin(time * 0.8) * power;
      p.tailSide += 0.25 * Math.sin(time * 1.2) * power;
    } else if (act.name === 'lamp') { // warms itself with closed eyes
      p.headPitch += 0.16 * power;
      p.headY -= 1.5 * power;
      p.eye *= 1 - (Math.sin(time * 0.7) > -0.5 ? 0.95 : 0.3) * power;
      p.mouth *= 1 - power;
      p.tongue *= 1 - power;
    } else if (act.name === 'shelter') { // watches the rain from under the umbrella
      p.headPitch += (0.18 + 0.12 * Math.sin(time * 0.6)) * power;
      p.headYaw += 0.35 * Math.sin(time * 0.4) * power;
      p.tongue *= 1 - power;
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
    get from() { return !busy ? null : there ? WHIMS[act.name].from : 'stand'; },
    get turn() { return busy && there ? WHIMS[act.name].turn : 0; },
    get spot() { return (busy && WHIMS[act.name].spot) || null; }, // where it wants to be
    get spin() { return spin; },
    get turning() { return Boolean(turning()); },
    get napping() { return napUntil > 0; },
    get butterfly() { return butterfly; },
    get chasing() { return Boolean(chasing()); }
  };
})();
