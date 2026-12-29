// The dog: turns (clip, time) into a pose, and draws a pose as a solid 3D shape.
// The skeleton is a list of capsules. A WebGL shader walks one ray per pixel into
// their merged surface, so overlaps, joints and markings are right from any angle.
const Dog = (() => {
  const C = DOG_COLORS;
  const TAU = Math.PI * 2;
  const TILT = 0.36; // camera looks down by this angle
  const SIN_T = Math.sin(TILT), COS_T = Math.cos(TILT);
  const HALF = 74, UP = 38; // the picture covers this many dog units around (0, UP)
  const PARTS = 33;         // capsules sent to the shader
  const LEGS = ['fl', 'fr', 'bl', 'br'];

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const mix = (a, b, k) => a + (b - a) * k;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const rgb = hex => `vec3(${[1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)).join(',')})`;

  // ---------- Poses ----------

  // Weighted average of [pose, weight] pairs.
  function mixPoses(pairs) {
    let total = 0;
    for (const [, w] of pairs) total += w;
    const out = {};
    for (const key in pairs[0][0]) {
      out[key] = 0;
      for (const [pose, w] of pairs) out[key] += pose[key] * w / total;
    }
    return out;
  }

  // The swing leaves and meets the ground at ground speed, so paws never jerk.
  function applyGait(p, clip, cycle) {
    for (const leg of LEGS) {
      const t = (((cycle - clip.phase[leg]) % 1) + 1) % 1;
      const R = clip.reach;
      if (t < clip.duty) {
        p[leg + 'Z'] += mix(R, -R, t / clip.duty);
      } else {
        const s = (t - clip.duty) / (1 - clip.duty);
        const m = -2 * R / clip.duty * (1 - clip.duty);
        const ease = s * s * (3 - 2 * s);
        p[leg + 'Z'] += mix(-R, R, ease) + m * (s * (1 - s) * (1 - s) - s * s * (1 - s));
        p[leg + 'Y'] += clip.lift * Math.sin(Math.PI * s) ** 2;
      }
    }
  }

  // clock is in seconds, except for walk and run where it counts step cycles.
  function poseAt(name, clock) {
    const clip = DOG_CLIPS[name];
    const wave = (speed, offset = 0) => Math.sin(clock * speed + offset);
    const p = { ...DOG_POSES.stand, ...DOG_POSES[name] };

    if (name === 'stand') {
      p.chestY += 0.4 * wave(2.6);
      p.headY += 0.7 * wave(2.6, -0.5);
      p.headYaw = 0.22 * wave(0.7) * wave(0.43);
      p.headRoll = 0.16 * wave(0.9) ** 5;
      p.tailSide = 0.45 * wave(7);
    } else if (name === 'walk') {
      applyGait(p, clip, clock);
      const a = clock * TAU;
      p.pelvisY += clip.bob * Math.cos(a * 2);
      p.chestY += clip.bob * Math.cos(a * 2 - 1.3);
      p.headY += clip.bob * Math.cos(a * 2 - 2.1);
      p.headRoll = 0.03 * Math.sin(a);
      p.pelvisX = 0.8 * Math.sin(a);
      p.tailSide = 0.28 * Math.sin(a - 0.6);
    } else if (name === 'run') {
      applyGait(p, clip, clock);
      const a = clock * TAU;
      p.chestY += clip.bob * Math.sin(a) - 1;
      p.pelvisY -= clip.bob * Math.sin(a - 0.3) + 1;
      p.pelvisZ -= 1.5 * Math.cos(a);
      p.chestZ += 2 + 1.5 * Math.cos(a);
      p.headY += clip.bob * 0.5 * Math.sin(a - 0.5) - 5;
      p.headZ += 7 + Math.cos(a);
      p.headPitch = 0.05 * Math.sin(a - 0.5);
      p.ear = 0.7 + 0.2 * Math.sin(a - 1.2);
      p.tailLift = 0.25 + 0.18 * Math.sin(a - 1.4);
      p.mouth = 0.5;
      p.tongue = 0.9;
    } else if (name === 'sit') {
      p.chestY += 0.4 * wave(2.4);
      p.headY += 0.7 * wave(2.4, -0.5);
      p.headYaw = 0.25 * wave(0.6) * wave(0.37);
      p.headRoll = 0.2 * wave(0.7) ** 5;
      p.tailSide = 0.55 * wave(5);
      p.mouth = 0.4;
      p.tongue = 0.8;
    } else if (name === 'sleep') {
      p.pelvisY += 0.4 * wave(1.6);
      p.chestY += 0.8 * wave(1.6, -0.3);
      p.headY += 0.4 * wave(1.6, -0.8);
    } else if (name === 'bark') {
      const hit = Math.sin(clamp(clock / clip.duration, 0, 1) * TAU) ** 2; // two barks
      p.headPitch = 0.28 * hit;
      p.headY += 2.5 * hit;
      p.headZ += 3 * hit;
      p.chestY += 1.8 * hit;
      p.ear = 0.35 * hit;
      p.mouth = hit;
      p.tongue = 0.3 * hit;
      p.bark = hit;
      p.tailLift = 1.1;
    }
    return p;
  }

  // ---------- Shader ----------

  const VERTEX = `#version 300 es
in vec2 at; out vec2 uv;
void main() { uv = at; gl_Position = vec4(at, 0., 1.); }`;

  // Part order: 0-2 torso, 3 skull, 4-15 legs (thigh, shin, foot), 16-19 tail,
  // 20-23 ears, 24 muzzle, 25 jaw, 26 tongue, 27 nose, 28-29 eyes, 30-32 smile
  const FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv; out vec4 color;
uniform vec4 A[${PARTS}], B[${PARTS}];
uniform vec3 head;
uniform vec4 ball; // in the mouth; w = radius, 0 when there is none
uniform int toyShape; // 0 ball, 1 disc, 2 bone, 3 rope
uniform vec3 toyColor;
uniform float pixel;
uniform vec3 fur, earFur, cream;
uniform float dirt; // 0 = clean
uniform float wet;  // 0 = dry
uniform vec4 ring;  // collar: centre, w = 1 when worn
uniform vec3 ringAxis, bell, ringColor;
uniform float hatLift; // fluffy heads are taller
uniform int hat;    // 0 none, 1 party, 2 cap, 3 leaf hat, 4 bow
uniform vec3 headX, headY, headZ, hatMain, hatTrim;
const float STICKER = 3.6;

float part(int i, vec3 p) {
  vec3 ab = B[i].xyz - A[i].xyz, ap = p - A[i].xyz;
  float t = clamp(dot(ap, ab) / max(dot(ab, ab), 1e-4), 0., 1.);
  return length(ap - ab * t) - mix(A[i].w, B[i].w, t);
}
float melt(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.) / k;
  return min(a, b) - h * h * h * k / 6.;
}
float coat(vec3 p) {
  float d = melt(min(part(0, p), part(1, p)), part(2, p), 8.);
  float skull = melt(length(p - A[3].xyz) - A[3].w, length(p - B[3].xyz) - B[3].w, 14.);
  d = melt(d, skull, 8.);
  for (int i = 0; i < 4; i++) {
    float leg = melt(part(4 + i * 3, p), part(5 + i * 3, p), 6.);
    leg = melt(leg, part(6 + i * 3, p), 4.);
    d = melt(d, leg, 8.);
  }
  float tail = min(min(part(16, p), part(17, p)), min(part(18, p), part(19, p)));
  return melt(d, tail, 7.);
}
float ears(vec3 p) {
  return min(melt(part(20, p), part(21, p), 5.), melt(part(22, p), part(23, p), 5.));
}
float muzzle(vec3 p) { return min(part(24, p), part(25, p)); }
float ink(vec3 p) {
  float d = min(part(27, p), min(part(28, p), part(29, p)));
  return min(d, min(part(30, p), min(part(31, p), part(32, p))));
}
float taper(vec3 p, vec3 a, vec3 b, float ra, float rb) {
  float t = clamp(dot(p - a, b - a) / dot(b - a, b - a), 0., 1.);
  return length(p - mix(a, b, t)) - mix(ra, rb, t);
}
float collar(vec3 p) {
  if (ring.w < .5) return 1e3;
  vec3 q = p - ring.xyz;
  float up = dot(q, ringAxis), out_ = length(q - ringAxis * up);
  float band = length(max(abs(vec2(out_ - 12.4, up)) - vec2(.5, 1.7), 0.)) - .8;
  return min(band, length(p - bell) - 3.1);
}
// Position as seen from the head: x = side, y = up, z = towards the nose
vec3 onHead(vec3 p) { p -= head; return vec3(dot(p, headX), dot(p, headY), dot(p, headZ)); }
vec3 leafTilt(vec3 q) { return vec3(q.x, q.y * .97 - q.z * .24, q.z * .97 + q.y * .24); }
float hatShape(vec3 q) {
  if (hat == 1) return min(taper(q, vec3(0, 17, -1), vec3(0, 36, -3), 9., 1.), length(q - vec3(0, 37, -3)) - 3.2);
  if (hat == 2) {
    float dome = max(length(q - vec3(0, 2.5, -1)) - 18.6, 10.5 + q.z * -.12 - q.y);
    float bent = q.y - 13.5 - (q.z - 14.) * .22 + q.x * q.x * .02;
    float brim = length(max(vec2(length(q.xz - vec2(0, 14)) - 10.5, abs(bent) - .2), 0.)) - .8;
    return min(min(dome, brim), length(q - vec3(0, 21, -1)) - 1.6) * .9;
  }
  if (hat == 3) {
    vec3 t = leafTilt(q);
    vec2 side = vec2(length(t.xz), t.y - 32.), edge = vec2(21, -17); // from the tip to the rim
    return length(side - edge * clamp(dot(side, edge) / dot(edge, edge), 0., 1.)) - .9;
  }
  vec3 b = q - vec3(8, 18.5, 4);
  float loops = min(taper(b, vec3(0), vec3(6.5, 2.2, 0), 1.2, 4.2), taper(b, vec3(0), vec3(-6.5, 2.2, 0), 1.2, 4.2));
  return min(loops, length(b) - 2.7);
}
vec3 onTop(vec3 p) { return onHead(p) - vec3(0, hatLift, 0); }
float hatOn(vec3 p) { return hat == 0 ? 1e3 : hatShape(onTop(p)); }
vec3 hatPaint(vec3 p, vec3 n) {
  vec3 q = onTop(p);
  if (hat == 1) {
    if (q.y > 34.2) return hatTrim;
    return mix(hatMain, hatTrim, smoothstep(.35, .5, abs(fract(q.y * .11 + atan(q.x, q.z) / 6.2832) - .5) * 2. - .25));
  }
  if (hat == 2) return length(q - vec3(0, 21, -1)) < 2.2 ? hatTrim : hatMain;
  if (hat == 3) {
    float r = length(leafTilt(q).xz);
    return mix(hatMain, hatTrim, .55 * smoothstep(.75, .95, abs(fract(r / 4.2) - .5) * 2.));
  }
  return length(q - vec3(8, 18.5, 4)) < 3. ? hatTrim : hatMain;
}
float toy(vec3 p) {
  if (ball.w <= 0.) return 1e3;
  vec3 q = p - ball.xyz;
  if (toyShape == 0) return length(q) - ball.w;
  q = vec3(dot(q, headX), dot(q, headY), dot(q, headZ));
  if (toyShape == 1) return length(max(vec2(length(q.xz - vec2(0, 5)) - 10., abs(q.y) - .8), 0.)) - .8;
  q.x = abs(q.x);
  float stick = length(vec3(max(q.x - 9., 0.), q.yz));
  if (toyShape == 2) return min(stick - 2.3, length(vec3(q.x - 10., abs(q.y) - 2.5, q.z)) - 3.1);
  return min(stick - 2., length(q - vec3(9, 0, 0)) - 3.3);
}
float scene(vec3 p) {
  float d = min(coat(p), min(toy(p), collar(p)));
  float far = length(p - head) - 42.;   // skip the face when it is nowhere near
  if (far > 6.) return min(d, far);
  d = melt(d, muzzle(p), 1.6);
  d = min(melt(d, ears(p), 1.2), hatOn(p));
  return min(d, min(part(26, p), ink(p)));
}
vec3 paint(vec3 p, vec3 n) {
  float body = coat(p), ear = ears(p), snout = muzzle(p);
  vec3 c = fur;
  for (int i = 0; i < 4; i++) c = mix(cream, c, smoothstep(.2, .7, part(6 + i * 3, p) - .9));
  c = mix(cream, c, smoothstep(.2, .7, part(19, p) - .3));
  c = mix(cream, c, smoothstep(-.3, .3, snout - body));
  c = mix(earFur, c, smoothstep(-.25, .25, ear - min(body, snout)));
  float rest = min(body, min(ear, snout));
  if (part(26, p) < rest) c = ${rgb(C.tongue)};
  return c;
}
void main() {
  vec3 p = vec3(uv.x * ${HALF}., uv.y * ${HALF}. + ${UP}., 80.);
  float d = 0., nearest = 1e3;
  bool hit = false;
  for (int i = 0; i < 110; i++) {
    d = scene(p);
    nearest = min(nearest, d);
    if (d < .04) { hit = true; break; }
    p.z -= d * .92;
    if (p.z < -80.) break;
  }
  if (!hit && d < .3) hit = true; // rays that skim along the surface
  float edge = 1. - smoothstep(STICKER - pixel, STICKER + pixel, nearest);
  if (!hit) { color = vec4(edge); return; }

  vec2 e = vec2(.35, -.35);
  vec3 n = normalize(e.xyy * scene(p + e.xyy) + e.yyx * scene(p + e.yyx) +
                     e.yxy * scene(p + e.yxy) + e.xxx * scene(p + e.xxx));
  vec3 light = normalize(vec3(-.45, .75, .6));
  float open = clamp(scene(p + n * 5.) / 5., 0., 1.);      // darker in creases
  float lit = smoothstep(-.35, .55, dot(n, light));
  vec3 c = paint(p, n);
  float rest = min(coat(p), min(ears(p), muzzle(p)));
  float gear = min(collar(p), hatOn(p));
  if (gear < min(rest, min(ink(p), toy(p)))) {
    if (hatOn(p) <= gear) c = hatPaint(p, n);
    else c = length(p - bell) < 3.5 ? vec3(.98, .80, .30) : ringColor;
    c *= mix(vec3(.70, .66, .68), vec3(1.05), lit) * mix(.78, 1., open);
    c += .10 * smoothstep(.65, 1., dot(n, normalize(vec3(-.35, .6, .75))));
  } else if (toy(p) < min(rest, ink(p))) {
    float seam = toyShape == 0 ? abs(n.y - .5 * sin(2. * atan(n.x, n.z))) : 1.;
    c = mix(vec3(1.), toyColor, smoothstep(.06, .12, seam)) * mix(.78, 1.05, lit);
  } else if (ink(p) < rest) {
    c = ${rgb(C.dark)};
    float eye = min(part(28, p), part(29, p));
    float shine = smoothstep(.86, .90, dot(n, normalize(vec3(-.35, .5, .8))));
    if (eye < .1 && A[28].w > 2.) c = mix(c, vec3(1.), shine);
    else c += .25 * shine;
  } else {
    c = mix(c, vec3(.40, .33, .26), dirt);
    c *= mix(vec3(.72, .60, .58), vec3(1.06, 1.04, 1.), lit) * mix(.72, 1., open);
    c = c * (1. - .26 * wet) + .4 * wet * pow(max(dot(n, normalize(vec3(-.35, .6, .75))), 0.), 24.);
  }
  color = vec4(min(c, 1.), 1.);
}`;

  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  const from = new Float32Array(PARTS * 4), to = new Float32Array(PARTS * 4);
  let slots = null;

  const channels = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  let coat, collar, hat, shape;
  function wear({ fur, ear, cream }, newCollar = {}, newHat = {}, newShape = Object.values(KINDS)[0]) {
    shape = newShape;
    coat = { fur: channels(fur), ear: channels(ear), cream: channels(cream) };
    collar = newCollar.main ? channels(newCollar.main) : null;
    hat = newHat.shape ? { shape: newHat.shape, main: channels(newHat.main), trim: channels(newHat.trim) } : null;
  }
  wear(Object.values(DOG_COATS)[0]);

  function setUp() {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'at');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    slots = {};
    for (const name of ['A', 'B', 'head', 'ball', 'toyShape', 'toyColor', 'pixel', 'dirt', 'wet', 'fur', 'earFur', 'cream', 'ring', 'ringAxis', 'bell', 'ringColor',
      'hat', 'hatLift', 'headX', 'headY', 'headZ', 'hatMain', 'hatTrim']) slots[name] = gl.getUniformLocation(program, name);
  }
  if (gl) {
    setUp();
    // Phones may drop the graphics context while the page is in the background.
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); slots = null; });
    canvas.addEventListener('webglcontextrestored', setUp);
  }

  // ---------- Skeleton ----------

  // Middle joint of a two-bone leg. bend = +1 knee goes forward, -1 backward.
  function knee(hip, paw, length, bend) {
    const d = [0, 1, 2].map(i => paw[i] - hip[i]);
    const dist = Math.hypot(...d) || 1;
    const out = Math.sqrt(Math.max(0, length * length - dist * dist / 4) + 2);
    const along = d[2] / dist * bend;
    const n = [-d[0] / dist * along, -d[1] / dist * along, bend - d[2] / dist * along];
    const size = Math.hypot(...n) || 1;
    return [0, 1, 2].map(i => hip[i] + d[i] / 2 + n[i] / size * out);
  }

  // A grown dog has longer legs, body and muzzle around the same head.
  const SIZE = 0.12; // and is this much bigger all over
  function grow(pose, g) {
    const p = { ...pose }, { low, long } = shape;
    const hips = clamp((p.pelvisY - 13) / 14, 0, 1), chest = clamp((p.chestY - 12) / 15, 0, 1);
    p.pelvisY += (6 * g - low) * hips;
    p.chestY += (6 * g - low) * chest;
    p.headY += (7.5 * g - low) * chest;
    p.pelvisZ -= 3 * g + long / 2;
    p.chestZ += 2.5 * g + long / 2;
    p.headZ += 3.5 * g + long / 2;
    for (const leg of LEGS) p[leg + 'Z'] += leg[0] === 'f' ? 2.5 * g + long / 2 : -3 * g - long / 2;
    return p;
  }

  // Fills in the capsules, turned to face the camera. Returns where the
  // head, mouth and collar are and which way they point: x = right, y = up on the screen, z = towards the viewer.
  function skeleton(pose, yaw) {
    const g = pose.grown || 0, roll = pose.roll || 0;
    const p = grow(pose, g);
    const sinR = Math.sin(roll), cosR = Math.cos(roll);
    const sinY = Math.sin(yaw), cosY = Math.cos(yaw);
    const view = u => {
      const v = roll ? [u[0] * cosR - (u[1] - 15) * sinR, 15 + u[0] * sinR + (u[1] - 15) * cosR, u[2]] : u;
      const x = v[0] * cosY + v[2] * sinY, z = v[2] * cosY - v[0] * sinY;
      return [x, v[1] * COS_T - z * SIN_T, z * COS_T + v[1] * SIN_T];
    };
    const [sr, cr] = [Math.sin(p.headRoll), Math.cos(p.headRoll)];
    const [sp, cp] = [Math.sin(p.headPitch), Math.cos(p.headPitch)];
    const [sh, ch] = [Math.sin(p.headYaw), Math.cos(p.headYaw)];
    const head = [0, p.headY, p.headZ];
    const onHead = (x, y, z) => {
      const x1 = x * cr - y * sr, y1 = x * sr + y * cr;
      const y2 = y1 * cp + z * sp, z2 = z * cp - y1 * sp;
      return add(head, [x1 * ch + z2 * sh, y2, z2 * ch - x1 * sh]);
    };
    let n = 0;
    const put = (a, ra, b, rb) => {
      from.set([...view(a), ra], n * 4);
      to.set([...view(b), rb], n * 4);
      n++;
    };

    const pelvis = [p.pelvisX, p.pelvisY, p.pelvisZ], chest = [0, p.chestY, p.chestZ];
    const belly = [p.pelvisX * 0.3, mix(p.pelvisY, p.chestY, 0.5) + 0.5, mix(p.pelvisZ, p.chestZ, 0.5)];
    const neck = [0, mix(p.chestY, p.headY, 0.55), mix(p.chestZ, p.headZ, 0.55)];
    put(pelvis, 10.4, belly, 10.6);
    put(belly, 10.6, chest, 11.2);
    put(chest, 10.5, neck, 9);
    put(onHead(0, shape.puffs ? 9 : 2, 0), shape.puffs ? 15.5 : 17, onHead(0, -5, 3), 15.8);

    for (const leg of LEGS) {
      const side = leg[1] === 'l' ? 1 : -1, front = leg[0] === 'f';
      const hip = add(front ? chest : pelvis, [side * 6, -3, front ? 1 : -1]);
      const paw = [p[leg + 'X'] + (front ? 0 : p.pelvisX * 0.7), p[leg + 'Y'] + 4.6, p[leg + 'Z']];
      const mid = knee(hip, paw, 11.5 + 3.4 * g - 0.5 * shape.low, front ? -1 : 1);
      put(hip, front ? 5.6 : 6.8, mid, front ? 4.6 : 5);
      put(mid, front ? 4.6 : 5, paw, shape.puffs ? 5.6 : 4.2);
      put(paw, 4.6, add(paw, [0, -0.3 - p[leg + 'Y'] * 0.3, 3.4]), 4.3);
    }

    const tail = [];
    let tip = [p.pelvisX, p.pelvisY + 4, p.pelvisZ - 7];
    for (let i = 0; i < 9; i++) {
      tail.push(tip);
      const up = p.tailLift + i * (0.13 + shape.curl) * clamp(p.tailLift * 2, 0, 1), side = p.tailSide * (0.3 + i * 0.13);
      const l = 3.6 * shape.tail;
      tip = add(tip, [Math.sin(side) * l, Math.sin(up) * Math.cos(side) * l, -Math.cos(up) * Math.cos(side) * l]);
      tip[1] = Math.max(tip[1], 4);
    }
    const w = shape.tailWide;
    for (let i = 0; i < 4; i++) put(tail[i * 2], (4.4 - i * 0.3) * w, tail[i * 2 + 2], shape.puffs && i === 3 ? 6.5 : (4.1 - i * 0.3) * w);

    for (const side of [1, -1]) {
      const f = p.ear;
      if (shape.ears === 'up' || shape.ears === 'long') {
        const tall = shape.ears === 'long' ? 1 : 0;
        const mid = onHead(side * mix(11.5, 8, tall), mix(19, 27, tall), -2 - 5 * f);
        put(onHead(side * mix(9.5, 6, tall), 11, -1), mix(6, 4, tall), mid, mix(4.4, 4.6, tall));
        put(mid, mix(4.4, 4.6, tall), onHead(side * mix(14, 10.5 + 5 * f, tall), mix(26, 41 - 6 * f, tall), -2 - mix(8, 20, tall) * f), mix(1.5, 3.2, tall));
      } else {
        const puff = shape.ears === 'fluffy' ? 1.8 : 0;
        const mid = onHead(side * (18.5 + 4 * f), 6 + 7 * f, -1 - 4 * f);
        put(onHead(side * 12, 13, -1), 4 + puff, mid, 5.4 + puff);
        put(mid, 5.4 + puff, onHead(side * (19 + 11 * f), -9 + 19 * f, 1 - 9 * f), 5 + puff);
      }
    }
    const drop = p.mouth * 7;
    const m = 3.2 * g + shape.snout, wide = shape.snoutWide; // longer muzzle
    put(onHead(0, -7, 12), 9.2 * wide, onHead(0, -6.5, 18.5 + m), 7.6 * wide);
    put(onHead(0, -9.5, 11), 7 * wide, onHead(0, -9.5 - drop, 16 + m), 5.8 * wide);
    const t = p.tongue;
    if (t > 0.05 && p.mouth > 0.08) {
      put(onHead(0, -11 - drop * 0.5, 17 + m), 3, onHead(0, -13 - drop * 0.6 - 4 * t, 21 + m + 3 * t), 2.6);
    } else put(onHead(0, -8, 12), 1, onHead(0, -8, 12), 1);
    // Thinner muzzle = nose and smile sit further back on it
    const noseZ = 25 + m - 7.6 * (1 - wide), nose = shape.whiskers ? 1.9 : 2.7;
    put(onHead(-1.4, shape.whiskers ? -3 : -1.5, noseZ), nose, onHead(1.4, shape.whiskers ? -3 : -1.5, noseZ), nose);
    for (const side of [1, -1]) { // an open eye is a ball, a closed one a thin line
      const w = 2.6 * (1 - p.eye), r = mix(0.8, 3.3, p.eye), out = mix(18.4, 16.6, p.eye);
      const y = 0.32 * out + 1, z = 0.8 * out + 0.5;
      put(onHead(side * 0.5 * out - w, y, z + side * w * 0.6), r, onHead(side * 0.5 * out + w, y, z - side * w * 0.6), r);
    }
    put(onHead(0, -4, noseZ + 0.8), 0.5, onHead(0, -9.3, noseZ + 0.6), 0.5);
    for (const side of [1, -1]) put(onHead(0, -9.3, noseZ + 0.6), 0.5, onHead(side * 4.6 * wide, -11, noseZ - 2), 0.5);
    const whiskers = [];
    if (shape.whiskers) {
      for (const side of [1, -1]) for (const lean of [-3, 0, 3]) {
        whiskers.push([view(onHead(side * 6, -7 + lean * 0.4, 17 + m)), view(onHead(side * 21, -6 + lean * 1.5, 14 + m))]);
      }
    }
    const toView = (a, b) => view(b).map((v, i) => v - view(a)[i]); // direction from a to b
    const along = [0, neck[1] - chest[1], neck[2] - chest[2]];
    const long = Math.hypot(...along) || 1;
    const axis = along.map(v => v / long);
    const ring = add(chest, axis.map(v => v * 5.5));
    const forward = [0, -axis[2], axis[1]]; // down the chest, at right angles to the collar
    return {
      whiskers, head: view(head), mouth: view(onHead(0, -11.5, 22 + m)),
      headAxes: [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(a => toView(head, onHead(...a))),
      ring: view(ring), ringAxis: toView([0, 0, 0], axis),
      bell: view(add(ring, add(forward.map(v => v * 13.5), axis.map(v => v * -3.4))))
    };
  }

  // ---------- Drawing ----------

  function drawShadow(ctx, long, yaw) {
    ctx.save();
    ctx.translate(4, 1);
    ctx.scale(22 + long * Math.abs(Math.sin(yaw)), 11 + long * 0.4 * Math.abs(Math.cos(yaw)));
    const g = ctx.createRadialGradient(0, 0, 0.2, 0, 0, 1);
    g.addColorStop(0, `rgba(${C.shadow}, 0.28)`);
    g.addColorStop(0.6, `rgba(${C.shadow}, 0.12)`);
    g.addColorStop(1, `rgba(${C.shadow}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSleep(ctx, x, y, amount, time) {
    if (amount < 0.02) return;
    ctx.fillStyle = C.zzz;
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const t = (time * 0.35 + i / 3) % 1;
      ctx.globalAlpha = amount * Math.sin(Math.PI * t);
      ctx.font = `800 ${7 + 7 * t}px system-ui, sans-serif`;
      ctx.fillText('z', x + 14 + 12 * t, y - 20 - 28 * t);
    }
    ctx.globalAlpha = 1;
  }

  function drawBark(ctx, x, y, amount, side) {
    if (amount < 0.05) return;
    const k = Math.min(1, amount * 1.4);
    ctx.save();
    ctx.translate(x + side * 34, y - 32);
    ctx.scale(k, k);
    ctx.rotate(side * 0.1);
    ctx.fillStyle = C.sticker;
    ctx.strokeStyle = C.dark;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.dark;
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(shape.word, 0, 0.5);
    ctx.restore();
  }

  // Slow machines get a coarser picture instead of a jerky one.
  let quality = 1, average = 16, before = 0;
  function watchSpeed() {
    const now = performance.now(), gap = now - before;
    before = now;
    if (gap > 250) return; // the page was hidden
    average += (gap - average) * 0.05;
    if (average > 24 && quality > 0.4) {
      quality *= 0.8;
      average = 16;
    }
  }

  function draw(ctx, x, y, scale, yaw, p, time) {
    if (!slots) return;
    watchSpeed();
    scale *= 1 + SIZE * (p.grown || 0);
    const full = HALF * 2 * scale * ctx.getTransform().a * 1.25;
    const size = Math.round(Math.min(640, full) * quality);
    if (canvas.width !== size) canvas.width = canvas.height = size;
    gl.viewport(0, 0, size, size);
    const { whiskers, head, mouth, headAxes, ring, ringAxis, bell } = skeleton(p, yaw);
    gl.uniform4fv(slots.A, from);
    gl.uniform4fv(slots.B, to);
    gl.uniform3fv(slots.head, head);
    if (p.ball) {
      gl.uniform4f(slots.ball, mouth[0] + p.ball.x, mouth[1] + p.ball.y, mouth[2], BALL.radius);
      gl.uniform1i(slots.toyShape, TOYS[p.ball.toy].shape);
      gl.uniform3fv(slots.toyColor, channels(TOYS[p.ball.toy].color));
    } else gl.uniform4f(slots.ball, 0, 0, 0, 0);
    gl.uniform1f(slots.pixel, HALF * 2 / size);
    gl.uniform3fv(slots.fur, coat.fur);
    gl.uniform3fv(slots.earFur, coat.ear);
    gl.uniform3fv(slots.cream, coat.cream);
    const dressed = !p.bare;
    gl.uniform4f(slots.ring, ...ring, dressed && collar ? 1 : 0);
    gl.uniform3fv(slots.ringAxis, ringAxis);
    gl.uniform3fv(slots.bell, bell);
    if (collar) gl.uniform3fv(slots.ringColor, collar);
    gl.uniform1i(slots.hat, dressed && hat ? hat.shape : 0);
    gl.uniform1f(slots.hatLift, shape.puffs ? 5.5 : 0);
    if (hat) {
      gl.uniform3fv(slots.hatMain, hat.main);
      gl.uniform3fv(slots.hatTrim, hat.trim);
    }
    ['headX', 'headY', 'headZ'].forEach((name, i) => gl.uniform3fv(slots[name], headAxes[i]));
    gl.uniform1f(slots.dirt, p.dirt || 0);
    gl.uniform1f(slots.wet, p.wet || 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    drawShadow(ctx, 14, yaw);
    ctx.translate(0, -(p.lift || 0)); // in the air
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvas, -HALF, -HALF - UP, HALF * 2, HALF * 2);
    ctx.strokeStyle = 'rgba(60, 45, 40, 0.75)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (const [a, b] of whiskers) {
      if (a[2] < head[2] + 7) continue; // on the far side of the face
      ctx.moveTo(a[0], -a[1]);
      ctx.lineTo(b[0], -b[1]);
    }
    ctx.stroke();
    drawSleep(ctx, head[0], -head[1], p.zzz, time);
    drawBark(ctx, head[0], -head[1], p.bark, Math.sin(yaw) < 0 ? -1 : 1);
    ctx.restore();
  }

  const mouthAt = (p, yaw) => skeleton(p, yaw).mouth.map(v => v * (1 + SIZE * (p.grown || 0)));

  return {
    poseAt, mixPoses, draw, mouthAt, wear,
    get longer() { return shape.long / 2 + shape.snout; }, // how much further the mouth reaches
    supported: Boolean(gl)
  };
})();
