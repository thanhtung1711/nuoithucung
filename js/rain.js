// The rain: called by tapping the window or a cloud, falls everywhere until it is tapped away. Never by itself.
const Rain = (() => {
  let on = false, level = 0; // level eases from 0 to 1
  const spread = (i, k) => (i * k) % 1; // even but not in rows

  // On the ground, under the pet. dry = { x, y, r } around the umbrella, or null
  function drawGround(g, { width, height, scale, horizon }, dry, time) {
    if (level < 0.01) return;
    g.fillStyle = `rgba(55, 70, 110, ${0.2 * level * (1 - 0.6 * Daylight.light.dark)})`;
    g.fillRect(0, horizon, width, height - horizon);
    g.strokeStyle = '#E8F2FF';
    g.lineWidth = scale;
    for (let i = 0; i < 26; i++) { // rings where the drops land, each time somewhere else
      const beat = time * 1.3 + spread(i, 0.618), turn = Math.floor(beat), age = beat - turn;
      const depth = spread(i + turn * 7, 0.755), x = spread(i + turn * 3, 0.5698) * width, y = horizon + 12 * scale + depth * (height - horizon);
      if (dry && Math.hypot(x - dry.x, (y - dry.y) * 2) < dry.r) continue;
      g.globalAlpha = 0.5 * level * (1 - age);
      g.beginPath();
      g.ellipse(x, y, (2 + 8 * age) * scale, (0.8 + 3 * age) * scale, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
  }

  // In front of everything
  function drawDrops(g, { width, height, scale }, dry, time) {
    if (level < 0.01) return;
    const count = Math.min(150, Math.round(width * height / 5200));
    g.strokeStyle = `rgba(232, 242, 255, ${0.5 * level})`;
    g.lineWidth = 1.1 * scale;
    g.beginPath();
    for (let i = 0; i < count; i++) {
      const x = spread(i, 0.618) * (width + 40), y = spread(time * (1 + 0.5 * spread(i, 0.37)) + spread(i, 0.755), 1) * (height + 40) - 20;
      if (dry && Math.abs(x - dry.x) < dry.r && y > dry.y - 80 * scale && y < dry.y + 14 * scale) continue;
      g.moveTo(x, y);
      g.lineTo(x - 2.5 * scale, y + 13 * scale);
    }
    g.stroke();
  }

  return {
    drawGround, drawDrops,
    toggle() { on = !on; },
    step(dt) { level += ((on ? 1 : 0) - level) * (1 - Math.exp(-1.2 * dt)); },
    sky: () => Daylight.between('#A3B3C2', '#AB9FAA', '#323B58'), // behind the rain
    cloud: alpha => `rgba(${255 - 105 * level}, ${255 - 95 * level}, ${255 - 80 * level}, ${alpha})`,
    get on() { return on; },
    get level() { return level; }
  };
})();
