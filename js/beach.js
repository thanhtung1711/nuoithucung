// The beach of the other walk: the sea behind the sand, with the sun or the moon glittering on it.
// Distances along it are in dog units, as in walk.js, which draws the sky and the clouds first.
const Beach = (() => {
  const { between, tint } = Daylight;
  const color = name => between(...['day', 'dusk', 'night'].map(light => BEACH_COLORS[light][name]));

  // trip = how far the pet has walked, row = calls a painter for everything in a sliding row, dice = fixed "random" numbers
  function draw(ctx, { width, height, scale, horizon, top }, time, { trip, row, oval, dice }) {
    const far = horizon * (width <= 480 || height <= 480 ? 0.8 : 0.66); // where the sea meets the sky; the sun stays above it on phones
    const swell = Math.sin(time * 0.7), shore = top - 15 * scale;
    const fade = (y0, y1, from, to) => {
      const b = ctx.createLinearGradient(0, y0, 0, y1);
      b.addColorStop(0, from);
      b.addColorStop(1, to);
      return b;
    };
    // Edge of the water; up = how far it has run up the sand
    const edge = (up, x) => shore + up * scale + (3 * Math.sin((x / scale + trip) * 0.021) + 2 * Math.sin((x / scale + trip) * 0.047 + time * 0.5)) * scale;
    const water = (up, fill) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(0, far);
      for (let x = 0; x < width + 12 * scale; x += 12 * scale) ctx.lineTo(x, edge(up, x));
      ctx.lineTo(width + 12 * scale, far);
      ctx.fill();
    };

    row(620, 0.05, (x, n) => oval(x, far + 6 * scale, (60 + 40 * dice(n)) * scale, (14 + 12 * dice(n + 4)) * scale, color('island')));
    ctx.fillStyle = fade(shore, height, color('sand'), color('sandNear'));
    ctx.fillRect(0, far, width, height - far);
    water(13, color('wet'));            // sand that the last wave left wet
    water(5 + 5 * swell, '#FFFFFF');    // foam, then the sea over it
    water(2.5 + 5 * swell, fade(far, shore, color('sea'), color('seaNear')));
    glitter(ctx, width, scale, far, shore, time);
    ctx.strokeStyle = '#FFFFFF';
    for (let i = 0; i < 4; i++) {       // low waves rolling in
      const t = (time * 0.05 + i / 4) % 1, y = far + (shore - far) * t ** 1.6;
      ctx.globalAlpha = 0.5 * Math.sin(Math.PI * t);
      ctx.lineWidth = (0.6 + 1.6 * t) * scale;
      ctx.beginPath();
      for (let x = (-(trip * 0.3 + i * 57) % 130 - 130) * scale; x < width; x += 130 * scale) {
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 32 * scale, y - 4 * t * scale, x + 70 * scale, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    row(760, 0.12, (x, n) => boat(ctx, x + 200 * scale, far + 9 * scale + Math.sin(time * 1.1 + n) * scale, scale * (0.8 + 0.3 * dice(n + 2)), n));
    row(250, 1, (x, n) => (n % 2 ? palm(ctx, x, top - 3 * scale, scale * (0.9 + 0.3 * dice(n + 7)), time + n) : parasol(ctx, x, top - 3 * scale, scale, n, oval)));
    row(64, 1, (x, n) => {              // small shells and pebbles in the sand
      const y = top + dice(n + 30) * (height - top);
      oval(x, y, (2 + 2 * dice(n + 1)) * scale, (1.2 + dice(n + 1)) * scale, n % 3 ? color('grain') : tint(['#F7C9C0', '#FFF4E4', '#E9B9CF'][Math.floor(dice(n + 8) * 3)]));
    });
  }

  function glitter(ctx, width, scale, far, shore, time) {
    const { sun, moon } = Daylight, body = sun || moon;
    if (!body) return;
    const x = width * (0.14 + 0.58 * body.across); // as in Yard.drawSky
    ctx.fillStyle = sun ? between('#FFF6CC', '#FFC38A', '#FFC38A') : '#FFF6D0';
    for (let i = 0; i < 9; i++) {
      const t = (i + 0.5) / 9, wide = (7 + 15 * t + 5 * Math.sin(time * 1.9 + i * 2.3)) * scale;
      ctx.globalAlpha = Math.min(1, body.height) * (0.35 + 0.25 * Math.sin(time * 2.6 + i * 1.7));
      ctx.beginPath();
      ctx.ellipse(x + Math.sin(time * 1.3 + i * 1.9) * 4 * t * scale, far + (shore - far) * t, wide, (0.8 + 0.9 * t) * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function boat(ctx, x, y, scale, n) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = tint('#FFFFFF');
    ctx.beginPath();
    ctx.moveTo(0, -27);
    ctx.quadraticCurveTo(15, -12, 14, -4);
    ctx.lineTo(0, -4);
    ctx.fill();
    ctx.fillStyle = tint(n % 2 ? '#F08A6C' : '#6FA8D8');
    ctx.beginPath();
    ctx.moveTo(-2, -23);
    ctx.quadraticCurveTo(-10, -12, -10, -4);
    ctx.lineTo(-2, -4);
    ctx.fill();
    ctx.fillStyle = tint('#9A6A45');
    ctx.beginPath();
    ctx.moveTo(-14, -2);
    ctx.lineTo(17, -2);
    ctx.quadraticCurveTo(12, 5, 6, 5);
    ctx.lineTo(-8, 5);
    ctx.fill();
    ctx.restore();
  }

  function palm(ctx, x, y, scale, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.lineCap = 'round';
    ctx.strokeStyle = tint('#B58557');
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(2, -36, 13, -66);
    ctx.stroke();
    ctx.translate(13, -67);
    const sway = 0.05 * Math.sin(time * 0.9);
    for (const [angle, long, fill] of [[-2.9, 36, '#4F9A58'], [-0.2, 36, '#4F9A58'], [-2.3, 34, '#6DB868'], [-0.85, 34, '#6DB868'], [-1.6, 28, '#7FC777'], [2.65, 30, '#5CA860'], [0.45, 30, '#5CA860']]) {
      ctx.save();
      ctx.rotate(angle + sway);
      const bend = Math.cos(angle) < 0 ? -9 : 9; // the tips hang down
      ctx.fillStyle = tint(fill);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(long * 0.5, -8 + bend * 0.2, long, bend);
      ctx.quadraticCurveTo(long * 0.5, 6 + bend * 0.2, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = tint('#8A5A38');
    for (const [dx, dy] of [[-3, 3], [3, 4]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function parasol(ctx, x, y, scale, n, oval) {
    oval(x + 20 * scale, y + 1 * scale, 24 * scale, 4 * scale, tint(n % 4 ? '#8CC7D9' : '#F2A79A')); // towel
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(0.12);
    ctx.fillStyle = tint('#FFFFFF');
    ctx.fillRect(-1.3, -52, 2.6, 52);
    const cloth = n % 4 ? ['#F2785C', '#FFF3E2'] : ['#4FA3C7', '#FFF3E2'];
    for (let i = 0; i < 6; i++) {
      const from = -32 + i * 64 / 6, to = from + 64 / 6;
      ctx.fillStyle = tint(cloth[i % 2]);
      ctx.beginPath();
      ctx.moveTo(0, -62);
      ctx.quadraticCurveTo(from * 0.85, -58, from, -40);
      ctx.quadraticCurveTo((from + to) / 2, -36, to, -40);
      ctx.quadraticCurveTo(to * 0.85, -58, 0, -62);
      ctx.fill();
    }
    ctx.restore();
  }

  return { draw };
})();
