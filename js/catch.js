// The catching game: treats fall from the sky, the pet runs under them.
const Catch = (() => {
  let items = [], notes = [];
  let left = 0, score = 0, nextAt = 0;

  function start() {
    items = [];
    notes = [];
    left = CATCH.time;
    score = nextAt = 0;
  }

  // head = where the pet catches (screen pixels). Returns the kinds caught now.
  function step(dt, head, width, floor, scale) {
    left = Math.max(0, left - dt);
    nextAt -= dt;
    if (nextAt <= 0 && left > 1.5) {
      nextAt = CATCH.every * (0.7 + Math.random() * 0.6);
      const roll = Math.random();
      const kind = roll < CATCH.items.sock.chance ? 'sock' : roll < CATCH.items.sock.chance + CATCH.items.meat.chance ? 'meat' : 'bone';
      const edge = 50 * scale;
      items.push({ kind, x: edge + Math.random() * (width - edge * 2), y: -20 * scale, speed: (CATCH.speed + Math.random() * 60) * scale, turn: Math.random() * 6 });
    }
    const got = [];
    items = items.filter(item => {
      item.y += item.speed * dt;
      if (Math.abs(item.x - head.x) < 30 * scale && Math.abs(item.y - head.y) < 20 * scale) {
        const points = CATCH.items[item.kind].points;
        got.push(item.kind);
        score = Math.max(0, score + points);
        notes.push({ x: item.x, y: item.y, text: points > 0 ? `+${points}` : String(points), good: points > 0, age: 0 });
        return false;
      }
      return item.y < floor;
    });
    for (const n of notes) n.age += dt;
    notes = notes.filter(n => n.age < 0.8);
    return got;
  }

  function draw(ctx, scale, time, emoji) {
    for (const item of items) {
      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.rotate(0.5 * Math.sin(time * 3 + item.turn));
      emoji(CATCH.items[item.kind].icon, 0, 0, 24);
      ctx.restore();
    }
    ctx.textAlign = 'center';
    ctx.font = `800 ${16 * scale}px system-ui, sans-serif`;
    ctx.lineWidth = 4 * scale;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#FFFFFF';
    for (const n of notes) {
      ctx.globalAlpha = 1 - n.age / 0.8;
      ctx.fillStyle = n.good ? '#3E8E3A' : '#C2453A';
      ctx.strokeText(n.text, n.x, n.y - (20 + 40 * n.age) * scale);
      ctx.fillText(n.text, n.x, n.y - (20 + 40 * n.age) * scale);
    }
    ctx.globalAlpha = 1;
  }

  return {
    start, step, draw,
    get score() { return score; },
    get left() { return left; }
  };
})();
