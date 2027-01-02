// Moves the dog with the pointer, picks what it does, and runs the frame loop.
// Everything that changes goes through a spring or an ease, so nothing jumps.
(() => {
  const canvas = document.getElementById('stage');
  // Two layers with the pet in between: the place and what is behind the pet, and what is in front
  const under = canvas.getContext('2d'), over = document.getElementById('front').getContext('2d');
  let ctx = under; // the one to draw on now
  const groupMenu = document.getElementById('groups');
  const bar = document.getElementById('bar');
  const toolMenu = document.getElementById('tools');
  const trickMenu = document.getElementById('tricks');
  const foodMenu = document.getElementById('foods');
  const toyMenu = document.getElementById('toys');
  const ageLabel = document.getElementById('age');
  const careMenu = document.getElementById('care');
  const needs = document.getElementById('needs');
  const hint = document.getElementById('hint');
  let told = HINT;
  // Which of the first hints are over, kept on this device
  const GUIDE_KEY = 'nuoithucung.guide';
  const learned = new Set();
  let hinted = 0; // seconds the current one has been up
  try {
    for (const name of JSON.parse(localStorage.getItem(GUIDE_KEY)) || []) learned.add(name);
  } catch { /* storage blocked or damaged: shows them again */ }
  const firstHint = () => Object.keys(FIRST_HINTS).find(name => !learned.has(name));
  const idleHint = () => FIRST_HINTS[firstHint()] || HINT;
  function learn(name) {
    if (learned.has(name)) return;
    const showing = told === idleHint();
    learned.add(name);
    hinted = 0;
    try {
      localStorage.setItem(GUIDE_KEY, JSON.stringify([...learned]));
    } catch { /* storage blocked: lasts until the page is closed */ }
    if (showing) tell(idleHint());
  }
  function passHint(dt) {
    if (!firstHint() || calm || told !== idleHint()) return;
    hinted += dt;
    if (hinted > FIRST_HINT_TIME) learn(firstHint());
  }
  function tell(text) {
    told = text;
    hint.textContent = Pet.say(tr(text, { toy: toy().name }));
  }
  const B = BEHAVIOR;
  const DEPTH = 1.6; // going up/down the screen covers more ground than it looks
  const FACE_VIEWER = 0.6;
  const STEP = 1 / 240; // longest step for the springs

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const ramp = ([from, to], v) => {
    const k = clamp((v - from) / (to - from), 0, 1);
    return k * k * (3 - 2 * k);
  };
  // damping 1 settles straight away, below 1 wobbles a little
  const spring = value => ({ value, speed: 0 });
  function pull(s, error, rate, damping, dt) {
    s.speed += (rate * rate * error - 2 * damping * rate * s.speed) * dt;
    s.value += s.speed * dt;
  }

  let width = 0, height = 0, scale = 1;
  const pointer = { x: 0, y: 0 };
  const vx = spring(0), vy = spring(0); // eased velocity, pixels per second
  const x = spring(0), y = spring(0), yaw = spring(FACE_VIEWER);
  const tail = spring(0), ear = spring(0), bend = spring(0), look = spring(0);
  const weight = {}; // how much of each clip is showing
  for (const name in DOG_CLIPS) weight[name] = spring(name === 'stand' ? 1 : 0);

  let heading = FACE_VIEWER; // where the dog wants to face
  let chasing = false;
  let barkAt = -100;
  let cycle = 0, idle = 0, time = 0, last = 0, rest = 0, saveAt = 5;

  function resize() {
    const ratio = Math.min(2, window.devicePixelRatio || 1); // sharper costs phones a lot and hardly shows
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    for (const layer of [under, over]) {
      layer.canvas.width = Math.round(width * ratio);
      layer.canvas.height = Math.round(height * ratio);
      layer.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    scale = clamp(Math.min(width, height) / 400, 1.15, 2);
    Yard.resize(width, height, scale, ratio);
    keepBallInside();
    if (inBed) {
      x.value = Yard.bed().x - 9 * scale;
      y.value = Yard.bed().y;
    }
  }

  // The spot on the ground under the pointer, kept inside the screen.
  function goal() {
    return {
      x: clamp(pointer.x, 62 * scale, Math.max(62 * scale, width - 62 * scale)),
      y: Math.min(lowest(), Math.max(Yard.top(), pointer.y + 25 * scale))
    };
  }

  // The dog stays above the buttons.
  function lowest() {
    return Math.max(Yard.top(), height - bar.offsetHeight - 22 - 8 * scale);
  }

  // Like scale, but for a grown dog a bit more
  const grown = spring(Care.age().index / (CARE.ages.length - 1));
  const big = () => scale * (1 + 0.12 * grown.value);

  // Where the pet goes by itself
  const SPOTS_TO_BE = {
    window: () => ({ x: Room.windowX, y: Yard.top() }),
    rug: () => ({ x: width * 0.45, y: Math.min(lowest(), Yard.horizon() + (height - Yard.horizon()) * 0.42) }),
    lamp: () => ({ x: Room.lampX + 38 * scale, y: Yard.top() + 12 * scale }),
    umbrella: () => Yard.bed()
  };
  const ownSpot = () => (Whims.spot && !play ? SPOTS_TO_BE[Whims.spot]() : null);

  // Runs after the ball, or chases the pointer from a distance and stops next to it.
  function move(dt) {
    const spot = ownSpot();
    const stays = HOLDS.has(play) || (play === 'eat' && !food) || (!play && y.value > lowest() + 3 * scale) || (Whims.name && !Whims.chasing && !spot) || belly.value > 0.12; // only makes room for the buttons, or first gets up off its back
    const hunting = Whims.chasing;
    const after = ['chase', 'eat', 'bed', 'tug', 'game'].includes(play) || stays || hunting || Boolean(spot);
    if (play === 'walk') return stroll(dt);
    const to = play === 'game' ? { x: goal().x, y: lowest() } : stays ? { x: x.value, y: Math.min(y.value, lowest()) }
      : play === 'bed' ? Yard.bed()
      : play === 'tug' ? beside(ball, tugging ? 30 : 12)
      : spot ? spot
      : hunting ? beside(Whims.butterfly, -14)
      : after ? beside(play === 'eat' ? bowl : ball) : goal();
    const dx = to.x - x.value, dy = to.y - y.value;
    const distance = Math.hypot(dx, dy) / scale;
    const stop = after ? 2 : B.stopDistance;
    const start = after || play === 'return' ? stop : B.startDistance;
    chasing = !STAYS.has(play) && !inBed && !(food && eaten) && !caught() && distance > (chasing ? stop : start);
    near = distance;
    // Fast when far away, slowing down on the way in
    const top = play === 'game' ? CATCH.runSpeed : tugging ? 30 + distance : spot ? (Rain.on ? 170 : 75) : after ? BALL.chaseSpeed : B.maxSpeed;
    const pace = chasing ? clamp((distance - stop) * (after ? 2.6 : B.slowDown), tugging ? 5 : after ? 50 : B.minSpeed, top) : 0;
    const k = pace / (distance || 1);
    pull(vx, dx * k - vx.value, B.paceRate, 1, dt);
    pull(vy, dy * k - vy.value, B.paceRate, 1, dt);
    x.speed = vx.value;
    y.speed = vy.value;
    x.value += x.speed * dt;
    y.value += y.speed * dt;
  }

  // On a walk the pet stays put sideways and the street moves.
  const strolling = spring(0); // dog units per second, below 0 = walking back
  let way = 1;                 // which way it faces: 1 = onwards, -1 = back
  const lane = () => clamp((y.value - Yard.top()) / Math.max(1, lowest() - Yard.top()), 0, 1);

  function stroll(dt) {
    const lead = (pointer.x - x.value) / scale, far = Math.abs(lead) - 30;
    // There is less room on the left, so it speeds up sooner that way
    let wanted = far > 0 ? Math.sign(lead) * clamp(far * (lead > 0 ? 1.6 : 3), 40, WALK.topSpeed) : 0;
    wanted = Math.max(wanted, -4 * Walk.trip); // slows down to a stop where the walk began
    if (Math.abs(strolling.value) > 14) way = Math.sign(strolling.value);
    pull(strolling, wanted - strolling.value, 5, 1, dt);
    const speed = (to, from, most) => clamp((to - from) * 3, -most * scale, most * scale);
    pull(vx, speed(width * 0.32, x.value, 190) - vx.value, B.paceRate, 1, dt);
    pull(vy, speed(goal().y, y.value, 90) - vy.value, B.paceRate, 1, dt);
    x.speed = vx.value;
    y.speed = vy.value;
    x.value += x.speed * dt;
    y.value += y.speed * dt;
    chasing = false;
    for (const kind of Walk.step(strolling.value * dt, way, lane(), time)) {
      Sound.play('ding');
      if (kind === 'gift') return finishWalk();
      Care.add('fun', WALK.fun);
      Care.add('food', Walk.finds[kind].food);
      addHeart();
      tell(tr('{dog} đã nhặt được {count} món.', { count: Walk.count }));
    }
    showCare();
  }

  function finishWalk() {
    const things = Walk.count, present = Care.findPresent();
    Care.add('fun', WALK.funEnd);
    changePlace();
    setPlay(null);
    for (let i = 0; i < 6; i++) addHeart();
    tell(present
      ? tr('Về tới nhà. Quà hôm nay là {what}, đã cất vào sổ 📖 ({count}).', { what: present.label, count: `${Care.found.length}/${Object.keys(PRESENTS).length}` })
      : tr('Về tới nhà. {dog} nhặt được {count} món.', { count: things }));
  }

  // Just the pet and the scenery: every bar, text and button goes away except this one.
  let calm = false;
  const calmButton = document.getElementById('calm');
  function setCalm(on) {
    // These cannot go on without their buttons
    if (on && (STEPS[play] || play === 'brush' || play === 'train' || (play === 'eat' && !food))) setPlay(null);
    if (!on && play === 'breathe') setPlay(null);
    if (!on) {
      say('');
      borrowed = false;
    }
    calm = on;
    document.body.classList.toggle('calm', on);
    calmButton.setAttribute('aria-pressed', String(on));
    calmButton.title = tr(on ? 'Hiện lại các nút' : 'Ngắm');
    calmButton.setAttribute('aria-label', calmButton.title);
    resize(); // the ground reaches down to the buttons, or to the edge without them
  }
  calmButton.addEventListener('click', () => setCalm(!calm));
  window.addEventListener('keydown', e => { 
    if (e.key !== 'Escape' || !calm) return;
    if (play === 'breathe') setPlay(null);
    else setCalm(false);
  });

  // Indoors or outdoors, with a short fade
  let veil = 0;
  const showPlace = () => Yard.show(Care.facts.place, Care.shelf().map(key => PRESENTS[key].icon), Care.room, JSON.stringify({ ...Pet.snapshot(), name: '' }));
  document.addEventListener('roomchange', () => showPlace());
  function changePlace() {
    veil = 1;
    Whims.leave();
    showPlace();
  }

  function playCatch(dt) {
    if (play !== 'game') return;
    const before = Math.ceil(Catch.left);
    const head = { x: x.value, y: y.value - 55 * big() };
    for (const kind of Catch.step(dt, head, width, y.value, scale)) {
      if (kind === 'sock') Sound.play('sneeze');
      else {
        Sound.play('chew');
        Care.add('food', 1);
      }
      caughtAt = time;
    }
    if (Math.ceil(Catch.left) !== before) {
      tell(tr('Điểm: {score} · Còn {time} giây', { score: Catch.score, time: Math.ceil(Catch.left) }));
      showCare();
    }
    if (Catch.left > 0) return;
    const { score } = Catch, record = score > Care.facts.best;
    if (record) Care.facts.best = score;
    Care.add('fun', Math.min(25, score));
    setPlay(null);
    for (let i = 0; i < 5; i++) addHeart();
    Sound.play('ding');
    tell(tr(record ? 'Kỷ lục mới: {score} điểm.' : 'Được {score} điểm. Kỷ lục là {best} điểm.', { score, best: Care.facts.best }));
  }

  function step(dt) {
    time += dt;
    veil = Math.max(0, veil - dt * 2);
    move(dt);
    moveBall(dt);
    playFetch(dt);
    feelPetting(dt);
    breathe(dt);
    tug(dt);
    eat(dt);
    bathe(dt);
    playCatch(dt);
    if (play === 'dizzy' && time - dizzyAt > CARE.dizzyTime) setPlay(null);
    tufts = tufts.filter(t => time - t.born < 1.6);
    Sound.hold('water', play === 'bath' && tool === 'rinse');
    Sound.hold('dryer', play === 'bath' && tool === 'dry');
    Sound.hold('waves', play === 'walk' && Walk.beach, 0.8);
    comeNear(dt);
    Room.step(dt, inBed);
    TV.step(dt, Care.facts.place === 'room' && play !== 'walk');
    Rain.step(dt);
    Sound.hold('rain', Rain.on || TV.rains, 0.8);
    if ((Rain.on || TV.rains) && Math.random() < 6 * dt) Sound.play('drop');
    if (play === 'bed' && weight.sleep.value > 0.9 && time > snoreAt) {
      snoreAt = time + 3.2;
      Sound.play('snore');
    }
    const sadNow = !play && !petted && Care.wants();
    pull(sad, (sadNow ? 1 : 0) - sad.value, 5, 1, dt);
    if (play === 'bed' && near < 4) inBed = true;
    if (inBed) { // settles in the middle of the cushion; its head sticks out to the right
      const k = 1 - Math.exp(-5 * dt), spot = Yard.bed();
      x.value += (spot.x - 9 * scale - x.value) * k;
      y.value += (spot.y - y.value) * k;
    }
    train();
    growUp(dt);
    pull(hush, (inBed ? 1 : 0) - hush.value, 4, 1, dt);
    if (play !== 'walk') strolling.value = strolling.speed = 0;
    const pace = Math.hypot(x.speed / scale + strolling.value, y.speed / scale);
    const barking = time - barkAt < DOG_CLIPS.bark.duration;

    // What to do
    const free = !barking && !play && !petted && !toysOpen;
    idle = (pace > 8 && !Whims.name) || !free ? 0 : idle + dt;
    if (Whims.name && Math.hypot(pointer.x - leftAt.x, pointer.y - leftAt.y) > 60 * scale) Whims.stop(); // called away
    if (!Whims.name) leftAt = { x: pointer.x, y: pointer.y };
    const own = ownSpot();
    Whims.step(dt, time, {
      away: own ? Math.hypot(own.x - x.value, own.y - y.value) / scale : 0,
      free: free && (pace < 8 || Boolean(Whims.name)), idle, cheerful: !sadNow, outdoors: Care.facts.place !== 'room', near: near < 40,
      area: { left: 0, right: width, top: Yard.top(), bottom: lowest(), scale }
    });
    let walk = ramp(B.walkFrom, pace), run = ramp(B.runFrom, pace);
    const turning = (doing('spin') && trickShare(0.1, 0.9) % 1 > 0) || Whims.turning;
    const jumping = doing('hoop') && trickShare(0.15, 0.85) % 1 > 0;
    if (turning || jumping) walk = 1;
    if (jumping) run = 1;
    const still = inBed || (play === 'dizzy' && dizzyShare(0.3, 0.4) * (1 - dizzyShare(0.72, 0.8)) > 0.5) ? 'sleep'
      : play === 'train' ? (trick && trick.good ? TRICKS[trick.name].from : bellyUp() ? 'sleep' : 'sit')
      : bellyUp() ? 'sleep'
      : petted || play === 'breathe' || play === 'brush' || play === 'vet' || play === 'eat' && !food || (play === 'bath' && !shaking()) ? 'sit'
      : Whims.from || (Whims.napping ? 'sleep' : idle > B.sitAfter ? 'sit' : 'stand');
    for (const name in weight) {
      let wanted = 0;
      if (name === 'run') wanted = walk * run;
      else if (name === 'walk') wanted = walk * (1 - run);
      else if (name === 'bark') wanted = barking ? 1.5 * (1 - walk) : 0;
      else if (name === still) wanted = 1 - walk;
      if (name === 'stand' && still === 'bark') wanted = 0.01;
      const w = weight[name];
      pull(w, wanted - w.value, name === 'sit' || name === 'sleep' ? 9 : 16, 1, dt);
    }

    // Step cycles follow the distance covered, so paws do not slide
    const stride = name => 2 * DOG_CLIPS[name].reach / DOG_CLIPS[name].duty;
    const effort = turning ? 70 : jumping ? 190 : pace;
    const rate = effort / (stride('walk') + (stride('run') - stride('walk')) * run);
    cycle += dt * rate / (1 + (rate / B.maxCycles) ** 4) ** 0.25;

    // Facing
    if (play === 'walk') {
      heading = way * (Math.PI / 2 - 0.25);
      if (Math.abs(strolling.value) > 14) heading = Math.atan2(x.speed + strolling.value * scale, y.speed * DEPTH);
      rest = 0;
    } else if (doing('hoop')) {
      heading = trick.side * Math.PI / 2;
      rest = 0;
    } else if (play === 'watch' || play === 'tug' || play === 'chase' || caught()) {
      heading = Math.atan2(ball.x - x.value, (ball.y - y.value) * DEPTH);
      rest = 0;
    } else if (play === 'eat' && food) {
      heading = Math.atan2(bowl.x - x.value, (bowl.y - y.value) * DEPTH);
      rest = 0;
    } else if (play === 'breathe') { // nearly from the front, where the chest shows
      heading = (wrap(yaw.value) < 0 ? -1 : 1) * 0.45;
      rest = 0;
    } else if (inBed || play === 'eat' || play === 'train' || play === 'brush' || play === 'vet' || play === 'dizzy') { // shows its face
      heading = !inBed && wrap(yaw.value) < 0 ? -FACE_VIEWER : FACE_VIEWER;
      rest = 0;
    } else if (pace > 14) {
      heading = Math.atan2(x.speed, y.speed * DEPTH);
      rest = 0;
    } else if (Whims.name === 'butterfly' && Whims.butterfly) {
      heading = Math.atan2(Whims.butterfly.x - x.value, (Whims.butterfly.y - y.value) * DEPTH + 20 * scale);
      rest = 0;
    } else if ((rest += dt) > 0.8 || Whims.name) {
      heading = (wrap(yaw.value) < 0 ? -1 : 1) * (Whims.turn || FACE_VIEWER);
    }
    const turn = wrap(heading - yaw.value);
    // Slow turn when settling, quick turn when following
    pull(yaw, clamp(turn, -1.8, 1.8), rest > 0.8 ? 5 : B.turnRate, 1, dt);

    // Follow-through: head leads the turn, hips and tail trail behind it
    // At rest the head glances at the pointer instead
    const glance = wrap(Math.atan2(pointer.x - x.value, (pointer.y + 50 * scale - y.value) * DEPTH) - yaw.value);
    const wanted = idle > 0.3 && !Whims.name && !Whims.napping
      ? clamp(glance, -0.6, 0.6) * clamp(3 - Math.abs(glance), 0, 1) // ignores what is right behind
      : clamp(turn, -0.9, 0.9) * 0.55;
    pull(look, wanted - look.value, 9, 1, dt);
    pull(bend, clamp(yaw.speed * 0.7, -6, 6) - bend.value, 13, 0.8, dt);
    pull(tail, clamp(yaw.speed * 0.13, -1, 1) - tail.value, 11, 0.35, dt);
    pull(ear, 0.25 * run + clamp(-y.speed / scale / 900, -0.1, 0.2) - ear.value, 13, 0.35, dt);
  }

  // ---------- Ball ----------

  // x, y is the spot on the floor (screen pixels), h the height above it.
  const ball = { x: 0, y: 0, h: 0, vx: 0, vy: 0, vh: 0, turn: 0 };
  // null = follow the pointer, 'watch' = ball in the hand,
  // 'chase' = run after it, 'return' = bring it back
  // 'tug' = pull the rope together,
  // and the care ones: 'eat', 'bath', 'brush', 'train', 'dizzy', 'bed',
  // 'vet', 'walk', 'game' and 'breathe'
  let play = null;
  const STAYS = new Set(['watch']); // does not walk
  const HOLDS = new Set(['bath', 'vet', 'brush', 'train', 'dizzy', 'breathe']); // only steps aside for the buttons
  const caring = () => HOLDS.has(play) || ['eat', 'bed', 'walk', 'game'].includes(play);
  const toy = () => TOYS[Care.facts.toy];
  let carried = null; // ball in the mouth: how far it still is from its place there
  let near = 0;       // distance to where the dog is heading, in dog units
  let close = 0;      // seconds spent right next to the ball
  const reach = spring(0);
  const caught = () => play === 'return' && time - caughtAt < 0.18;
  let caughtAt = -100;

  // Where to stand so that the mouth, not the belly, ends up at the spot.
  function beside(spot, gap = 0) {
    const angle = Math.atan2(spot.x - x.value, (spot.y - y.value) * DEPTH);
    return {
      x: spot.x - Math.sin(angle) * (44 + gap + Dog.longer + 8 * grown.value) * big(),
      y: spot.y - Math.cos(angle) * (44 + gap + Dog.longer + 8 * grown.value) * big() / DEPTH
    };
  }

  const floor = () => ({
    left: 14 * scale, right: width - 14 * scale,
    top: Yard.top(), bottom: height - bar.offsetHeight - 22 - 8 * scale
  });

  function keepBallInside() {
    const f = floor();
    if (ball.x < f.left || ball.x > f.right) ball.vx *= -toy().bounce;
    if (ball.y < f.top || ball.y > f.bottom) ball.vy *= -toy().bounce;
    ball.x = clamp(ball.x, f.left, f.right);
    ball.y = clamp(ball.y, f.top, Math.max(f.top, f.bottom));
  }

  function holdBall() {
    ball.vx = ball.vy = ball.vh = 0;
    ball.x = pointer.x;
    ball.y = pointer.y + (24 + BALL.radius) * scale;
    keepBallInside();
    ball.h = Math.max(0, ball.y - BALL.radius * scale - pointer.y);
  }

  function throwBall(speedX, speedY) {
    const speed = Math.hypot(speedX, speedY), most = toy().maxThrow * scale;
    const k = speed > most ? most / speed : 1;
    ball.vx = speedX * k;
    ball.vy = speedY * k * 0.7;
    ball.vh = speed * k * 0.45;
    play = 'chase';
    close = 0;
  }

  function moveBall(dt) {
    if (carried || play === 'watch' || play === 'tug') return;
    const beforeX = ball.x;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.h += ball.vh * dt;
    ball.vh -= toy().gravity * scale * dt;
    if (ball.h <= 0) {
      if (ball.vh < -45 * scale) Sound.play('bounce', Math.min(1, -ball.vh / scale / 260));
      ball.h = 0;
      ball.vh = ball.vh < -45 * scale ? -ball.vh * toy().bounce : 0;
      const slow = Math.exp(-toy().roll * dt);
      ball.vx *= slow;
      ball.vy *= slow;
      if (Math.hypot(ball.vx, ball.vy) < 5 * scale) ball.vx = ball.vy = 0;
    }
    keepBallInside();
    ball.turn += (ball.x - beforeX) / (BALL.radius * scale);
  }

  function playFetch(dt) {
    let down = 0;
    if (play === 'chase' && ball.h < 16 * scale && near < 30) {
      down = 1;
      close += dt;
      const mouth = Dog.mouthAt(currentPose(), yaw.value);
      const gapX = (ball.x - x.value) / scale - mouth[0];
      const gapY = (y.value - ball.y + ball.h) / scale + BALL.radius - mouth[1];
      if (Math.hypot(gapX, gapY) < 14 || close > 1.4) {
        carried = { x: gapX, y: gapY };
        play = 'return';
        caughtAt = time;
        Care.add('fun', CARE.funCatch);
        ball.vx = ball.vy = ball.vh = 0;
      }
    } else if (caught() || (food && eaten)) down = 1;
    pull(reach, down - reach.value, 15, 1, dt);

    if (!carried) return;
    const settle = Math.exp(-14 * dt); // the ball slides into place in the mouth
    carried.x *= settle;
    carried.y *= settle;
    const slow = Math.hypot(x.speed, y.speed) < 14 * scale;
    if (play === 'return' && !caught() && !chasing && slow) dropBall();
  }

  function dropBall() {
    const mouth = Dog.mouthAt(currentPose(), yaw.value);
    const ahead = Math.cos(yaw.value);
    ball.x = x.value + mouth[0] * scale;
    ball.y = y.value + ahead * 15 * scale + 2;
    ball.h = Math.max(0, ball.y - y.value + (mouth[1] - BALL.radius) * scale);
    ball.vx = Math.sin(yaw.value) * 30 * scale;
    ball.vy = ahead * 14 * scale;
    ball.vh = 0;
    carried = null;
    play = null;
    keepBallInside();
  }

  // ---------- Tug of war ----------

  let tugging = false; // the dog has the other end of the rope
  let pulled = 0;      // 0 to 1: when full, the dog wins
  let growlAt = 0;

  function tug(dt) {
    if (play !== 'tug') {
      tugging = false;
      return;
    }
    if (!tugging) {
      if (near > 10) return;
      tugging = true;
      pulled = 0;
    }
    pulled += dt * 0.04;
    if (time > growlAt) {
      growlAt = time + 0.75;
      Sound.play('growl');
    }
    if (pulled >= 1) winRope();
  }

  function winRope() {
    carried = { x: 0, y: 0 };
    play = 'return';
    caughtAt = time;
    tugging = false;
    Care.add('fun', CARE.funCatch);
    for (let i = 0; i < 3; i++) addHeart();
  }

  let lightNow = null; // on the pet and the toys, see Effects.light
  // A colour in that light; much = how strongly it shows, as the white edges take on less of it
  const lit = (hex, much = 1) => `rgb(${lightNow.bright.map((v, i) => Math.min(255, Math.round(parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) * (1 + (v - 1) * much)))).join()})`;
  const litEdge = () => lit(DOG_COLORS.sticker, 0.55);

  function drawRope() {
    const mouth = Dog.mouthAt(currentPose(), yaw.value);
    const mx = x.value + mouth[0] * scale, my = y.value - mouth[1] * scale;
    const sag = 10 * scale * (1 - pulled);
    ctx.save();
    ctx.lineCap = 'round';
    for (const [extra, colour] of [[5, litEdge()], [0, lit(toy().color)]]) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = (4.5 + extra) * scale;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.quadraticCurveTo((mx + pointer.x) / 2, (my + pointer.y) / 2 + sag, pointer.x, pointer.y);
      ctx.stroke();
      circle(pointer.x, pointer.y, (4.5 + extra / 2) * scale, colour);
    }
    ctx.restore();
  }

  // Outline of the toy lying on the ground; grow = extra width for the sticker edge
  function toyShape(grow, r) {
    const kind = Care.facts.toy;
    ctx.beginPath();
    if (kind === 'ball') ctx.arc(0, 0, r + grow, 0, Math.PI * 2);
    else if (kind === 'disc') ctx.ellipse(0, r * 0.4, r * 1.7 + grow, r * 0.62 + grow, 0, 0, Math.PI * 2);
    else {
      const knob = kind === 'bone' ? 3.2 : 3.8, thick = kind === 'bone' ? 2.4 : 2.1, half = kind === 'bone' ? 9 : 10;
      ctx.roundRect(-half, r * 0.4 - thick - grow, half * 2, (thick + grow) * 2, thick);
      for (const side of [-1, 1]) for (const dy of kind === 'bone' ? [-2.4, 2.4] : [0]) {
        ctx.moveTo(side * half + knob + grow, r * 0.4 + dy);
        ctx.arc(side * half, r * 0.4 + dy, knob + grow, 0, Math.PI * 2);
      }
    }
    ctx.fill();
  }

  function drawBall() {
    if (tugging) return;
    const r = BALL.radius, up = ball.h / scale;
    ctx.save();
    ctx.translate(ball.x, ball.y);
    ctx.scale(scale, scale);
    ctx.fillStyle = `rgba(${DOG_COLORS.shadow}, ${0.24 / (1 + up / 40)})`;
    ctx.beginPath();
    ctx.ellipse(2, 0, r * (1.15 + up / 120), r * (0.5 + up / 240), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(0, -up - r);
    ctx.fillStyle = litEdge();
    toyShape(2.6, r);
    ctx.fillStyle = lit(toy().color);
    toyShape(0, r);
    if (Care.facts.toy !== 'ball') {
      if (Care.facts.toy === 'disc') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(0, r * 0.3, r * 1.1, r * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }
    ctx.clip();
    ctx.save();
    ctx.rotate(ball.turn);
    ctx.strokeStyle = lit(DOG_COLORS.sticker);
    ctx.lineWidth = 1.3;
    for (const side of [1, -1]) {
      ctx.beginPath();
      ctx.arc(side * r * 1.35, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    const shade = ctx.createRadialGradient(-r * 0.4, -r * 0.5, r * 0.3, 0, 0, r * 1.1);
    shade.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
    shade.addColorStop(0.5, 'rgba(90, 80, 0, 0)');
    shade.addColorStop(1, 'rgba(90, 80, 0, 0.35)');
    ctx.fillStyle = shade;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }

  // ---------- Petting ----------

  let strokes = 0;     // how much the dog was stroked lately
  let leftAt = { x: 0, y: 0 }; // where the pointer was when the pet began something by itself
  let petted = false;
  let heartAt = 0;
  let hearts = [];
  const happy = spring(0);
  let spot = null;     // the place being stroked: { name, side }
  let rubbed = 0;      // how much another place was stroked since
  let shown = null;    // the pose on the screen
  const chin = spring(0), lean = spring(0), belly = spring(0), thrill = spring(0);
  const found = new Set(); // kinds whose favourite place was found since the page was opened
  const strokable = () => !play || (play === 'train' && !trick); // also between two tricks
  const favourite = () => petted && spot && spot.name === Pet.kind.loves;
  const bellyUp = () => favourite() && spot.name === 'belly';

  // Moves on to another place only after some strokes there, so it does not flicker in between.
  function stroke(e, amount) {
    strokes = Math.min(B.petFrom * 2, strokes + amount);
    if (!shown || bellyUp()) return; // on its back everything is belly
    const next = Dog.spotAt(shown, yaw.value, (e.clientX - x.value) / scale, (y.value - e.clientY) / scale);
    if (spot && next.name === spot.name && next.side === spot.side) rubbed = 0;
    else if ((rubbed += amount) > B.petSpot) {
      spot = next;
      rubbed = 0;
    }
  }

  function feelSpot(dt) {
    if (strokes === 0) spot = null;
    const at = name => (petted && spot && spot.name === name ? 1 : 0), loved = favourite();
    pull(chin, at('chin') - chin.value, 7, 1, dt);
    pull(lean, (at('ear') && spot.side) - lean.value, 7, 1, dt);
    pull(belly, (bellyUp() ? 1 : 0) - belly.value, 6, 1, dt);
    pull(thrill, (loved ? 1 : 0) - thrill.value, 6, 1, dt);
    if (loved) Care.add('fun', CARE.funSpot * dt);
    if (loved && !found.has(Pet.kind)) {
      found.add(Pet.kind);
      const news = tr('Hóa ra {dog} thích được {what} nhất.', { what: SPOTS[spot.name] });
      tell(news);
      setTimeout(() => { if (told === news) tell(play === 'train' ? CARE_ACTIONS.train.hint : idleHint()); }, 7000);
    }
  }

  // What the place being stroked does to the pose
  function poseSpot(p) {
    const kind = Pet.kind, joy = clamp(thrill.value, 0, 1), up = clamp(belly.value, 0, 1), sitting = joy * (1 - up);
    p.headPitch += 0.38 * chin.value * (1 - up);
    p.headRoll -= 0.3 * lean.value;       // into the hand
    p.ear += 0.12 * Math.abs(lean.value);
    if (up > 0.001) {                     // on its back, paws in the air
      p.roll = Math.PI * up + 0.12 * Math.sin(time * 5) * up;
      ['fl', 'fr', 'bl', 'br'].forEach((leg, i) => {
        p[leg + 'Y'] += 3.5 * Math.sin(time * 6 + i * 1.7) * up;
        p[leg + 'Z'] += (i < 2 ? -8 : 3) * up;
      });
      p.zzz = 0;
      p.mouth = Math.max(p.mouth, 0.4 * up);
      p.tongue = Math.max(p.tongue, 0.7 * up);
    }
    if (kind.feline) {                    // kneads
      p.flY += 4 * Math.max(0, Math.sin(time * 5)) * sitting;
      p.frY += 4 * Math.max(0, -Math.sin(time * 5)) * sitting;
    } else if (kind.hops) {               // melts into the floor, ears back
      p.headY -= 7 * sitting;
      p.chestY -= 5 * sitting;
      p.ear += 0.5 * sitting;
    } else {                              // a hind leg kicks along, with breaks
      const leg = Math.sin(yaw.value) < 0 ? 'bl' : 'br';
      const kick = Math.sin(time * 2.2) > -0.5 ? 1 : 0.1;
      p[leg + 'Y'] += (3 + 3 * Math.sin(time * 30)) * kick * sitting;
    }
  }

  function feelPetting(dt) {
    const left = !onDog({ clientX: pointer.x, clientY: pointer.y }, 25); // the hand is gone, not just at the edge
    strokes = Math.max(0, strokes - B.petFade * (left ? 6 : 1) * dt);
    petted = strokable() && strokes > (petted ? 15 : B.petFrom);
    pull(happy, (petted ? 1 : 0) - happy.value, 8, 1, dt);
    if (petted) {
      Care.add('fun', CARE.funPet * dt);
      learn('stroke');
    }
    passHint(dt);
    if (petted && time > heartAt) {
      heartAt = time + (favourite() ? 0.2 : 0.35);
      addHeart();
    }
    hearts = hearts.filter(h => time - h.born < 1.4);
    feelSpot(dt);
  }

  function addHeart() {
    hearts.push({ x: x.value + (Math.random() - 0.5) * 50 * scale, y: y.value - (66 + 8 * grown.value) * big(), born: time });
  }

  function drawHearts() {
    for (const heart of hearts) {
      const t = (time - heart.born) / 1.4;
      const size = 6.5 * scale * Math.min(1, t * 6);
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1 - t) * 2.5);
      ctx.translate(heart.x + Math.sin(t * 7 + heart.born) * 5 * scale, heart.y - 34 * scale * t);
      ctx.scale(size, size);
      ctx.beginPath();
      ctx.moveTo(0, 1);
      ctx.bezierCurveTo(-1.6, 0, -1.2, -1.2, -0.5, -1.1);
      ctx.bezierCurveTo(-0.2, -1.05, 0, -0.8, 0, -0.55);
      ctx.bezierCurveTo(0, -0.8, 0.2, -1.05, 0.5, -1.1);
      ctx.bezierCurveTo(1.2, -1.2, 1.6, 0, 0, 1);
      ctx.closePath();
      ctx.lineJoin = 'round';
      ctx.lineWidth = 0.55;
      ctx.strokeStyle = DOG_COLORS.sticker;
      ctx.stroke();
      ctx.fillStyle = DOG_COLORS.tongue;
      ctx.fill();
      ctx.restore();
    }
  }

  // ---------- Breathing together ----------

  const breatheButton = document.getElementById('breathe'), words = document.getElementById('breath');
  const settled = spring(0); // how much of the breathing pose shows
  let borrowed = false;    // the calm view is only on for this
  let breathAt = 0;        // when it began
  let quietAt = Infinity;  // when the last words go away
  let awake = null;        // keeps the phone's screen on

  function say(text) {
    if (text) words.textContent = Pet.say(text); // else it fades out with the old words
    words.classList.toggle('on', Boolean(text));
    quietAt = Infinity;
  }

  function startBreathing() {
    if (carried) dropBall();
    strokes = 0;
    setPlay('breathe');
    if (!calm) {
      setCalm(true);
      borrowed = true;
    }
    breathAt = time;
    say(BREATH.start);
    if (navigator.wakeLock) {
      navigator.wakeLock.request('screen').then(lock => {
        if (play === 'breathe') awake = lock;
        else lock.release();
      }).catch(() => {}); // not allowed: the screen may go dark
    }
  }
  breatheButton.addEventListener('click', startBreathing);

  function stopBreathing() {
    say('');
    if (borrowed) setCalm(false);
    if (awake) awake.release().catch(() => {});
    awake = null;
  }

  // 0 = breathed out, 1 = full. Slow at both ends
  function lungs() {
    const t = time - breathAt - BREATH.settle;
    if (t < 0) return 0;
    const at = t % (BREATH.inhale + BREATH.exhale);
    const share = at < BREATH.inhale ? at / BREATH.inhale : 1 - (at - BREATH.inhale) / BREATH.exhale;
    return (1 - Math.cos(Math.PI * share)) / 2;
  }

  function breathe(dt) {
    const on = play === 'breathe';
    pull(settled, (on ? 1 : 0) - settled.value, 4, 1, dt);
    if (time > quietAt) stopBreathing();
    if (!on) return;
    const length = BREATH.inhale + BREATH.exhale, t = time - breathAt - BREATH.settle;
    if (t < 0) return;
    if (t >= BREATH.rounds * length) {
      const back = borrowed;
      borrowed = false; // stays calm until the last words are gone
      setPlay(null);
      borrowed = back;
      Whims.start('stretch');
      say(BREATH.end);
      quietAt = time + 7;
    } else if (t < BREATH.spoken * length) {
      const word = BREATH.words[t % length < BREATH.inhale ? 0 : 1];
      if (words.textContent !== word) say(word);
    } else if (words.classList.contains('on')) say('');
  }

  // Sits with its eyes closed; chest, shoulders and head rise with every breath
  function poseBreathing(p) {
    const on = clamp(settled.value, 0, 1);
    if (on < 0.001) return;
    const air = on * lungs();
    for (const part of ['headYaw', 'headRoll', 'tailSide', 'mouth', 'tongue', 'eye']) p[part] *= 1 - on;
    p.tailSide += 0.5 * on;
    p.chestY += 3 * air;
    p.headY += 6.5 * air - 1.5 * on;
    p.headZ -= air;
    p.headPitch += 0.24 * air - 0.12 * on;
    p.ear += 0.06 * air;
    p.breath = air;
  }

  // ---------- Care ----------

  const bowl = { x: 0, y: 0 };
  let eaten = 0;      // seconds of eating so far
  let chewAt = 0, scrubAt = 0, snoreAt = 0; // when each sound may play next
  let food = null;    // what is in the bowl; null while choosing
  let toysOpen = false;
  let group = null;   // which of CARE_GROUPS is open
  let foam = [];      // soap bubbles, placed relative to the dog
  let drops = [];     // water flying off
  let shakeAt = -10;
  let inBed = false;  // reached the cushion
  const sad = spring(0), hush = spring(0); // hush = the view gets dimmer while the pet sleeps

  function setPlay(next) {
    play = next;
    food = null;
    toysOpen = false;
    const home = Object.keys(CARE_GROUPS).find(name => CARE_GROUPS[name].actions.includes(next));
    if (home) group = home;                 // the button to stop it has to be there
    else if (group !== 'care') group = null; // more care often follows
    foam = [];
    if (next !== 'bed') inBed = false;
    near = Infinity;
    Care.asleep = next === 'bed';
    document.getElementById('open-book').hidden = next === 'walk' || next === 'game'; // those do not pause
    document.getElementById('open-help').hidden = next === 'walk' || next === 'game';
    calmButton.hidden = next === 'game'; // needs its score
    document.body.classList.toggle('scoring', next === 'game'); // so do the texts on a phone
    breatheButton.hidden = ['walk', 'game', 'bed'].includes(next); // it would cover the cushion on a phone
    if (next !== 'breathe') stopBreathing();
    tool = null;
    tell((CARE_ACTIONS[next] && CARE_ACTIONS[next].hint) || idleHint());
    trick = null;
    brushed = 0;
    showCare();
    showTools();
    showTricks();
    Care.save();
  }

  // Opens a group, or closes it when it is open already and nothing in it is going on
  function openGroup(name) {
    if (name === 'care') learn('care');
    const stays = CARE_GROUPS[name].actions.includes(play);
    group = group === name && !stays ? null : name;
    toysOpen = false;
    showCare();
    if (!carried) keepBallInside(); // not under the buttons
  }

  function closeGroup() {
    if (!group && !toysOpen) return;
    group = null;
    toysOpen = false;
    showCare();
  }

  // The button that started what is going on
  const running = () => (play === 'walk' && Walk.beach ? 'beach' : play);

  function showCare() {
    careMenu.hidden = !group;
    for (const b of groupMenu.children) b.setAttribute('aria-expanded', String(b.dataset.group === group));
    for (const b of careMenu.children) {
      const name = b.dataset.action;
      b.hidden = !group || !CARE_GROUPS[group].actions.includes(name) || (name === 'decor' && Care.facts.place !== 'room');
      b.setAttribute('aria-pressed', String(name === running() || (name === 'toys' && toysOpen)));
      b.style.setProperty('--done', `${Math.round(100 * (name !== running() ? 0 : name === 'brush' ? brushed : play === 'walk' ? Walk.share : name === 'game' ? 1 - Catch.left / CATCH.time : 0))}%`);
      if (name === 'home') b.replaceChildren(...faceOf(Care.facts.place === 'room' ? { icon: '🌳', label: tr('Ra sân') } : CARE_ACTIONS.home));
    }
    foodMenu.hidden = play !== 'eat' || Boolean(food);
    for (const b of foodMenu.children) b.classList.toggle('loved', Care.facts.tasted && b.dataset.food === Care.facts.favourite);
    toyMenu.hidden = !toysOpen;
    for (const b of toyMenu.children) b.setAttribute('aria-pressed', String(b.dataset.toy === Care.facts.toy));
  }

  // Picture and text of a care button
  function faceOf({ icon, label }) {
    const picture = document.createElement('span');
    picture.textContent = icon;
    return [picture, label];
  }

  function startCare(name) {
    if (Door.moving || (play === 'eat' && food)) return; // let it finish
    if (name === 'toys') {
      const open = !toysOpen;
      if (caring()) setPlay(null);
      toysOpen = open;
      group = 'play';
      return showCare();
    }
    if (name === 'decor') return Decor.open();
    if (name === 'home') {
      const place = Care.facts.place === 'room' ? 'yard' : 'room';
      return Door.pass(() => {
        Care.facts.place = place;
        changePlace();
        veil = 0; // the door hides the change
        setPlay(null);
        if (place === 'room' && !learned.has('room')) {
          tell(ROOM_HINT);
          setTimeout(() => { if (told === ROOM_HINT) tell(idleHint()); }, 12000);
        }
      });
    }
    if (play === 'walk') changePlace(); // goes home
    if (running() === name) return setPlay(null);   // same button again = stop
    if (carried) dropBall();
    strokes = 0;
    const out = name === 'walk' || name === 'beach';
    if (out) Walk.start(name === 'beach');
    if (out) setPlay('walk');
    else if (STEPS[name]) startSteps(name);
    else setPlay(name);
    if (name === 'game') Catch.start();
    if (out) {
      way = 1;
      veil = 1;
      pointer.x = width * 0.32; // waits until the player leads the way
    }
  }

  function chooseToy(name) {
    if (play === 'watch' || play === 'tug') return;
    if (carried) dropBall();
    play = null;
    Care.facts.toy = name;
    Care.save();
    toysOpen = false;
    group = null;
    ball.vh = 90 * scale; // a little hop shows where the new toy is
    tell(toy().hint || idleHint());
    showCare();
  }

  function serve(name) {
    if (play !== 'eat' || food) return;
    const side = x.value < width / 2 ? 1 : -1; // where there is more room
    bowl.x = x.value + side * 85 * scale;
    bowl.y = Math.min(y.value + 3 * scale, height - bar.offsetHeight - 30);
    eaten = 0;
    near = Infinity;
    food = name;
    tell('{dog} đang ăn ngon lành.');
    showCare();
  }

  function eat(dt) {
    if (!food || (!eaten && near > 5)) return;
    eaten += dt;
    Care.add('food', FOODS[food].food * dt / CARE.mealTime);
    if (time > chewAt) {
      chewAt = time + 0.33;
      Sound.play('chew');
    }
    if (eaten < CARE.mealTime) return;
    const loved = food === Care.facts.favourite;
    for (let i = 0; i < (loved ? 8 : 3); i++) addHeart();
    if (loved) {
      Care.add('fun', CARE.funFavourite);
      Care.facts.tasted = true;
      Sound.play('ding');
    }
    const what = FOODS[food].label.toLowerCase();
    setPlay(null);
    if (loved) tell(tr('Hóa ra món {dog} thích nhất là {what}.', { what }));
  }

  // ---------- Brushing ----------

  let brushed = 0;    // 0 to 1
  let tufts = [];     // loose hair flying off
  let shineAt = -100;

  function brush(e, moved) {
    if (!onDog(e) || moved < 1) return;
    brushed += Math.min(moved, 40) / scale / CARE.brush;
    if (time > scrubAt) {
      scrubAt = time + 0.16;
      Sound.play('scrub');
      tufts.push({ x: e.clientX, y: e.clientY, side: Math.random() - 0.5, born: time });
    }
    if (brushed < 1) return showCare();
    Care.add('clean', CARE.cleanBrush);
    Care.add('fun', CARE.funBrush);
    for (let i = 0; i < 4; i++) addHeart();
    shineAt = time;
    Sound.play('ding');
    setPlay(null);
    tell('Lông {dog} mượt và bóng hẳn lên.');
  }

  function drawBrushing() {
    for (const t of tufts) {
      const age = (time - t.born) / 1.6;
      ctx.save();
      ctx.globalAlpha = 1 - age;
      ctx.translate(t.x + (t.side * 90 * age + 8 * Math.sin(age * 9)) * scale, t.y + (30 * age * age - 14 * age) * scale);
      ctx.rotate(t.side * 6 + age * 2);
      ctx.strokeStyle = Pet.fur;
      ctx.lineWidth = 1.7 * scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (const r of [3, 5]) {
        ctx.moveTo(r * scale, 0);
        ctx.arc(0, 0, r * scale, 0, 2.2);
      }
      ctx.stroke();
      ctx.restore();
    }
    const shine = time - shineAt;
    if (shine < 6) {
      for (let i = 0; i < 4; i++) {
        const t = (shine * 0.8 + i / 4) % 1;
        ctx.globalAlpha = Math.sin(Math.PI * t) * Math.min(1, 6 - shine);
        emoji('✨', x.value + Math.sin(i * 2.4 + Math.floor(shine * 0.8 + i / 4)) * 34 * big(), y.value - (20 + i * 15) * big(), 12);
      }
      ctx.globalAlpha = 1;
    }
    if (play !== 'brush') return;
    const spot = aimed ? pointer : { x: x.value + 58 * big(), y: y.value - 50 * big() };
    ctx.save();
    ctx.translate(spot.x, spot.y);
    ctx.rotate(-0.5);
    ctx.scale(scale, scale);
    for (const [extra, back, bristle] of [[2.6, DOG_COLORS.sticker, DOG_COLORS.sticker], [0, '#C98A4B', '#6B4630']]) {
      ctx.fillStyle = bristle;
      ctx.beginPath();
      ctx.roundRect(-13 - extra, -2, 26 + extra * 2, 9 + extra, 2);
      ctx.fill();
      ctx.fillStyle = back;
      ctx.beginPath();
      ctx.roundRect(-15 - extra, -7 - extra, 30 + extra * 2, 8 + extra * 2, 4);
      ctx.roundRect(12, -5.5 - extra, 24 + extra, 5 + extra * 2, 2.5);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------- Dizzy ----------

  let dizzyAt = -100;
  let shakes = [];    // recent pointer moves
  const dizzyShare = (from, to) => ramp([from, to], (time - dizzyAt) / CARE.dizzyTime);

  // Shaking the pointer hard from side to side makes the dog dizzy.
  function feelShaking(e, dx, moved) {
    shakes.push({ dx, moved, at: e.timeStamp });
    shakes = shakes.filter(s => e.timeStamp - s.at < 900);
    let turns = 0, before = 0, path = 0;
    for (const s of shakes) {
      path += s.moved;
      if (Math.abs(s.dx) < 3) continue;
      if (s.dx * before < 0) turns++;
      before = s.dx;
    }
    if (turns < 5 || path / scale < CARE.dizzyFrom || time - dizzyAt < CARE.dizzyTime + 3) return;
    shakes = [];
    strokes = 0;
    dizzyAt = time;
    setPlay('dizzy');
    tell('{dog} chóng mặt rồi, để yên một chút.');
    Sound.play('dizzy');
    Care.add('fun', 3);
  }

  function drawDizzy() {
    if (play !== 'dizzy') return;
    const lying = dizzyShare(0.3, 0.42) * (1 - dizzyShare(0.72, 0.85));
    ctx.globalAlpha = 1 - dizzyShare(0.85, 1);
    for (let i = 0; i < 4; i++) {
      const a = time * 4.5 + i * Math.PI / 2;
      emoji('⭐', x.value + (Math.cos(a) * 27 + lying * 16 * Math.sin(yaw.value)) * big(),
        y.value - (80 - 36 * lying - Math.sin(a) * 7) * big(), 14 + Math.sin(a) * 2);
    }
    ctx.globalAlpha = 1;
  }

  // ---------- Bath and vet: one tool after the other ----------

  let stage = 0;      // index of the step to do now
  let tool = null;    // what the pointer holds; null = the next button is waiting
  let progress = 0;   // of this step, 0 to 1
  let aimed = false;  // the pointer came back to the dog after pressing a button
  let beatAt = 0;
  let foamAtStart = 0, spray = 0, wet = 0;
  const shaking = () => time - shakeAt < CARE.shakeTime;

  const STEPS = { bath: BATH_STEPS, vet: VET_STEPS };
  let steps = BATH_STEPS;

  function startSteps(name) {
    steps = STEPS[name];
    toolMenu.replaceChildren();
    fillMenu(toolMenu, 'tool', steps.map(step => [step.tool, step]), takeTool);
    stage = progress = 0;
    shakeAt = -10;
    setPlay(name);
    takeTool(steps[0].tool);
  }

  function takeTool(name) {
    if (!STEPS[play] || steps[stage].tool !== name) return;
    tool = name;
    aimed = false;
    foamAtStart = foam.length;
    tell(steps[stage].hint);
    showTools();
  }

  function showTools() {
    toolMenu.hidden = !STEPS[play];
    if (!toolMenu.hidden) steps.forEach((step, i) => {
      const b = toolMenu.children[i];
      b.disabled = i !== stage;
      b.className = i === stage && !tool ? 'next' : '';
      b.setAttribute('aria-pressed', String(step.tool === tool));
      b.style.setProperty('--done', `${Math.round(i < stage ? 100 : i === stage ? progress * 100 : 0)}%`);
    });
  }

  function addDrop(dx, dy, vx, vy, r) {
    drops.push({ x: dx, y: dy, vx: vx * scale, vy: vy * scale, r, born: time, floor: y.value + (Math.random() * 14 - 4) * scale });
  }

  function finishStep() {
    const done = tool;
    stage++;
    progress = 0;
    tool = null;
    if (done === 'rinse') { // shakes the water off before drying
      foam = [];
      shakeAt = time;
      Sound.play('shake');
      for (let i = 0; i < 45; i++) {
        const side = Math.random() - 0.5;
        addDrop(x.value + side * 50 * scale, y.value - (15 + Math.random() * 50) * scale, side * 420, -40 - Math.random() * 120, 1.2 + Math.random() * 1.8);
      }
    }
    if (done === 'pill') {
      Care.add('fun', 5);
      for (let i = 0; i < 5; i++) addHeart();
      Sound.play('ding');
      setPlay(null);
      tell('{dog} hoàn toàn khỏe mạnh. Viên vừa rồi chỉ là vitamin.');
      return;
    }
    if (stage === steps.length) {
      wet = 0;
      Care.add('fun', CARE.funDry);
      for (let i = 0; i < 4; i++) addHeart();
      setPlay(null);
      return;
    }
    const result = done === 'listen' ? 'Nhịp tim đều, rất tốt.'
      : done === 'warm' ? '38,5 độ, bình thường.' : 'Xong.';
    tell(tr('{result} Tiếp theo: {step}.', { result: tr(result), step: `${steps[stage].icon} ${steps[stage].label}` }));
    showTools();
  }

  function scrub(e, moved) {
    if (tool !== 'soap' || !onDog(e)) return;
    progress += Math.min(moved, 40) / scale / CARE.scrub;
    if (moved > 3 && time > scrubAt) {
      scrubAt = time + 0.12;
      Sound.play('scrub');
    }
    if (moved > 3 && foam.length < 70) {
      foam.push({
        x: (e.clientX - x.value) / scale + (Math.random() - 0.5) * 16,
        y: (e.clientY - y.value) / scale + (Math.random() - 0.5) * 16,
        r: 3 + Math.random() * 5, born: time
      });
    }
    if (progress >= 1) finishStep();
    else showTools();
  }

  // Where the tool is: at the pointer, or waiting beside the dog.
  function toolSpot() {
    const spot = aimed ? { x: pointer.x, y: pointer.y } : { x: x.value + 62 * big(), y: y.value - 60 * big() };
    if (tool === 'rinse') spot.y = Math.min(spot.y, y.value - (92 + 6 * grown.value) * big()); // always above the dog
    return spot;
  }

  function bathe(dt) {
    if (wet > 0 && Math.random() < 7 * wet * dt) { // drips
      addDrop(x.value + (Math.random() - 0.5) * 44 * scale, y.value - (12 + Math.random() * 25) * scale, 0, 10, 1.3);
    }
    if (play !== 'bath') wet = Math.max(0, wet - dt / 10);
    if (!STEPS[play] || !tool || tool === 'soap') return;
    const spot = toolSpot();
    if (tool === 'rinse') {
      for (spray += 110 * dt; spray > 1; spray--) {
        addDrop(spot.x + (Math.random() - 0.5) * 24 * scale, spot.y + 5 * scale, (Math.random() - 0.5) * 20, 130, 1.1 + Math.random());
      }
    }
    const reaches = aimed && Math.abs(pointer.x - x.value) < 48 * big() &&
      pointer.y > y.value - 150 * big() && pointer.y < y.value + 15 * scale;
    if (!reaches || shaking()) return;
    if (tool === 'rinse') {
      progress += dt / CARE.rinseTime;
      wet = Math.max(wet, Math.min(1, progress * 1.5));
      Care.add('clean', Math.max(0, Math.min(1, progress) * 100 - Care.level.clean));
      // Foam goes first where the water falls
      const under = (spot.x - x.value) / scale;
      while (foam.length > Math.max(0, foamAtStart * (1 - progress))) {
        let first = 0;
        foam.forEach((f, i) => { if (Math.abs(f.x - under) < Math.abs(foam[first].x - under)) first = i; });
        foam.splice(first, 1);
      }
    } else if (play === 'vet') {
      progress += dt / CARE.vetTime;
      if (tool === 'listen' && time > beatAt) {
        beatAt = time + 0.75;
        Sound.play('beat');
      }
    } else {
      progress += dt / CARE.dryTime;
      wet = Math.min(wet, 1 - progress);
    }
    if (progress >= 1) finishStep();
    else showTools();
  }

  function drawVetTool(spot) {
    emoji(steps[stage].icon, spot.x, spot.y, tool === 'pill' ? 20 : 28);
    if (tool !== 'listen' || beatAt - time <= 0) return;
    const t = 1 - (beatAt - time) / 0.75; // rings spreading with each heart beat
    ctx.strokeStyle = `rgba(232, 105, 125, ${1 - t})`;
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, (12 + 26 * t) * scale, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawTool() {
    if (!STEPS[play] || !tool) return;
    const spot = toolSpot();
    if (play === 'vet') return drawVetTool(spot);
    if (tool === 'soap') return emoji('🧽', spot.x + (aimed ? 12 : 0) * scale, spot.y + (aimed ? 12 : 0) * scale, 24);
    ctx.save();
    ctx.lineCap = ctx.lineJoin = 'round';
    if (tool === 'rinse') {
      ctx.translate(spot.x, spot.y);
      ctx.scale(scale, scale);
      for (const [extra, colour] of [[5, DOG_COLORS.sticker], [0, '#8FA3AD']]) {
        ctx.strokeStyle = ctx.fillStyle = colour;
        ctx.lineWidth = 6 + extra;
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.quadraticCurveTo(4, -24, 26, -26);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-14, 2);
        ctx.quadraticCurveTo(-11, -9, 0, -9);
        ctx.quadraticCurveTo(11, -9, 14, 2);
        ctx.closePath();
        ctx.lineWidth = 2 + extra;
        ctx.stroke();
        ctx.fill();
      }
    } else {
      const side = spot.x < x.value ? -1 : 1; // blows towards the dog
      ctx.translate(spot.x + side * 26 * scale, spot.y);
      ctx.scale(-side * scale, scale);
      for (const [extra, body, grip] of [[5, DOG_COLORS.sticker, DOG_COLORS.sticker], [0, '#E8697D', '#B8475B']]) {
        ctx.strokeStyle = grip;
        ctx.lineWidth = 7 + extra;
        ctx.beginPath();
        ctx.moveTo(-3, 4);
        ctx.lineTo(-6, 21);
        ctx.stroke();
        ctx.strokeStyle = body;
        ctx.lineWidth = 11 + extra;
        ctx.beginPath();
        ctx.moveTo(-1, 0);
        ctx.lineTo(13, 0);
        ctx.stroke();
        circle(-3, 0, 9.5 + extra / 2, body);
      }
      circle(-3, 0, 4, '#B8475B');
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) { // warm air
        const t = (time * 2.2 + i / 3) % 1;
        ctx.strokeStyle = `rgba(240, 150, 80, ${0.75 * Math.sin(Math.PI * t)})`;
        ctx.beginPath();
        for (let j = 0; j <= 8; j++) ctx.lineTo(23 + t * 16 + j * 1.8, (i - 1) * 7 + 1.8 * Math.sin(j * 0.8 + time * 12));
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ---------- Tricks ----------

  let trick = null;      // { name, at, good } while trying one
  let puzzledLast = false;
  const doing = name => trick && trick.good && trick.name === name;
  const trickTime = () => (trick.good ? TRICKS[trick.name].time : TRAINING.confused);
  // Eased 0 to 1 between two moments of the trick
  const trickShare = (from, to) => ramp([from, to], (time - trick.at) / trickTime());

  function showTricks() {
    trickMenu.hidden = play !== 'train';
    for (const b of trickMenu.children) {
      b.disabled = Boolean(trick);
      b.setAttribute('aria-pressed', String(Boolean(trick) && trick.name === b.dataset.trick));
      b.style.setProperty('--done', `${Care.skill[b.dataset.trick] * 20}%`);
    }
  }

  function tryTrick(name) {
    if (play !== 'train' || trick) return;
    // Never puzzled twice in a row, so practice always pays off
    const good = puzzledLast || Math.random() < TRAINING.chance[Care.skill[name]];
    puzzledLast = !good;
    strokes = 0;
    const side = x.value < width / 2 ? 1 : -1;
    const room = (side > 0 ? width - x.value : x.value) - 62 * scale;
    trick = { name, at: time, good, side, x: x.value, span: Math.min(150 * scale, room) };
    if (good && name === 'hoop') Sound.play('whoosh');
    tell('{dog} đang thử...');
    showTricks();
  }

  function train() {
    if (doing('hoop')) x.value = trick.x + trick.side * trick.span * trickShare(0.15, 0.85);
    if (!trick || time - trick.at < trickTime()) return;
    const { name, good } = trick;
    trick = null;
    if (good) {
      const before = Care.skill[name];
      Care.skill[name] = Math.min(5, before + 1);
      Care.add('fun', TRAINING.fun);
      Sound.play('ding');
      for (let i = 0; i < 3; i++) addHeart();
      const what = TRICKS[name].label.toLowerCase();
      tell(tr(before === 4 ? '{dog} đã thành thạo trò {what}.' : '{dog} làm được trò {what} rồi.', { what }));
      Care.save();
    } else tell('{dog} chưa hiểu lắm. Thử lại lúc nào cũng được.');
    showTricks();
  }

  function poseTrick(p) {
    if (!trick) return;
    if (!trick.good) {
      const on = trickShare(0, 0.2) * (1 - trickShare(0.8, 1));
      p.headRoll += 0.42 * on;
      p.headYaw -= 0.1 * on;
      p.ear += 0.15 * on;
      p.mouth *= 1 - on;
      p.tongue *= 1 - on;
    } else if (trick.name === 'paw') {
      const on = trickShare(0.12, 0.3) * (1 - trickShare(0.8, 0.95));
      const side = Math.sin(yaw.value) < 0 ? 'fl' : 'fr'; // the paw nearest to the viewer
      p[side + 'X'] += (side === 'fl' ? 7 : -7) * on;
      p[side + 'Y'] += (25 + 4 * Math.sin(time * 13)) * on;
      p[side + 'Z'] += 15 * on;
      p.headRoll -= 0.12 * on;
    } else if (trick.name === 'roll') {
      p.eye = 1;
      p.zzz = 0;
      p.roll = Math.PI * 2 * trickShare(0.28, 0.82);
    } else if (trick.name === 'dead') {
      const on = trickShare(0.18, 0.34) * (1 - trickShare(0.8, 0.93));
      p.zzz = 0;
      p.eye = 1 - on;
      p.roll = 1.5 * on;
      p.mouth = 0.6 * on;
      p.tongue = on;
    } else if (trick.name === 'up') {
      const on = trickShare(0.08, 0.28) * (1 - trickShare(0.82, 0.96));
      const sway = Math.sin(time * 6) * on;
      p.chestY += 18 * on;
      p.chestZ += (-15 + sway) * on;
      p.headY += 16 * on;
      p.headZ += (-13 + 1.5 * sway) * on;
      p.pelvisZ += 5 * on;
      for (const leg of ['fl', 'fr']) {
        p[leg + 'Y'] += (34 + 3 * Math.sin(time * 9 + (leg === 'fl' ? 0 : 2))) * on;
        p[leg + 'Z'] += -2 * on;
      }
      p.blZ += 8 * on;
      p.brZ += 8 * on;
    } else if (trick.name === 'hoop') {
      p.lift = 24 * Math.sin(Math.PI * trickShare(0.22, 0.78));
    }
  }

  // Half of the hoop: the far side behind the dog, the near side in front of it
  function drawHoop(front) {
    if (!doing('hoop')) return;
    const size = trickShare(0, 0.12) * (1 - trickShare(0.9, 1));
    ctx.save();
    ctx.translate(trick.x + trick.side * trick.span / 2, y.value - 60 * big());
    ctx.scale(big() * size, big() * size);
    for (const [wide, colour] of [[8, litEdge()], [4.5, lit('#F2743B')]]) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = wide;
      ctx.beginPath();
      // The dog jumps sideways, so the near half is the one towards the viewer (left)
      ctx.ellipse(0, 0, 17, 50, 0, front ? Math.PI / 2 : -Math.PI / 2, front ? Math.PI * 1.5 : Math.PI / 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- Growing up ----------

  let ageShown = Care.age().index;
  let agePart = '';
  const ageText = index => tr('{noun} {age}', { noun: Pet.kind.noun, age: CARE.ages[index].label });
  function growUp(dt) {
    pull(grown, ageShown / (CARE.ages.length - 1) - grown.value, 2.5, 1, dt);
    const { index, share } = Care.age();
    const part = `${Pet.noun} ${index} ${Math.round(share * 100)}`;
    if (part !== agePart) {
      agePart = part;
      ageLabel.style.setProperty('--done', `${Math.round(share * 100)}%`);
      const text = ageText(index);
      ageLabel.textContent = text[0].toUpperCase() + text.slice(1);
    }
    if (index > ageShown && (!play || (play === 'train' && !trick))) {
      ageShown = index;
      tell(tr('{dog} đã lớn thêm, giờ là {what}.', { what: ageText(index) }));
      Sound.play('ding');
      for (let i = 0; i < 6; i++) addHeart();
      Effects.grow(time);
      Care.save();
    }
  }

  function circle(cx, cy, r, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  function oval(cy, rx, ry, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(0, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBowl() {
    const bowlShape = grow => {
      ctx.beginPath();
      ctx.moveTo(-14 - grow, -9 - grow * 0.6);
      ctx.lineTo(14 + grow, -9 - grow * 0.6);
      ctx.lineTo(17 + grow, 2 + grow * 0.6);
      ctx.quadraticCurveTo(0, 8 + grow, -17 - grow, 2 + grow * 0.6);
      ctx.closePath();
      ctx.fill();
    };
    ctx.save();
    ctx.translate(bowl.x, bowl.y);
    ctx.scale(scale, scale);
    oval(4, 22, 7, `rgba(${DOG_COLORS.shadow}, 0.2)`);
    ctx.fillStyle = DOG_COLORS.sticker;
    bowlShape(2.6);
    oval(-9, 16.6, 7.4, DOG_COLORS.sticker);
    ctx.fillStyle = '#D8483E';
    bowlShape(0);
    oval(-9, 14, 4.8, '#A8322A');
    const left = 1 - eaten / CARE.mealTime;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, -9, 13, 30, 0, Math.PI, 0);
    ctx.ellipse(0, -9, 13, 4.2, 0, 0, Math.PI);
    ctx.clip();
    if (food === 'kibble') {
      for (let i = 0; i < 15 * left; i++) {
        circle(Math.sin(i * 2.4) * (11 - i * 0.55), -7.5 - i * 0.35 * left, 2.7, i % 2 ? '#8A5A33' : '#A06C40');
      }
    }
    ctx.restore();
    ctx.restore();
    if (food !== 'kibble' && left > 0.05) emoji(FOODS[food].icon, bowl.x, bowl.y - 13 * scale, 19 * (0.35 + 0.65 * left));
  }

  function drawFoam() {
    ctx.save();
    ctx.translate(x.value, y.value);
    ctx.scale(scale, scale);
    for (const pass of [1, 0]) {
      for (const b of foam) {
        const r = b.r * Math.min(1, (time - b.born) * 6) * (1 + 0.06 * Math.sin(time * 4 + b.x));
        circle(b.x, b.y, r + pass * 0.9, pass ? '#A9D6EA' : '#FFFFFF');
      }
    }
    ctx.restore();
    drops = drops.filter(d => time - d.born < 0.8);
    for (const d of drops) {
      const t = time - d.born;
      const dy = d.y + d.vy * t + 260 * scale * t * t;
      if (dy > d.floor) { d.born = -10; continue; }
      ctx.globalAlpha = 1 - t / 0.9;
      circle(d.x + d.vx * t, dy, d.r * scale, '#6DBBE0');
    }
    ctx.globalAlpha = 1;
    drawTool();
  }

  function emoji(text, cx, cy, size) {
    ctx.font = `${size * scale}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#000';
    ctx.fillText(text, cx, cy);
  }

  // Thought bubble with what the dog misses most, or a question mark in training
  function drawWish() {
    if (calm) return;
    const puzzled = trick && !trick.good;
    const name = Care.wants();
    if (!puzzled && (!name || sad.value < 0.5 || time - barkAt < DOG_CLIPS.bark.duration || Whims.name || Whims.napping)) return;
    const side = Math.sin(yaw.value) < 0 ? 1 : -1; // behind the head
    const bx = x.value + side * 34 * big(), by = y.value - (88 + 6 * grown.value) * big() + Math.sin(time * 2) * 2 * scale;
    circle(bx - side * 13 * scale, by + 21 * scale, 3 * scale, '#FFFFFF');
    circle(bx, by, 17 * scale, '#FFFFFF');
    emoji(puzzled ? '❓' : CARE.needs[name].icon, bx, by + 1 * scale, 18);
  }

  function currentPose() {
    const pairs = [];
    for (const name in weight) {
      const w = Math.max(0, weight[name].value);
      if (w < 0.001) continue;
      const clock = name === 'walk' || name === 'run' ? cycle : name === 'bark' ? time - barkAt : time;
      pairs.push([Dog.poseAt(name, clock), w]);
    }
    const p = Dog.mixPoses(pairs);
    const blink = clamp(Math.abs((time % 3.7) - 0.1) / 0.09, 0.05, 1);
    p.eye *= blink;
    p.headYaw += look.value;
    p.pelvisX += bend.value;
    p.tailSide += tail.value;
    p.ear = Math.max(-0.05, p.ear + ear.value);

    // Head down to pick up the ball
    p.headY -= 24 * reach.value;
    p.headZ += 8 * reach.value;
    p.headPitch -= 0.35 * reach.value;
    p.chestY -= 6 * reach.value;
    // Eyes closed, leaning into the hand, tail going
    const joy = clamp(happy.value, 0, 1);
    p.eye *= 1 - joy;
    p.headRoll += 0.16 * joy * Math.sin(time * 2.6);
    p.headPitch += 0.12 * joy;
    p.tailSide += 0.5 * joy * Math.sin(time * 15);
    // Hungry, dirty or bored: head and tail hang
    p.headY -= 6 * sad.value;
    p.headPitch -= 0.22 * sad.value;
    p.tailLift -= 1.1 * sad.value * weight.stand.value;
    p.dirt = 0.6 * clamp((55 - Care.level.clean) / 55, 0, 1);
    if (food && eaten) p.headY += 2.5 * Math.sin(time * 16);
    p.wet = wet;
    p.bare = play === 'bath'; // collar and hat come off for the bath
    if (play === 'bath' && tool === 'dry' && progress > 0) { // fur in the wind
      p.ear += 0.12 + 0.1 * Math.sin(time * 26);
      p.tailSide += 0.25 * Math.sin(time * 13);
      p.eye *= 0.05;
    }
    if (shaking()) {
      const t = (time - shakeAt) / CARE.shakeTime;
      const swing = Math.sin(time * 42) * Math.sin(Math.PI * clamp(t, 0, 1));
      p.headRoll += 0.4 * swing;
      p.pelvisX -= 3.5 * swing;
      p.tailSide += 0.8 * swing;
      p.eye = 0;
    }
    if (tugging) {
      p.headY -= 9;
      p.headPitch += 0.12;
      p.headYaw += 0.2 * Math.sin(time * 17);
      p.chestY -= 6;
      p.chestZ -= 3;
      p.pelvisZ -= 4;
      p.mouth = 0.35;
      p.tongue = 0;
      p.tailSide += 0.4 * Math.sin(time * 14);
    }
    if (play === 'dizzy') {
      const on = dizzyShare(0, 0.08) * (1 - dizzyShare(0.85, 1));
      const down = dizzyShare(0.3, 0.42) * (1 - dizzyShare(0.7, 0.82));
      p.headRoll += 0.35 * Math.sin(time * 7) * on;
      p.headYaw += 0.3 * Math.cos(time * 7) * on;
      p.pelvisX += 5 * Math.sin(time * 5) * on * (1 - down);
      p.roll = 1.35 * down;
      p.zzz = 0;
      p.eye = 1 - 0.55 * on;
      p.mouth = 0.6 * on;
      p.tongue = on;
    }
    if (play === 'vet' && tool === 'pill') {
      p.mouth = 0.9;
      p.tongue = 0.3;
      p.headPitch += 0.15;
    }
    if (play === 'game') {
      p.headPitch += 0.25;
      p.mouth = time - caughtAt < 0.15 ? 0 : 0.8;
    }
    if (play === 'watch') p.tailSide += 0.45 * Math.sin(time * 14);
    p.grown = grown.value;
    poseSpot(p);
    poseBreathing(p);
    Whims.pose(p, yaw.value);
    poseTrick(p);
    p.ball = null;
    if (carried) {
      p.mouth = 0.8;
      p.tongue = 0;
      p.ball = { ...carried, toy: Care.facts.toy };
    }
    return p;
  }

  // Dims the buttons, and the bar of the phone above the installed game
  function setNight(on) {
    if (document.body.classList.contains('night') === on) return;
    document.body.classList.toggle('night', on);
    document.querySelector('meta[name="theme-color"]').content = on ? YARD_COLORS.night.sky : YARD_COLORS.day.sky;
  }

  // The view comes a little nearer while the pet is stroked, and more while breathing together
  const zoom = spring(1);
  let camera = { x: 0, y: 0, z: 1 }; // a spot of the yard is drawn at x + spot * z
  function comeNear(dt) {
    const near = Effects.still ? 1 : play === 'breathe' ? EFFECTS.zoom.breathe : petted ? EFFECTS.zoom.stroke : 1;
    pull(zoom, near - zoom.value, play === 'breathe' ? 0.9 : 1.8, 1, dt);
  }
  function aim() {
    const z = zoom.value < 1.001 ? 1 : zoom.value, middle = clamp(settled.value, 0, 1); // breathing: also towards the middle
    const cx = x.value, cy = y.value - 38 * big();
    camera = {
      x: clamp(cx * (1 - z) + middle * (width / 2 - cx), width * (1 - z), 0), // never past the edge of the picture
      y: clamp(cy * (1 - z) + middle * (height / 2 - cy), height * (1 - z), 0), z
    };
    for (const layer of [under, over]) {
      layer.save();
      layer.translate(camera.x, camera.y);
      layer.scale(z, z);
    }
  }
  // The same event, with the spot in the yard that is under the pointer
  const inYard = e => ({ clientX: (e.clientX - camera.x) / camera.z, clientY: (e.clientY - camera.y) / camera.z, timeStamp: e.timeStamp, pointerId: e.pointerId });

  // still = the picture stays like this for a while, without the pet's own layer
  function render(still = false) {
    Daylight.update();
    const { light } = Daylight;
    ctx = under;
    over.clearRect(0, 0, width, height);
    aim();
    const view = { width, height, scale, horizon: Yard.horizon(), top: Yard.top(), bottom: lowest() };
    if (play === 'walk') {
      Walk.draw(ctx, view, time);
      Walk.drawItems(ctx, view, { x: x.value, y: y.value }, false, time, emoji);
    } else Yard.draw(ctx, light, time);
    setNight(light.dark > 0.3);
    const outside = play === 'walk' || Care.facts.place === 'yard';
    lightNow = Effects.light(outside, (Room.lampX - x.value) / width);
    const behind = ball.y < y.value, away = play === 'walk' || play === 'game';
    if (!carried && !away && behind) drawBall();
    const bowlBehind = bowl.y < y.value;
    if (food && bowlBehind) drawBowl();
    drawHoop(false);
    const spin = doing('spin') ? Math.PI * 2 * trickShare(0.1, 0.9) : Whims.spin;
    const airy = outside && !away;
    const joy = clamp(happy.value, 0, 1);
    if (airy) Effects.drawAir(ctx, view, y.value, false, time);
    Effects.drawRing(ctx, x.value, y.value, big(), joy, time);
    const show = trick && trick.good ? { name: trick.name, t: (time - trick.at) / trickTime() } : null;
    const body = { x: x.value, y: y.value, size: big(), side: Math.sin(yaw.value) < 0 ? -1 : 1, lift: 0, indoors: !outside };
    if (show) {
      body.lift = currentPose().lift || 0;
      Effects.drawTrick(ctx, show.name, show.t, body, false, time);
    }
    Dog.draw(under, over, x.value, y.value, scale, yaw.value + spin, shown = currentPose(), time, still, outside ? Effects.shade() : null, lightNow, camera);
    ctx = over;
    if (show) Effects.drawTrick(ctx, show.name, show.t, body, true, time);
    drawHoop(true);
    if (food && !bowlBehind) drawBowl();
    if (tugging) drawRope();
    drawBrushing();
    drawDizzy();
    drawFoam();
    if (!carried && !away && !behind) drawBall();
    if (play === 'walk') Walk.drawItems(ctx, view, { x: x.value, y: y.value }, true, time, emoji);
    if (play === 'game') Catch.draw(ctx, scale, time, emoji);
    if (!away) Whims.draw(ctx, scale, emoji);
    if (play === 'walk' || Care.facts.place === 'yard') Rain.drawDrops(ctx, view, play === 'walk' ? null : Yard.dry(), time);
    if (airy) Effects.drawAir(ctx, view, y.value, true, time);
    Effects.drawSparks(ctx, x.value, y.value, big(), joy, time);
    drawHearts();
    drawWish();
    const dim = 0.05 * light.dark + (0.16 + 0.07 * light.dark) * hush.value;
    if (dim > 0.003) {
      ctx.fillStyle = `rgba(30, 35, 90, ${dim})`;
      ctx.fillRect(0, 0, width, height);
    }
    if (veil > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${veil})`;
      ctx.fillRect(0, 0, width, height);
    }
    under.restore();
    over.restore();
  }

  let waiting = false; // for the panel to close
  function frame(now) {
    // Split the whole frame evenly: leftover time would show up as jitter.
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (Pet.choosing) { // the game waits, so only one pet has to be drawn
      Care.pass();
      if (!waiting) render(true);
      waiting = true;
      Pet.preview(now / 1000, grown.value);
      requestAnimationFrame(frame);
      return;
    }
    waiting = false;
    const steps = Math.ceil(dt / STEP);
    for (let i = 0; i < steps; i++) step(dt / steps);
    Care.pass();
    Care.show();
    needs.hidden = group !== 'care' && !Care.wants();
    if (time > saveAt) {
      saveAt = time + 5;
      Care.save();
    }
    render();
    TV.follow(camera);
    requestAnimationFrame(frame);
  }

  function bark() {
    if (carried || caring()) return; // mouth full or busy
    if (time - barkAt <= DOG_CLIPS.bark.duration) return;
    barkAt = time;
    if (Pet.kind.voice === 'bark') Sound.bark();
    else Sound.play(Pet.kind.voice);
  }

  function point(e) {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
  }
  // room = how far beside it still counts, in dog units
  const onDog = (e, room = 0) =>
    Math.abs(e.clientX - x.value) < (38 + room) * big() &&
    e.clientY > y.value - (78 + room + 6 * grown.value) * big() && e.clientY < y.value + (10 + room) * scale;

  const onBall = e => !carried && !caring() &&
    Math.hypot(e.clientX - ball.x, e.clientY - (ball.y - ball.h - BALL.radius * scale)) < Math.max(26, BALL.radius * 1.6 * scale);

  // The lamp, the curtains, the window, the television or a cloud under the pointer, unless the pet is in front or busy
  const thing = e => {
    if (play && play !== 'bed' && play !== 'breathe') return null;
    if (Care.facts.place !== 'room') return !onDog(e) && Yard.onCloud(e.clientX, e.clientY) ? 'cloud' : null;
    return onDog(e) && e.clientY > Yard.horizon() - 42 * scale ? null : Room.at(e.clientX, e.clientY);
  };

  let press = null; // a press on the dog: a bark if it stays put, a stroke if it moves
  let trail = [];   // recent pointer positions while the ball is held

  canvas.addEventListener('pointermove', event => {
    const e = inYard(event);
    const dx = e.clientX - pointer.x;
    const moved = Math.hypot(dx, e.clientY - pointer.y);
    point(e);
    if (play === 'tug') {
      holdBall();
      if (tugging) pulled += Math.min(moved, 60) / scale / BALL.tug;
    }
    if (play === 'watch' || play === 'tug') {
      holdBall();
      trail.push({ x: e.clientX, y: e.clientY, at: e.timeStamp });
      trail = trail.filter(t => e.timeStamp - t.at < 90);
      return;
    }
    if (caring()) {
      if (STEPS[play]) {
        aimed = true;
        scrub(e, moved);
      }
      if (play === 'brush') {
        aimed = true;
        brush(e, moved);
      }
      if (onDog(e) && strokable()) stroke(e, Math.min(moved, 40) / scale);
      canvas.style.cursor = thing(e) || (onDog(e) && (STEPS[play] || play === 'bed' || strokable())) ? 'pointer' : 'default';
      return;
    }
    if (!play) feelShaking(e, dx, moved);
    if (press) press.moved += moved;
    if (onDog(e) && strokable()) stroke(e, Math.min(moved, 40) / scale);
    canvas.style.cursor = onBall(e) ? 'grab' : thing(e) || onDog(e) ? 'pointer' : 'default';
  });
  canvas.addEventListener('pointerdown', event => {
    const e = inYard(event);
    press = null;
    const touched = thing(e);
    if (touched) {
      if (!caring()) closeGroup();
      Room.touch(touched);
      Sound.play(touched === 'curtain' ? 'scrub' : 'click');
      if (touched !== 'cloud') learn('room');
      if (told === ROOM_HINT) tell(idleHint());
      return;
    }
    if (caring()) {
      if ((play === 'bed' && onDog(e)) || play === 'breathe') setPlay(null);
      aimed = true;
      point(e);
      return;
    }
    closeGroup();
    if (onBall(e)) {
      point(e);
      play = Care.facts.toy === 'rope' ? 'tug' : 'watch';
      tugging = false;
      near = Infinity;
      trail = [{ x: e.clientX, y: e.clientY, at: e.timeStamp }];
      holdBall();
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
    } else if (onDog(e)) {
      press = { moved: 0 };
      pointer.x = e.clientX;
      pointer.y = e.clientY;
    } else point(e);
  });
  canvas.addEventListener('pointerup', event => {
    const e = inYard(event);
    if (tugging || play === 'watch') learn('throw');
    if (tugging) winRope(); // letting go = the dog wins
    else if (play === 'watch' || play === 'tug') {
      const first = trail.find(t => e.timeStamp - t.at < 90);
      const span = first ? Math.max(16, e.timeStamp - first.at) / 1000 : 1;
      throwBall(first ? (e.clientX - first.x) / span : 0, first ? (e.clientY - first.y) / span : 0);
      canvas.style.cursor = 'default';
    } else if (press && press.moved < 10) bark();
    press = null;
  });
  canvas.addEventListener('pointercancel', () => {
    if (play === 'watch' || play === 'tug') throwBall(0, 0);
    press = null;
  });
  window.addEventListener('resize', () => {
    resize();
    waiting = false; // resizing wiped the picture
  });

  for (const name in CARE_GROUPS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.group = name;
    b.textContent = `${CARE_GROUPS[name].icon} ${CARE_GROUPS[name].label}`;
    b.addEventListener('click', () => openGroup(name));
    groupMenu.append(b);
  }
  for (const name in CARE_ACTIONS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.action = name;
    b.append(...faceOf(CARE_ACTIONS[name]));
    b.addEventListener('click', () => startCare(name));
    careMenu.append(b);
  }
  // One button per item of a list in data.js
  function fillMenu(parent, key, items, act) {
    for (const [name, { icon, label }] of items) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset[key] = name;
      b.textContent = `${icon} ${label}`;
      b.addEventListener('click', () => act(name));
      parent.append(b);
    }
  }
  fillMenu(trickMenu, 'trick', Object.entries(TRICKS), tryTrick);
  fillMenu(foodMenu, 'food', Object.entries(FOODS), serve);
  fillMenu(toyMenu, 'toy', Object.entries(TOYS), chooseToy);
  const mute = document.getElementById('mute');
  function showMute() {
    mute.textContent = Sound.muted ? '🔇' : '🔊';
    mute.title = tr(Sound.muted ? 'Bật tiếng' : 'Tắt tiếng');
    mute.setAttribute('aria-label', mute.title);
  }
  mute.addEventListener('click', () => {
    Sound.muted = !Sound.muted;
    showMute();
  });
  showMute();
  Care.build(needs);
  window.addEventListener('pagehide', Care.save);
  const wasAsleep = Care.asleep;
  setPlay(wasAsleep ? 'bed' : null);
  Pet.start(() => {
    tell(told);
    breatheButton.title = Pet.say('Thở cùng {dog}');
    breatheButton.setAttribute('aria-label', breatheButton.title);
    showPlace(); // the portrait on the wall
    waiting = false;
  });
  if (!Dog.supported) {
    tell('Trình duyệt này chưa hỗ trợ WebGL 2 nên không hiện được con vật.');
  }
  ball.x = canvas.clientWidth * 0.5 + 130;
  ball.y = canvas.clientHeight * 0.68;
  showPlace();
  resize();
  pointer.x = width / 2;
  pointer.y = height / 2;
  x.value = goal().x;
  y.value = goal().y;
  if (wasAsleep) { // still where it fell asleep
    inBed = true;
    hush.value = weight.sleep.value = 1;
    weight.stand.value = 0;
    resize();
  }
  Sync.start({
    busy: () => Boolean(carried || (play && play !== 'bed')),
    refresh() { // another device's save has just been loaded
      ageShown = Care.age().index;
      showPlace();
      Whims.leave();
      setPlay(Care.asleep ? 'bed' : null);
      waiting = false;
    }
  });
  requestAnimationFrame(now => { last = now; frame(now); });
})();
