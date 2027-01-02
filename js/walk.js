// The walk: a street that slides past while the pet trots along and picks things up.
// Distances are in dog units; draw() gets the screen size and scale from the game.
const Walk = (() => {
  const { tint, light } = Daylight;
  const { day, dusk, night } = YARD_COLORS;
  const color = name => Daylight.between(day[name], dusk[name], night[name]);
  let trip = 0;       // how far the pet has walked
  let items = [];
  let count = 0;
  let beach = false;  // along the sea instead of the street

  const finds = () => (beach ? WALK.beachFinds : WALK.finds);

  function start(toBeach) {
    beach = toBeach;
    trip = count = 0;
    items = [];
    const kinds = Object.keys(finds());
    for (let at = 320; at < WALK.length - 200; at += 170 + Math.random() * 150) {
      items.push({ at, lane: Math.random(), kind: kinds[Math.floor(Math.random() * kinds.length)], taken: 0 });
    }
    items.push({ at: WALK.length, lane: 0.5, kind: 'gift', taken: 0 });
  }

  // way = 1 onwards, -1 back. lane = where the pet walks, 0 (far) to 1 (near). Returns the kinds picked up now.
  function step(distance, way, lane, time) {
    trip = Math.min(WALK.length, Math.max(0, trip + distance));
    const got = items.filter(i => !i.taken && Math.abs(i.at - trip - 25 * way) < 30 && (i.kind === 'gift' || Math.abs(i.lane - lane) < 0.3));
    for (const item of got) item.taken = time;
    count += got.filter(i => i.kind !== 'gift').length;
    return got.map(i => i.kind);
  }

  // Same "random" number for the same place in the street
  const dice = n => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5; return v - Math.floor(v); };

  function draw(ctx, view, time) {
    const { width, height, scale, horizon } = view;
    const oval = (x, y, rx, ry, fill) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    // Calls paint(x, n) for everything on screen in a row that slides at the given speed
    const row = (gap, speed, paint) => {
      const shift = trip * speed;
      for (let n = Math.floor((shift - 150) / gap); (n * gap - shift) * scale < width + 150 * scale; n++) {
        paint((n * gap + dice(n) * gap * 0.4 - shift) * scale, n);
      }
    };
    Yard.drawSky(ctx, time);
    row(260, 0.06, (x, n) => {
      const y = horizon * (0.35 + 0.3 * dice(n + 40));
      for (const [dx, r] of [[-14, 9], [0, 14], [15, 10]]) oval(x + dx * scale, y, r * scale, r * 0.8 * scale, Rain.cloud(0.85 - 0.72 * light.dark));
    });
    if (beach) {
      Beach.draw(ctx, view, time, { trip, row, oval, dice });
      if (typeof Rain !== 'undefined') Rain.drawGround(ctx, view, null, time);
      return;
    }
    row(170, 0.2, (x, n) => oval(x, horizon + 12 * scale, 130 * scale, (40 + 24 * dice(n + 9)) * scale, color('hill')));
    row(120, 0.55, (x, n) => (dice(n + 3) < 0.45 ? house(ctx, x, horizon, scale, n) : tree(ctx, x, horizon, scale, n, oval)));
    ctx.fillStyle = color('grass');
    ctx.fillRect(0, horizon, width, height - horizon);
    ctx.fillStyle = tint('#EAD7AE'); // the path
    ctx.fillRect(0, view.top - 12 * scale, width, view.bottom - view.top + 24 * scale);
    ctx.fillStyle = tint('#D9C294');
    ctx.fillRect(0, view.top - 12 * scale, width, 3 * scale);
    row(70, 1, (x, n) => {
      const far = n % 2 === 0;
      const y = far ? view.top - 20 * scale : view.bottom + 26 * scale;
      for (let k = 0; k < 5; k++) {
        const a = k * 1.257;
        oval(x + Math.cos(a) * 2.6 * scale, y + Math.sin(a) * 2.2 * scale, 2 * scale, 1.8 * scale, tint(day.flowers[Math.abs(n) % day.flowers.length]));
      }
      oval(x, y, 1.7 * scale, 1.5 * scale, color('flowerHeart'));
      oval(x + 30 * scale, (view.top * (1 - dice(n)) + view.bottom * dice(n)), 5 * scale, 2 * scale, tint('#DCC79B')); // pebbles
    });
    Rain.drawGround(ctx, view, null, time);
  }

  function house(ctx, x, ground, scale, n) {
    ctx.save();
    ctx.translate(x, ground + 3 * scale);
    ctx.scale(scale, scale);
    ctx.fillStyle = tint(['#F7E3C4', '#F9D2CC', '#D5E6F2'][Math.floor(dice(n + 5) * 3)]);
    ctx.fillRect(-27, -40, 54, 40);
    ctx.fillStyle = tint(['#D8594C', '#5E8FB8', '#8A6BB0'][Math.floor(dice(n + 6) * 3)]);
    ctx.beginPath();
    ctx.moveTo(-33, -39);
    ctx.lineTo(0, -64);
    ctx.lineTo(33, -39);
    ctx.fill();
    ctx.fillStyle = color('door');
    ctx.fillRect(-7, -20, 14, 20);
    ctx.fillStyle = Daylight.between('#FFFFFF', '#FFF0C4', '#FFDF8A'); // lights on in the evening
    for (const wx of [-21, 11]) ctx.fillRect(wx, -30, 10, 10);
    ctx.restore();
  }

  function tree(ctx, x, ground, scale, n, oval) {
    const size = scale * (0.85 + 0.4 * dice(n + 7));
    ctx.fillStyle = tint('#A87B50');
    ctx.fillRect(x - 3.5 * size, ground - 26 * size, 7 * size, 28 * size);
    for (const [dx, dy, r] of [[-11, -34, 13], [11, -34, 13], [0, -46, 16]]) oval(x + dx * size, ground + dy * size, r * size, r * size, color('bush'));
  }

  // front = items nearer to the viewer than the pet, otherwise the ones behind it
  function drawItems(ctx, view, pet, front, time, emoji) {
    for (const item of items) {
      const x = pet.x + (item.at - trip) * view.scale;
      const y = view.top + (view.bottom - view.top) * item.lane;
      if (x < -60 || x > view.width + 60 || (y > pet.y) !== front) continue;
      const age = item.taken ? time - item.taken : 0;
      if (age > 0.6) continue;
      ctx.globalAlpha = 1 - age / 0.6;
      const icon = item.kind === 'gift' ? '🎁' : finds()[item.kind].icon;
      const float = item.kind === 'butterfly' ? 14 + 5 * Math.sin(time * 5 + item.at) : 0;
      emoji(icon, x, y - (10 + float + 60 * age) * view.scale, item.kind === 'gift' ? 34 : 20);
      ctx.globalAlpha = 1;
    }
  }

  return {
    start, step, draw, drawItems,
    get beach() { return beach; },
    get finds() { return finds(); },
    get trip() { return trip; },
    get count() { return count; },
    get share() { return trip / WALK.length; }
  };
})();
