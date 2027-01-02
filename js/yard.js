// The garden behind the dog, and the room indoors. Everything that stands still is painted once per
// screen size and light (day, dusk, night); the sky behind it, the window and the lamp are drawn each frame.
const Yard = (() => {
  const C = YARD_COLORS;
  let width = 0, height = 0, scale = 1, ratio = 1;
  let pictures = {}; // by light
  let place = 'yard';
  let presents = []; // icons of what stands on the shelf
  let clouds = [], stars = [];

  // Same "random" garden every time
  function dice(seed) {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  }

  const horizon = () => Math.max(85 * scale, height * 0.3);
  // Farthest back the dog and the ball may go: just in front of the kennel
  const top = () => horizon() + 24 * scale;
  const bed = () => ({ x: width - 66 * scale, y: horizon() + 44 * scale });

  function paint(light) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const g = canvas.getContext('2d');
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (place === 'room') {
      paintRoom(g, light);
      return canvas;
    }
    const c = C[light], h = horizon(), roll = dice(11);
    const oval = (x, y, rx, ry, fill) => {
      g.fillStyle = fill;
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
    };
    const box = (x, y, w, t, r, fill) => {
      g.fillStyle = fill;
      g.beginPath();
      g.roundRect(x, y, w, t, r);
      g.fill();
    };
    const blend = (y0, y1, from, to) => {
      const b = g.createLinearGradient(0, y0, 0, y1);
      b.addColorStop(0, from);
      b.addColorStop(1, to);
      return b;
    };

    // Hills
    for (let i = 0; i <= Math.ceil(width / (170 * scale)); i++) {
      oval(i * 170 * scale, h + 14 * scale, (120 + roll() * 40) * scale, (38 + roll() * 22) * scale, c.hill);
    }
    // Bushes, then the fence in front of them
    for (let x = 20 * scale; x < width; x += (90 + roll() * 110) * scale) {
      for (const [dx, r] of [[-15, 12], [0, 17], [15, 13]]) oval(x + dx * scale, h - 5 * scale, r * scale, r * scale, c.bush);
    }
    g.fillStyle = blend(h, height, c.grass, c.grassNear);
    g.fillRect(0, h, width, height - h);
    for (const y of [-19, -9]) box(-4, h + y * scale, width + 8, 4 * scale, 0, c.fenceShade);
    for (let x = 6 * scale; x < width; x += 17 * scale) {
      g.fillStyle = c.fence;
      g.beginPath();
      g.moveTo(x, h + 3 * scale);
      g.lineTo(x, h - 23 * scale);
      g.lineTo(x + 4.5 * scale, h - 29 * scale);
      g.lineTo(x + 9 * scale, h - 23 * scale);
      g.lineTo(x + 9 * scale, h + 3 * scale);
      g.fill();
    }
    // Grass tufts and flowers, smaller and denser further away
    const count = Math.round(width * (height - h) / (2600 * scale));
    for (let i = 0; i < count; i++) {
      const depth = roll(), x = roll() * width, y = h + 8 * scale + depth * depth * (height - h);
      const s = scale * (0.55 + depth * 0.5);
      if (roll() < 0.78) {
        g.strokeStyle = c.tuft;
        g.lineWidth = 1.6 * s;
        g.lineCap = 'round';
        g.beginPath();
        for (const lean of [-3, 0, 3]) {
          g.moveTo(x + lean * 0.5 * s, y);
          g.lineTo(x + lean * 1.3 * s, y - (6 - Math.abs(lean) * 0.6) * s);
        }
        g.stroke();
      } else {
        const petal = c.flowers[Math.floor(roll() * c.flowers.length)];
        for (let k = 0; k < 5; k++) oval(x + Math.cos(k * 1.257) * 2.3 * s, y - 3 * s + Math.sin(k * 1.257) * 2 * s, 1.8 * s, 1.6 * s, petal);
        oval(x, y - 3 * s, 1.5 * s, 1.3 * s, c.flowerHeart);
      }
    }
    drawKennel(g, c, oval, box);
    return canvas;
  }

  function drawKennel(g, c, oval, box) {
    const b = bed();
    g.save();
    g.translate(b.x + 4 * scale, b.y - 24 * scale);
    g.scale(scale, scale);
    oval(0, 1, 44, 7, c.shade);
    box(-34, -44, 68, 45, 3, c.wood);
    g.fillStyle = c.woodLine;
    for (const y of [-33, -22, -11]) g.fillRect(-34, y, 68, 1.4);
    g.fillStyle = c.door;
    g.beginPath();
    g.roundRect(-17, -33, 34, 34, [17, 17, 0, 0]);
    g.fill();
    g.lineJoin = 'round';
    g.fillStyle = g.strokeStyle = c.roof;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(-42, -42);
    g.lineTo(0, -74);
    g.lineTo(42, -42);
    g.closePath();
    g.fill();
    g.stroke();
    // a paw print on the roof
    oval(0, -51, 4.6, 3.8, c.wood);
    for (const [x, y] of [[-5.5, -56], [-2, -59], [2, -59], [5.5, -56]]) oval(x, y, 1.7, 2.1, c.wood);
    g.restore();
    drawCushion(g, c);
  }

  function drawCushion(g, c) {
    const b = bed();
    const oval = (y, rx, ry, fill) => {
      g.fillStyle = fill;
      g.beginPath();
      g.ellipse(0, y, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
    };
    g.save();
    g.translate(b.x, b.y);
    g.scale(scale, scale);
    oval(4, 47, 16, c.shade);
    if (c.basket) oval(-1, 50, 18, c.basket);
    oval(0, 45, 15, c.cushionEdge);
    oval(-3, 41, 12, c.cushion);
    g.restore();
  }

  // The header covers the top left corner, so things hang further right on wide screens
  const wide = () => width > 700;
  const windowX = () => width * (wide() ? 0.62 : 0.27);

  function paintRoom(g, light) {
    const c = ROOM_COLORS[light], h = horizon(), roll = dice(3);
    const fade = (y0, y1, from, to) => {
      const b = g.createLinearGradient(0, y0, 0, y1);
      b.addColorStop(0, from);
      b.addColorStop(1, to);
      return b;
    };
    g.fillStyle = fade(0, h, c.wall, c.wallLow);
    g.fillRect(0, 0, width, h);
    g.fillStyle = c.stripe;
    for (let x = 0; x < width; x += 28 * scale) g.fillRect(x, 0, 14 * scale, h);
    g.fillStyle = fade(h, height, c.floor, c.floorNear);
    g.fillRect(0, h, width, height - h);
    // Planks get wider towards the viewer
    g.strokeStyle = c.plank;
    g.lineWidth = 1.2 * scale;
    g.globalAlpha = 0.5;
    g.beginPath();
    for (let y = h, gap = 11 * scale; y < height; y += gap, gap *= 1.17) {
      g.moveTo(0, y);
      g.lineTo(width, y);
      for (let x = roll() * 150 * scale; x < width; x += (110 + roll() * 90) * scale) {
        g.moveTo(x, y);
        g.lineTo(x, y + gap);
      }
    }
    g.stroke();
    g.globalAlpha = 1;
    g.fillStyle = c.board;
    g.fillRect(0, h - 6 * scale, width, 7 * scale);
    for (const [grow, fill] of [[0, c.rug], [-9, c.rugInner]]) {
      g.fillStyle = fill;
      g.beginPath();
      g.ellipse(width * 0.45, h + (height - h) * 0.42, Math.min(150 * scale, width * 0.42) + grow * scale, (height - h) * 0.2 + grow * 0.5 * scale, 0, 0, Math.PI * 2);
      g.fill();
    }
    drawShelf(g, c, width * (wide() ? 0.85 : 0.74), h);
    drawCushion(g, c);
  }

  // A colour of the room in the light of this moment
  const inRoom = name => Daylight.between(ROOM_COLORS.day[name], ROOM_COLORS.dusk[name], ROOM_COLORS.night[name]);

  function drawWindow(g, time) {
    const { light, sun, moon, between } = Daylight;
    const disc = (x, y, r, alpha) => {
      g.globalAlpha = alpha;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    };
    g.save();
    g.translate(windowX(), horizon() - 58 * scale);
    g.scale(scale, scale);
    g.fillStyle = inRoom('frame');
    g.fillRect(-36, -32, 72, 64);
    g.save();
    g.beginPath();
    g.rect(-32, -28, 64, 56);
    g.clip();
    const sky = g.createLinearGradient(0, -28, 0, 28);
    sky.addColorStop(0, inRoom('glass'));
    sky.addColorStop(1, inRoom('glassLow'));
    g.fillStyle = sky;
    g.fillRect(-32, -28, 64, 56);
    g.fillStyle = C.star;
    for (const [i, [x, y]] of [[-17, -20], [-7, -8], [8, -22], [19, -9], [-20, 5], [12, 6]].entries()) disc(x, y, 0.8, light.dark * (0.6 + 0.4 * Math.sin(time * 1.5 + i * 2)));
    for (const [body, fill] of [[sun, between(C.day.sun, C.dusk.sun, C.dusk.sun)], [moon, C.star]]) {
      if (!body) continue;
      g.fillStyle = fill;
      const x = -27 + 54 * body.across, y = 38 - 51 * body.height;
      disc(x, y, 11, 0.2);
      disc(x, y, 7, 1);
    }
    g.restore();
    g.fillStyle = inRoom('frame');
    g.fillRect(-1.5, -28, 3, 56);
    g.fillRect(-32, -1.5, 64, 3);
    g.fillStyle = inRoom('curtain');
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(side * 42, -36);
      g.lineTo(side * 22, -36);
      g.quadraticCurveTo(side * 24, 4, side * 35, 34);
      g.lineTo(side * 42, 34);
      g.fill();
    }
    g.fillRect(-46, -40, 92, 5);
    g.restore();
  }

  // Comes on when it gets dark and goes out while the pet sleeps (hush = 1), which leaves the moon on the floor
  const lampOn = hush => Math.min(1, Math.max(0, (Daylight.light.dark - 0.15) / 0.35)) * (1 - Math.min(1, Math.max(0, hush)));

  function drawLamp(g, hush) {
    const { light, moon } = Daylight, h = horizon(), x = width * 0.5;
    const on = lampOn(hush);
    const shine = (y, radius, flat, color, alpha) => { // light on the wall or, flat, on the floor
      g.save();
      g.translate(x, y);
      g.scale(1, flat);
      const glow = g.createRadialGradient(0, 0, 0, 0, 0, radius);
      glow.addColorStop(0, `rgba(${color}, ${alpha * on})`);
      glow.addColorStop(0.45, `rgba(${color}, ${alpha * 0.45 * on})`);
      glow.addColorStop(1, `rgba(${color}, 0)`);
      g.globalCompositeOperation = 'screen';
      g.fillStyle = glow;
      g.fillRect(-radius, -radius, 2 * radius, 2 * radius);
      g.restore();
    };
    const moonlight = moon ? 0.2 * light.dark * moon.height * Math.max(0, hush) : 0;
    if (moonlight > 0.003) {
      g.save();
      g.translate(windowX(), h + 14 * scale);
      g.scale(scale, scale);
      g.fillStyle = `rgba(205, 220, 255, ${moonlight})`;
      for (const [from, to] of [[-26, -2], [2, 26]]) {
        g.beginPath();
        g.moveTo(from, 0);
        g.lineTo(to, 0);
        g.lineTo(to * 1.5 - 24, 52);
        g.lineTo(from * 1.5 - 24, 52);
        g.fill();
      }
      g.restore();
    }
    g.save();
    g.translate(x, h + 7 * scale);
    g.scale(scale, scale);
    g.fillStyle = inRoom('lampFoot');
    g.beginPath();
    g.ellipse(0, 0, 13, 4, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(-1.7, -58, 3.4, 58);
    for (const [fill, alpha] of [[inRoom('lamp'), 1], ['#FFE3A0', on]]) {
      g.globalAlpha = Math.max(0, alpha);
      g.fillStyle = fill;
      g.beginPath();
      g.moveTo(-10, -78);
      g.lineTo(10, -78);
      g.lineTo(17, -54);
      g.lineTo(-17, -54);
      g.fill();
    }
    g.globalAlpha = 1;
    g.fillStyle = inRoom('lampEdge');
    g.fillRect(-10.5, -79.5, 21, 2.5);
    g.fillRect(-17.5, -55, 35, 2.5);
    g.restore();
    if (on < 0.01) return;
    shine(h - 58 * scale, Math.max(width * 0.6, 260 * scale), 1, '170, 80, 15', 0.5);
    shine(h - 58 * scale, 95 * scale, 1, '255, 175, 70', 0.5);
    shine(h + 50 * scale, 230 * scale, 0.42, '225, 125, 35', 0.45);
  }

  function drawShelf(g, c, x, h) {
    g.save();
    g.translate(x, h);
    g.scale(scale, scale);
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.font = '17px system-ui, sans-serif';
    for (const [row, y] of [[0, -62], [1, -30]]) {
      g.fillStyle = c.shelf;
      g.fillRect(-40, y, 80, 4);
      g.fillStyle = '#000';
      for (let i = 0; i < 3 && row * 3 + i < presents.length; i++) g.fillText(presents[row * 3 + i], (i - 1) * 25, y - 2);
    }
    g.restore();
  }

  function resize(w, h, s, r) {
    if (w === width && h === height && s === scale && r === ratio) return;
    [width, height, scale, ratio] = [w, h, s, r];
    pictures = {};
    const roll = dice(5);
    clouds = [0, 1, 2].map(i => ({
      x: (i + roll() * 0.7) / 3, y: 0.28 + roll() * 0.4, size: 0.7 + roll() * 0.5, speed: 3 + roll() * 3
    }));
    stars = Array.from({ length: 40 }, () => ({ x: roll(), y: roll() * 0.8, size: 0.7 + roll(), beat: roll() * 6 }));
  }

  // dark and glow as in Daylight, hush = how far the pet is asleep, 0 to 1
  function draw(ctx, { dark, glow }, hush, time) {
    if (!width || !height) return;
    const layer = (light, alpha) => {
      if (alpha < 0.01) return;
      pictures[light] ||= paint(light);
      ctx.globalAlpha = alpha;
      ctx.drawImage(pictures[light], 0, 0, width, height);
      ctx.globalAlpha = 1;
    };
    if (place === 'yard') {
      drawSky(ctx, time);
      drawClouds(ctx, dark, time);
    }
    const warm = place === 'room' ? lampOn(hush) : 0; // by lamplight the room keeps some of the colours of dusk
    const night = dark * (1 - 0.42 * warm), dusk = Math.max(glow, warm);
    if (night < 1) { // otherwise the night hides them
      if (dusk < 1) layer('day', 1);
      layer('dusk', dusk);
    }
    layer('night', night);
    if (place === 'room') {
      drawWindow(ctx, time);
      drawLamp(ctx, hush);
    }
  }

  function show(newPlace, icons) {
    if (newPlace === place && icons.join() === presents.join()) return;
    place = newPlace;
    presents = icons;
    pictures = {};
  }

  // Everything behind the hills except the clouds; the street of the walk has the same sky
  function drawSky(ctx, time) {
    const { day, dusk, night } = C, { between, light, sun, moon } = Daylight, h = horizon();
    const color = name => between(day[name], dusk[name], night[name]);
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, color('sky'));
    sky.addColorStop(1, color('skyLow'));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, h + 2);
    if (light.dark > 0.01) {
      ctx.fillStyle = C.star;
      for (const s of stars) {
        ctx.globalAlpha = light.dark * (0.55 + 0.45 * Math.sin(time * 1.5 + s.beat));
        ctx.beginPath();
        ctx.arc(s.x * width, s.y * (h - 40 * scale), s.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (sun) drawBody(ctx, sun, between(day.sun, dusk.sun, dusk.sun), 16);
    if (moon) drawBody(ctx, moon, C.star, 15);
    ctx.globalAlpha = 1;
  }

  // Rises on the left and sets beside the kennel
  function drawBody(ctx, { across, height: up }, fill, size) {
    const h = horizon(), low = h + 30 * scale;
    const high = h * (width <= 480 || height <= 480 ? 0.68 : 0.42); // on phones the texts cover the top of the sky
    ctx.fillStyle = fill;
    for (const [r, strength] of [[1.9, 0.14], [1.45, 0.22], [1, 1]]) {
      ctx.globalAlpha = strength;
      ctx.beginPath();
      ctx.arc(width * (0.14 + 0.58 * across), low + (high - low) * up, size * r * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawClouds(ctx, dark, time) {
    ctx.fillStyle = '#FFFFFF';
    ctx.globalAlpha = 0.85 - 0.72 * Math.min(1, Math.max(0, dark));
    for (const c of clouds) {
      const span = width + 160 * scale;
      const x = (c.x * span + time * c.speed * scale) % span - 80 * scale, y = c.y * (horizon() - 30 * scale);
      const s = c.size * scale;
      ctx.beginPath();
      for (const [dx, dy, r] of [[-20, 3, 10], [-6, -4, 14], [11, -1, 12], [24, 4, 8]]) {
        ctx.moveTo(x + (dx + r) * s, y + dy * s);
        ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  return { resize, draw, drawSky, show, top, bed, horizon };
})();
