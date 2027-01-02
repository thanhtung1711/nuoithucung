// The garden behind the dog, and the room indoors. Everything that stands still is painted once per
// screen size and light (day, dusk, night); the sky behind it is drawn each frame,
// and so is what moves in the room (room.js).
const Yard = (() => {
  const C = YARD_COLORS;
  let width = 0, height = 0, scale = 1, ratio = 1;
  let pictures = {}; // by light
  let place = 'yard';
  let presents = []; // icons of what stands on the shelf
  let dressed = '';  // the colours chosen for the room
  let sitter = '';   // who is in the portrait
  let tv = null;     // where the glass of the television is
  let shownAt = 0;   // time of the last picture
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
  const wide = () => width > 700 && width > 520 * scale;
  const bookcaseX = () => (wide() ? width * 0.85 : width - 47 * scale); // on narrow screens against the right edge
  const windowX = () => (wide() ? Math.min(width * 0.68, bookcaseX() - 97 * scale) : width * 0.27);
  const lampX = () => (wide() ? 24 : 19) * scale;

  function paintRoom(g, light) {
    const c = Room.colors[light], h = horizon(), roll = dice(3);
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
    drawBookcase(g, c, bookcaseX(), h);
    // On narrow screens the sofa stands under the window, low enough to leave it free, with the table in front
    const sofa = wide() ? lampX() + 80 * scale : windowX();
    const table = sofa + (wide() ? 79 : 22) * scale;
    drawSofa(g, c, sofa, h + 13 * scale, wide() ? 116 : 96, wide() ? 50 : 36);
    drawTable(g, c, table, h + (wide() ? 15 : 24) * scale);
    // The television gets what is free between them and the window or the bookcase
    const from = wide() ? table + 16 * scale : sofa + 50 * scale, to = wide() ? windowX() - 48 * scale : bookcaseX() - 47 * scale;
    const room = (to - from) / scale, size = Math.min(114, room - (wide() ? 4 : 14));
    // The portrait hangs beside it, or above it where there is no room
    const beside = Math.min(46, room - size - 12);
    if (wide() && beside > 30) {
      const gap = (room - size - beside) / 3;
      drawTelevision(g, c, from + (gap + size / 2) * scale, h + 11 * scale, size);
      drawPortrait(g, c, light, to - (gap + beside / 2) * scale, h - 68 * scale, beside);
    } else {
      const top = h - (13 + size * 0.56) * scale, free = (top - (width <= 480 ? 122 : 4)) / scale; // on phones the name is above
      const tall = Math.min(50, Math.max(26, free - 7));
      drawTelevision(g, c, (from + to) / 2, h + 11 * scale, size);
      drawPortrait(g, c, light, (from + to) / 2, top - (4 + tall / 2) * scale, tall / 1.2);
    }
    drawCushion(g, c);
  }

  // Moves to a place on the floor and draws there in dog units
  function standing(g, x, y, drawing) {
    g.save();
    g.translate(x, y);
    g.scale(scale, scale);
    drawing((left, top, w, t, r, fill) => {
      g.fillStyle = fill;
      g.beginPath();
      g.roundRect(left, top, w, t, r);
      g.fill();
    }, (cx, cy, rx, ry, fill) => {
      g.fillStyle = fill;
      g.beginPath();
      g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
    });
    g.restore();
  }

  // The presents stand on the two upper boards, books fill the bottom
  function drawBookcase(g, c, x, h) {
    standing(g, x, h + 5 * scale, (box, oval) => {
      oval(0, 0, 50, 5, c.shade);
      box(-45, -95, 90, 95, 2, c.shelf);
      box(-41, -91, 82, 87, 0, c.caseBack);
      for (const y of [-67, -35]) box(-41, y, 82, 4, 0, c.shelf);
      const roll = dice(8);
      for (let left = -39, i = 0; left < 32; i++) {
        const w = 4.5 + roll() * 3, tall = 17 + roll() * 8;
        box(left, -4 - tall, w, tall, 0.8, c.books[i % c.books.length]);
        box(left, -tall, w, 1.4, 0, c.shade);
        left += w + 0.5;
      }
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.font = '17px system-ui, sans-serif';
      g.fillStyle = '#000';
      presents.forEach((icon, i) => g.fillText(icon, (i % 3 - 1) * 25, i < 3 ? -69 : -37));
    });
  }

  // wide and tall in dog units
  function drawSofa(g, c, x, y, wide, tall) {
    const half = wide / 2, inner = half - 11, seat = tall * 0.46;
    standing(g, x, y, (box, oval) => {
      oval(0, 0, half + 4, 5, c.shade);
      for (const side of [-1, 1]) box(side * (half - 9) - 2, -6, 4, 7, 1, c.lampFoot);
      box(-half + 5, -tall, wide - 10, tall - 5, 9, c.sofaEdge);
      for (const left of [-inner, 0.5]) box(left, -tall + 3, inner - 0.5, tall - seat, 6, c.sofa);
      box(-inner, -seat, 2 * inner, seat - 4, 2, c.sofaEdge);
      for (const left of [-inner, 0.5]) box(left, -seat - 2, inner - 0.5, 9, 3.5, c.sofaLight);
      for (const left of [-half, half - 13]) {
        box(left, -seat - 9, 13, seat + 5, 6, c.sofaEdge);
        box(left + 1.5, -seat - 8, 10, seat + 2, 5, c.sofa);
      }
      const size = tall * 0.34;
      g.translate(-inner + size * 0.8, -seat - 2 - size / 2);
      g.rotate(-0.16);
      box(-size / 2, -size / 2, size, size, 3.5, c.pillow);
    });
  }

  // The pet as it was chosen, in a frame on the wall. x, y = the middle, wide in dog units
  function drawPortrait(g, c, light, x, y, wide) {
    const half = wide / 2, tall = wide * 1.2, edge = wide * 0.07;
    standing(g, x, y, box => {
      box(-half + 1, -tall / 2 + 2, wide, tall, 2, c.shade);
      box(-half, -tall / 2, wide, tall, 1.5, c.frame);
      box(-half + edge, -tall / 2 + edge, wide - 2 * edge, tall - 2 * edge, 0.5, c.board);
      const w = wide - 4 * edge, t = tall - 4 * edge;
      box(-w / 2, -t / 2, w, t, 0, c.glassLow);
      g.beginPath();
      g.rect(-w / 2, -t / 2, w, t);
      g.clip();
      const pose = Dog.poseAt('stand', 0), yaw = 0.4, [side, up] = Dog.mouthAt(pose, yaw), size = w / 66;
      const tones = { from: [-0.45, 0.75, 0.6], ...EFFECTS.tones[light] };
      Dog.draw(g, g, -side * 0.6 * size, t * 0.16 + up * size, size, yaw, pose, 0, true, null, tones, { x: 0, y: 0, z: scale }); // z = as sharp as the screen
    });
  }

  // On a low cabinet, wide in dog units
  function drawTelevision(g, c, x, y, wide) {
    const half = wide / 2, tall = wide * 0.56;
    tv = { x: x - (half - 4) * scale, y: y - (22 + tall) * scale, width: (wide - 8) * scale, height: (tall - 4) * scale };
    standing(g, x, y, (box, oval) => {
      oval(0, 0, half + 3, 4, c.shade);
      for (const side of [-1, 1]) box(side * (half - 6) - 1.5, -5, 3, 6, 1, c.lampFoot);
      box(-half, -20, wide, 16, 2, c.shelf);
      for (const left of [-half + 2.5, 1]) box(left, -17.5, half - 3.5, 11, 1, c.caseBack);
      for (const side of [-1, 1]) oval(side * 4, -12, 1, 1, c.shelf);
      box(-wide * 0.16, -22, wide * 0.32, 2, 1, c.tv);
      box(-1.5, -25, 3, 4, 0, c.tv);
      box(-half + 2, -24 - tall, wide - 4, tall, 2.5, c.tv);
      box(-half + 4, -22 - tall, wide - 8, tall - 4, 1, c.screen);
      g.fillStyle = c.gleam; // the window in the dark glass
      g.beginPath();
      g.moveTo(half * 0.3, -22 - tall);
      g.lineTo(half * 0.62, -22 - tall);
      g.lineTo(half * 0.1, -26);
      g.lineTo(-half * 0.22, -26);
      g.fill();
    });
  }

  // With a plant and a cup of tea
  function drawTable(g, c, x, y) {
    standing(g, x, y, (box, oval) => {
      oval(0, 0, 14, 3.5, c.shade);
      for (const side of [-1, 1]) box(side * 9 - 1.2, -20, 2.4, 20, 1, c.caseBack);
      box(-14, -23, 28, 4, 2, c.shelf);
      for (const [dx, dy] of [[-10, -36], [-6, -40], [-2, -36]]) oval(dx, dy, 2.6, 5, c.leaf);
      box(-10, -33, 8, 10, 2, c.pillow);
      oval(8.5, -26, 2.2, 2, c.cup);
      oval(8.5, -26, 1.1, 1, c.shelf);
      box(2, -28.5, 6.5, 5.5, 1.5, c.cup);
    });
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

  // dark and glow as in Daylight
  function draw(ctx, { dark, glow }, time) {
    if (!width || !height) return;
    shownAt = time;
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
    const warm = place === 'room' ? Room.warmth : 0; // by lamplight the room keeps some of the colours of dusk
    const night = dark * (1 - 0.42 * warm), dusk = Math.max(glow, warm);
    if (night < 1) { // otherwise the night hides them
      if (dusk < 1) layer('day', 1);
      layer('dusk', dusk);
    }
    layer('night', night);
    if (place === 'yard') {
      Rain.drawGround(ctx, { width, height, scale, horizon: horizon() }, dry(), time);
      drawUmbrella(ctx);
    }
    if (place === 'room') Room.draw(ctx, { width, height, scale, h: horizon(), windowX: windowX(), lampX: lampX(), tv }, time);
  }

  function show(newPlace, icons, chosen, pet) {
    const colors = JSON.stringify(chosen);
    if (newPlace === place && icons.join() === presents.join() && colors === dressed && pet === sitter) return;
    if (colors !== dressed) Room.dress(chosen);
    dressed = colors;
    sitter = pet;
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
    if (Rain.level > 0.01) {
      ctx.globalAlpha = 0.85 * Rain.level;
      ctx.fillStyle = Rain.sky();
      ctx.fillRect(0, 0, width, h + 2);
    }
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

  // Where a cloud is now
  function cloudSpot(c, time) {
    const span = width + 160 * scale;
    return { x: (c.x * span + time * c.speed * scale) % span - 80 * scale, y: c.y * (horizon() - 30 * scale), s: c.size * scale };
  }

  function drawClouds(ctx, dark, time) {
    ctx.fillStyle = Rain.cloud((0.85 - 0.72 * Math.min(1, Math.max(0, dark))) * (1 + 0.15 * Rain.level));
    for (const c of clouds) {
      const { x, y, s } = cloudSpot(c, time);
      ctx.beginPath();
      for (const [dx, dy, r] of [[-20, 3, 10], [-6, -4, 14], [11, -1, 12], [24, 4, 8]]) {
        ctx.moveTo(x + (dx + r) * s, y + dy * s);
        ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }

  const onCloud = (x, y) => clouds.some(c => {
    const spot = cloudSpot(c, shownAt);
    return Math.abs(x - spot.x) < 38 * spot.s && Math.abs(y - spot.y) < Math.max(24, 20 * spot.s);
  });

  // Opens over the cushion when it rains
  function drawUmbrella(g) {
    const open = Rain.level, b = bed(), top = Daylight.between('#E8705F', '#D9664F', '#8E4A5C'), light = Daylight.between('#FFF3E2', '#FBE3CC', '#A69BB4');
    if (open < 0.02) return;
    g.save();
    g.translate(b.x + 2 * scale, b.y - 6 * scale);
    g.scale(scale, scale);
    g.globalAlpha = Math.min(1, open * 3);
    g.fillStyle = Daylight.between('#8A5F3C', '#80573A', '#4C3A48');
    g.fillRect(-1.6, -92, 3.2, 92);
    g.translate(0, -70);
    const wide = 12 + 44 * open;
    for (let i = 0; i < 6; i++) { // six strips of cloth between the top and the rim
      const from = -wide + i * wide / 3, to = from + wide / 3;
      g.fillStyle = i % 2 ? light : top;
      g.beginPath();
      g.moveTo(0, -27);
      g.quadraticCurveTo(from * 0.8, -22, from, 0);
      g.quadraticCurveTo((from + to) / 2, 6, to, 0);
      g.quadraticCurveTo(to * 0.8, -22, 0, -27);
      g.fill();
    }
    g.restore();
  }
  // The dry place under it
  const dry = () => (place === 'yard' ? { x: bed().x, y: bed().y, r: 54 * scale } : null);

  return { resize, draw, drawSky, show, onCloud, dry, top, bed, horizon };
})();
