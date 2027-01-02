// Soft light around the pet: petals by day, fireflies at night, a ring and sparkles when it is stroked
// or has grown, and where the light comes from for its shadow. Drawn in the yard; the ring and sparkles everywhere.
const Effects = (() => {
  const dice = n => { const v = Math.sin(n * 127.1 + 31.7) * 43758.5; return v - Math.floor(v); };
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let sparks = [];      // { x, y, side, size, born }
  let grewAt = -100;    // when it last grew up
  let sparkAt = 0;
  let trail = [];       // where it was during the jump
  const rain = () => (typeof Rain === 'undefined' ? 0 : Rain.level);

  // One soft dot, painted once and then copied
  const glow = document.createElement('canvas');
  glow.width = glow.height = 64;
  {
    const g = glow.getContext('2d'), fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [at, alpha] of [[0, 1], [0.12, 0.9], [0.3, 0.3], [1, 0]]) fade.addColorStop(at, `rgba(${EFFECTS.firefly}, ${alpha})`);
    g.fillStyle = fade;
    g.fillRect(0, 0, 64, 64);
  }

  function petal(ctx, x, y, size, turn, flip, fill) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.scale(size, size * (0.35 + 0.65 * Math.abs(flip))); // tumbles in the air
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-1, 0);
    ctx.bezierCurveTo(-0.5, -0.9, 0.7, -0.8, 1, -0.15);
    ctx.lineTo(0.8, 0);
    ctx.lineTo(1, 0.15);
    ctx.bezierCurveTo(0.7, 0.8, -0.5, 0.9, -1, 0);
    ctx.fill();
    ctx.restore();
  }

  // front = what floats nearer to the viewer than the pet, otherwise what is behind it
  function drawAir(ctx, { width, height, scale, horizon }, petY, front, time) {
    if (still.matches) return;
    const { dark } = Daylight.light, dry = 1 - rain(), more = Math.min(1.6, Math.max(0.6, width / 900));
    const ground = depth => horizon + 20 * scale + depth * (height - horizon - 20 * scale);
    const day = (1 - dark) * dry, night = Math.max(0, dark * 1.4 - 0.4) * dry;
    if (day > 0.01) {
      for (let i = 0; i < Math.round(EFFECTS.petals * more); i++) {
        const beat = time / (EFFECTS.fall * (0.8 + 0.5 * dice(i))) + dice(i + 50), turn = Math.floor(beat), age = beat - turn;
        const seed = i * 31 + turn * 7, depth = dice(seed + 1), floor = ground(depth);
        if ((floor > petY) !== front) continue;
        const down = Math.min(1, age / 0.8), lying = age > 0.8; // falls, then lies there and fades
        const sway = Math.sin(down * 11 + i) * 14 * (1 - down * 0.5);
        const x = dice(seed + 2) * (width + 80) - 60 + (70 * down + sway) * scale, size = (2.6 + 2.2 * depth) * scale;
        ctx.globalAlpha = day * 0.9 * Math.min(1, age * 8) * (lying ? (1 - age) / 0.2 : 1);
        petal(ctx, x, floor - 210 * scale * (1 - down), size, 0.6 * Math.sin(down * 8 + i) + i, lying ? 0.1 : Math.cos(down * 14 + i),
          Daylight.tint(EFFECTS.petalColors[i % EFFECTS.petalColors.length]));
      }
    }
    if (night > 0.01) {
      for (let i = 0; i < Math.round(EFFECTS.fireflies * more); i++) {
        const depth = dice(i + 200), floor = ground(depth);
        if ((floor > petY) !== front) continue;
        const t = time * (0.16 + 0.12 * dice(i + 220)) + 50 * dice(i + 240);
        const x = dice(i + 260) * width + (46 * Math.sin(t * 2.1) + 24 * Math.sin(t * 4.7 + i)) * scale;
        const y = floor - (26 + 30 * dice(i + 280) + 15 * Math.sin(t * 3.3 + i)) * scale;
        const lit = Math.max(0, Math.sin(time * (0.7 + 0.5 * dice(i + 300)) + i * 2.4)) ** 1.5; // glows up and goes out again
        const size = (17 + 13 * depth) * scale * (0.7 + 0.3 * lit);
        ctx.globalAlpha = night * lit;
        ctx.drawImage(glow, x - size / 2, y - size / 2, size, size);
      }
    }
    ctx.globalAlpha = 1;
  }

  // On the ground under the pet. strength = how much it enjoys being stroked, 0 to 1
  function drawRing(ctx, x, y, size, strength, time) {
    const ring = (r, alpha, width) => {
      ctx.globalAlpha = alpha;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
    };
    const age = (time - grewAt) / EFFECTS.growTime, grew = age < 1 ? 1 - age : 0;
    const on = Math.min(1, Math.max(0, strength, grew * 1.5));
    if (on < 0.01) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.strokeStyle = `rgb(${EFFECTS.ring})`;
    const r = 46 + 1.5 * Math.sin(time * 2.4);
    ctx.save();
    ctx.scale(1, 0.36);
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.35);
    for (const [at, alpha] of [[0, 0.55], [0.6, 0.4], [1, 0]]) light.addColorStop(at, `rgba(${EFFECTS.ring}, ${alpha * on})`);
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ring(r, 0.3 * on, 4);
    ring(r, 0.85 * on, 1.3);
    if (grew && !still.matches) for (const late of [0, 0.16, 0.32]) { // waves running outwards
      const k = (age - late) / 0.6;
      if (k > 0 && k < 1) ring(r + 75 * k, 0.8 * (1 - k), 2.2);
    }
    ctx.restore();
  }

  function addSpark(time, spread) {
    const side = Math.random() * 2 - 1;
    sparks.push({ side: side * spread, up: Math.random() * 30, size: 2.2 + Math.random() * 2.6, born: time });
  }

  // Sparkles rising around the pet, in front of it
  function drawSparks(ctx, x, y, size, strength, time) {
    sparks = sparks.filter(s => time - s.born < EFFECTS.sparkTime);
    if (still.matches) return;
    if (strength > 0.5 && time > sparkAt) {
      sparkAt = time + 0.13;
      addSpark(time, 46);
    }
    ctx.fillStyle = `rgb(${EFFECTS.spark})`;
    for (const s of sparks) {
      const age = (time - s.born) / EFFECTS.sparkTime, r = s.size * Math.sin(Math.PI * age) * size;
      if (r <= 0) continue;
      const cx = x + (s.side + 3 * Math.sin(age * 6 + s.size * 9)) * size, cy = y - (s.up + 52 * age) * size;
      ctx.globalAlpha = 0.95;
      star(ctx, cx, cy, r);
    }
    ctx.globalAlpha = 1;
  }

  function star(ctx, x, y, r) {
    ctx.beginPath(); // four points
    ctx.moveTo(x, y - r);
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) ctx.quadraticCurveTo(x, y, x + dx * r, y + dy * r);
    ctx.fill();
  }

  // A little something for each trick. t = how far along it is, 0 to 1; pet = { x, y, size, side, lift };
  // front = what goes before the pet, otherwise what goes behind it
  function drawTrick(ctx, name, t, { x, y, size, side, lift, indoors }, front, time) {
    if (still.matches) return;
    const during = (from, to) => Math.min(1, Math.max(0, (t - from) / (to - from)));
    const bump = (from, to) => Math.sin(Math.PI * during(from, to)); // there and gone again
    ctx.save();
    if (name === 'spin') {            // leaves whirl around it
      const on = bump(0.05, 1);
      for (let i = 0; i < 14; i++) {
        const turn = i * 2.4 + during(0, 1) * 15, near = Math.sin(turn);
        if ((near > 0) !== front) continue;
        const r = (34 + 20 * dice(i)) * (0.6 + 0.4 * on);
        ctx.globalAlpha = on;
        petal(ctx, x + Math.cos(turn) * r * size, y - (6 + 62 * dice(i + 9) * on - near * r * 0.33) * size, 5.6 * size, turn * 1.6, Math.cos(turn * 2 + i), Daylight.tint(EFFECTS.leafColors[i % 4]));
      }
    } else if (name === 'hoop') {     // a ribbon of light along the jump
      if (!front) {
        if (t < 0.1) trail = [];
        trail.push({ x, y: y - (32 + lift) * size, at: time });
        trail = trail.filter(p => time - p.at < 0.55);
        ctx.lineCap = 'round';
        for (const [wide, rgb] of [[26, EFFECTS.ring], [9, EFFECTS.spark]]) for (let i = 1; i < trail.length; i++) {
          const fresh = 1 - (time - trail[i].at) / 0.55;
          if (Math.abs(trail[i].x - trail[i - 1].x) < 0.3) continue;
          ctx.strokeStyle = `rgba(${rgb}, ${0.7 * fresh})`;
          ctx.lineWidth = wide * fresh * size;
          ctx.lineCap = 'butt';
          ctx.beginPath();
          ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
          ctx.lineTo(trail[i].x, trail[i].y);
          ctx.stroke();
        }
      }
    } else if (name === 'paw') {      // a flash where the paw meets the hand
      if (front) {
        ctx.fillStyle = `rgb(${EFFECTS.spark})`;
        for (let i = 0; i < 6; i++) {
          const k = during(0.26, 0.62), angle = i * 1.047 + 0.3, r = (10 + 20 * k) * size;
          star(ctx, x + side * 20 * size + Math.cos(angle) * r, y - 34 * size + Math.sin(angle) * r, 6 * bump(0.26, 0.62) * size);
        }
      }
    } else if (name === 'roll') {     // blades of grass, or fluff indoors, fly up
      if (front) for (let i = 0; i < 12; i++) {
        const k = during(0.3 + 0.035 * i, 0.62 + 0.035 * i);
        if (k <= 0 || k >= 1) continue;
        ctx.globalAlpha = 1 - k;
        petal(ctx, x + (dice(i) - 0.5) * (60 + 60 * k) * size, y - (4 + (80 * k - 76 * k * k) * (0.5 + 0.6 * dice(i + 5))) * size, 4.8 * size, i + k * 6, 0.6,
          Daylight.tint(indoors ? '#F4E6D6' : i % 2 ? '#5E9E42' : '#D3EE9E'));
      }
    } else if (name === 'up') {       // rays of light behind it
      if (!front) {
        const on = bump(0.1, 0.95);
        ctx.translate(x, y - 48 * size);
        ctx.rotate(time * 0.25);
        const r = 78 * size, light = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
        light.addColorStop(0, `rgba(${EFFECTS.ring}, ${0.75 * on})`);
        light.addColorStop(1, `rgba(${EFFECTS.ring}, 0)`);
        ctx.fillStyle = light;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, r, i * 0.628 - 0.15, i * 0.628 + 0.15);
        }
        ctx.fill();
      }
    } else if (name === 'dead' && front) { // its "ghost" slips out for a moment
      const k = during(0.34, 0.8);
      ctx.globalAlpha = 0.85 * bump(0.34, 0.8);
      ctx.font = `${20 * size}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000';
      ctx.fillText('👻', x + Math.sin(k * 9) * 7 * size, y - (34 + 46 * k) * size);
    }
    ctx.restore();
  }

  // How a shadow falls outside: x, z = how far sideways and towards the viewer per unit of height,
  // strength = 0 to 1. The sun and the moon cross the sky from left to right, behind the yard.
  function shade() {
    const { sun, moon } = Daylight, body = sun || moon;
    if (!body) return null;
    const low = 1 - Math.sin(Math.PI * body.across);
    return {
      x: (0.5 - body.across) * 2 * EFFECTS.shadowLong, z: 0.35 + 0.35 * low,
      strength: Math.min(1, body.height * 1.3) * (sun ? 1 : 0.6) * (1 - rain())
    };
  }

  // The light on the pet itself. lampSide = how far to the right of it the lamp in the room is, -1 to 1
  function light(outside, lampSide) {
    const { sun, moon, light: { dark, glow } } = Daylight, body = sun || moon, T = EFFECTS.tones;
    const warm = outside ? 0 : Room.warmth, wet = outside ? rain() * (1 - dark) : 0;
    const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    const tone = part => mix(mix(mix(mix(T.day[part], T.dusk[part], glow), T.rain[part], wet), T.night[part], dark), T.lamp[part], warm);
    const dim = (rgb, much) => rgb.map(v => v * (1 - much * (outside ? 0 : Room.shade))); // behind drawn curtains
    // Always a little from the front, so that the face is never dark
    const side = outside ? (body ? (body.across - 0.5) * 1.9 * Math.min(1, body.height * 1.3) : 0) : -0.45 + (lampSide * 2 + 0.45) * warm;
    return { from: [side, 0.75, 0.6], bright: dim(tone('bright'), 0.7), shady: dim(tone('shady'), 1), rim: tone('rim') };
  }

  return {
    drawAir, drawRing, drawSparks, drawTrick, shade,
    get still() { return still.matches; }, light,
    grow(time) {
      grewAt = time;
      for (let i = 0; i < 26; i++) addSpark(time + i * 0.03, 60);
    }
  };
})();
