// What moves in the room and can be tapped: the lamp, the curtains, the television (tv.js), and the window with the sky and the rain.
// Sizes are in dog units. view = { width, height, scale, h (where wall and floor meet), windowX, lampX, tv }
const Room = (() => {
  let view = null;        // as it was drawn last
  let wish = null;        // the lamp as the player switched it, null = it looks after itself
  let was = '';           // day or night, awake or asleep: when that changes the wish is over
  let closed = false;
  let lamp = 0, curtain = 0; // the same, easing from 0 to 1

  const byItself = asleep => Daylight.light.dark > 0.25 && !asleep;
  let sleeping = false;
  const lit = () => wish ?? byItself(sleeping);

  function step(dt, asleep) {
    sleeping = asleep;
    const now = `${Daylight.light.dark > 0.25} ${asleep}`;
    if (now !== was) wish = null;
    was = now;
    const ease = (value, on, rate) => value + ((on ? 1 : 0) - value) * (1 - Math.exp(-rate * dt));
    lamp = ease(lamp, lit(), wish === null ? 1.6 : 9); // a switch works faster than the evening
    curtain = ease(curtain, closed, 4);
  }

  // What is under this spot: 'lamp', 'curtain', 'window', 'tv' or null
  function at(x, y) {
    if (!view) return null;
    const { scale, h } = view, up = (h - y) / scale, side = Math.abs(x - view.windowX) / scale;
    if (up > 20 && up < 98 && side < 50) return closed || side > 25 ? 'curtain' : 'window';
    if (up > 38 && up < 84 && Math.abs(x - view.lampX) < 24 * scale) return 'lamp';
    const { tv } = view, edge = 5 * scale;
    if (tv && x > tv.x - edge && x < tv.x + tv.width + edge && y > tv.y - edge && y < tv.y + tv.height + edge) return 'tv';
    return null;
  }

  function touch(name) {
    if (name === 'lamp') wish = !lit();
    else if (name === 'curtain') closed = !closed;
    else if (name === 'tv') TV.touch();
    else Rain.toggle();
  }

  // The colours with what was chosen for the room: { day, dusk, night }
  let colors = ROOM_COLORS;
  function dress(chosen) {
    const shade = (hex, by) => '#' + [1, 3, 5].map((at, i) => Math.round(parseInt(hex.slice(at, at + 2), 16) * by[i]).toString(16).padStart(2, '0')).join('');
    colors = {};
    for (const light in ROOM_COLORS) {
      colors[light] = { ...ROOM_COLORS[light] };
      for (const part in ROOM_STYLES) {
        const { label, ...own } = ROOM_STYLES[part][chosen[part]] || {};
        const by = { day: [1, 1, 1], dusk: [0.99, 0.92, 0.89], night: part === 'wall' ? [0.43, 0.43, 0.62] : [0.58, 0.56, 0.72] }[light];
        for (const name in own) colors[light][name] = shade(own[name], by);
      }
    }
  }
  // A colour of the room in the light of this moment
  const color = name => Daylight.between(colors.day[name], colors.dusk[name], colors.night[name]);

  // How much darker the drawn curtains make the room: most by day, and the lamp makes up for a part of it
  const shade = () => curtain * (0.21 - 0.12 * Daylight.light.dark) * (1 - 0.5 * lamp);

  function draw(g, now, time) {
    view = now;
    const { width, height, scale, h } = view, rain = Rain.level;
    if (rain > 0.01) { // a grey day
      g.fillStyle = `rgba(70, 80, 115, ${0.16 * rain * (1 - 0.6 * Daylight.light.dark)})`;
      g.fillRect(0, 0, width, height);
    }
    if (shade() > 0.003) { // before the window, so the light still shows through the cloth
      g.fillStyle = `rgba(62, 38, 48, ${shade()})`;
      g.fillRect(0, 0, width, height);
    }
    g.save();
    g.translate(view.windowX, h - 58 * scale);
    g.scale(scale, scale);
    drawWindow(g, time);
    drawCurtains(g);
    g.restore();
    drawMoonlight(g);
    TV.draw(g, view.tv, time);
    drawLamp(g);
  }

  function drawWindow(g, time) {
    const { light, sun, moon, between } = Daylight;
    const disc = (x, y, r, alpha) => {
      g.globalAlpha = alpha;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    };
    g.fillStyle = color('frame');
    g.fillRect(-36, -32, 72, 64);
    g.save();
    g.beginPath();
    g.rect(-32, -28, 64, 56);
    g.clip();
    const sky = g.createLinearGradient(0, -28, 0, 28);
    sky.addColorStop(0, color('glass'));
    sky.addColorStop(1, color('glassLow'));
    g.fillStyle = sky;
    g.fillRect(-32, -28, 64, 56);
    g.fillStyle = YARD_COLORS.star;
    for (const [i, [x, y]] of [[-17, -20], [-7, -8], [8, -22], [19, -9], [-20, 5], [12, 6]].entries()) disc(x, y, 0.8, light.dark * (0.6 + 0.4 * Math.sin(time * 1.5 + i * 2)));
    for (const [body, fill] of [[sun, between(YARD_COLORS.day.sun, YARD_COLORS.dusk.sun, YARD_COLORS.dusk.sun)], [moon, YARD_COLORS.star]]) {
      if (!body) continue;
      g.fillStyle = fill;
      const x = -27 + 54 * body.across, y = 38 - 51 * body.height;
      disc(x, y, 11, 0.2);
      disc(x, y, 7, 1);
    }
    g.globalAlpha = 1;
    if (Rain.level > 0.01) drawRain(g, time);
    g.restore();
    g.fillStyle = color('frame');
    g.fillRect(-1.5, -28, 3, 56);
    g.fillRect(-32, -1.5, 64, 3);
  }

  // Clouds over the sky, then the drops
  function drawRain(g, time) {
    g.globalAlpha = 0.82 * Rain.level;
    g.fillStyle = Rain.sky();
    g.fillRect(-32, -28, 64, 56);
    g.globalAlpha = Rain.level;
    g.strokeStyle = 'rgba(232, 242, 255, 0.6)';
    g.lineWidth = 0.9;
    g.beginPath();
    for (let i = 0; i < 34; i++) {
      const x = (i * 37) % 70 - 33, y = ((time * (1.1 + (i % 5) * 0.12) + i * 0.37) % 1) * 68 - 35;
      g.moveTo(x, y);
      g.lineTo(x - 1.2, y + 6);
    }
    g.stroke();
    g.globalAlpha = 1;
  }

  function drawCurtains(g) {
    const edge = open => open * (1 - curtain) + 0.2 * curtain;
    for (const side of [-1, 1]) {
      g.fillStyle = color('curtain');
      g.beginPath();
      g.moveTo(side * 42, -36);
      g.lineTo(side * edge(22), -36);
      g.quadraticCurveTo(side * edge(24), 4, side * edge(35), 34);
      g.lineTo(side * 42, 34);
      g.fill();
      g.strokeStyle = 'rgba(40, 60, 70, 0.16)'; // folds
      g.lineWidth = 1.2;
      g.beginPath();
      for (const fold of [0.3, 0.6, 0.85]) {
        g.moveTo(side * (42 + (edge(22) - 42) * fold), -35);
        g.lineTo(side * (42 + (edge(35) - 42) * fold), 34);
      }
      g.stroke();
    }
    g.fillStyle = color('curtain');
    g.fillRect(-46, -40, 92, 5);
  }

  // On the floor, when the lamp is out
  function drawMoonlight(g) {
    const { light, moon } = Daylight, { scale, h } = view;
    const strength = moon ? 0.2 * light.dark * moon.height * (1 - lamp) * (1 - curtain) * (1 - 0.8 * Rain.level) : 0;
    if (strength < 0.003) return;
    g.save();
    g.translate(view.windowX, h + 14 * scale);
    g.scale(scale, scale);
    g.fillStyle = `rgba(205, 220, 255, ${strength})`;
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

  function drawLamp(g) {
    const { width, scale, h } = view, x = view.lampX;
    g.save();
    g.translate(x, h + 7 * scale);
    g.scale(scale, scale);
    g.fillStyle = color('lampFoot');
    g.beginPath();
    g.ellipse(0, 0, 13, 4, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(-1.7, -58, 3.4, 58);
    for (const [fill, alpha] of [[color('lamp'), 1], ['#FFE3A0', lamp]]) {
      g.globalAlpha = alpha;
      g.fillStyle = fill;
      g.beginPath();
      g.moveTo(-10, -78);
      g.lineTo(10, -78);
      g.lineTo(17, -54);
      g.lineTo(-17, -54);
      g.fill();
    }
    g.globalAlpha = 1;
    g.fillStyle = color('lampEdge');
    g.fillRect(-10.5, -79.5, 21, 2.5);
    g.fillRect(-17.5, -55, 35, 2.5);
    g.restore();
    const bright = lamp * (0.3 + 0.7 * Math.max(Daylight.light.dark, 0.5 * curtain)); // hardly shows by day, unless the curtains are drawn
    if (bright < 0.01) return;
    const shine = (y, radius, flat, rgb, alpha) => { // light on the wall or, flat, on the floor
      g.save();
      g.translate(x, y);
      g.scale(1, flat);
      const glow = g.createRadialGradient(0, 0, 0, 0, 0, radius);
      glow.addColorStop(0, `rgba(${rgb}, ${alpha * bright})`);
      glow.addColorStop(0.45, `rgba(${rgb}, ${alpha * 0.45 * bright})`);
      glow.addColorStop(1, `rgba(${rgb}, 0)`);
      g.globalCompositeOperation = 'screen';
      g.fillStyle = glow;
      g.fillRect(-radius, -radius, 2 * radius, 2 * radius);
      g.restore();
    };
    shine(h - 58 * scale, Math.max(width * 0.6, 260 * scale), 1, '170, 80, 15', 0.5);
    shine(h - 58 * scale, 95 * scale, 1, '255, 175, 70', 0.5);
    shine(h + 50 * scale, 230 * scale, 0.42, '225, 125, 35', 0.45);
  }

  return {
    step, draw, at, touch, dress,
    get colors() { return colors; },
    get windowX() { return view ? view.windowX : 0; },
    get lampX() { return view ? view.lampX : 0; },
    get shade() { return shade(); },
    get warmth() { return lamp * Daylight.light.dark; } // how much the lamp colours the room
  };
})();
