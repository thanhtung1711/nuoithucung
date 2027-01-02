// The dog: turns (clip, time) into a pose, and draws a pose as a solid 3D shape.
// The skeleton is a list of capsules. A WebGL shader melts them into one surface.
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

  // Rabbits push off with both hind legs at once
  const HOPS = {
    walk: { phase: { fl: 0, fr: 0.04, bl: 0.42, br: 0.42 }, duty: 0.5, lift: 6, bob: 1.6 },
    run: { phase: { fl: 0, fr: 0.05, bl: 0.45, br: 0.45 }, lift: 11, bob: 5 }
  };

  // Cats do not wag, and sit up straight with the front paws together.
  function beFeline(p, name, wave) {
    if (name === 'stand') p.tailSide = 0.3 * wave(1.7);
    if (name !== 'sit') return;
    p.tailSide = 0.9 + 0.2 * wave(1.3);
    p.chestY += 3;
    p.headY += 4;
    p.flX = 4.4;
    p.frX = -4.4;
  }

  // clock is in seconds, except for walk and run where it counts step cycles.
  function poseAt(name, clock) {
    const clip = shape.hops && HOPS[name] ? { ...DOG_CLIPS[name], ...HOPS[name] } : DOG_CLIPS[name];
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
    if (shape.quiet && name !== 'bark') p.mouth = p.tongue = 0;
    if (shape.feline) beFeline(p, name, wave);
    return p;
  }

  // ---------- Shader ----------

  // The pet is a mesh of capsules. The vertex shader moves every corner onto the merged surface,
  // so joints melt together in any pose, while each pixel is painted only once.
  // Part order: 0-2 torso, 3 skull, 4-15 legs (thigh, shin, foot), 16-19 tail,
  // 20-23 ears, 24 muzzle, 25 jaw, 26 tongue, 27 nose, 28-29 eyes, 30-32 smile
  const shared = `#version 300 es
precision highp float;
precision highp int;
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
uniform float girth;                 // of the neck, 1 = a dog
uniform vec3 iris, noseInk, lineInk; // lineInk = mouth and closed eyes
uniform vec4 stripe, inner;          // tabby stripes, inside of the ears; w = 1 when there are any
uniform float irisOn;
uniform vec3 back, front, flank;     // which way the back, the chest and the left side face
uniform vec2 pupil;                  // half width and height
uniform int face;                    // 0 plain, 1 patch, 2 blaze, 3 mask
uniform float bib, socks, earTop, curly;
uniform vec4 gape;                   // open mouth, seen from the head: half width, top, depth, how far forward it starts
uniform vec3 lightFrom, bright, shady, rim; // where the light is, its colour, that of the shaded side, and of the edge towards it
uniform float headReach;             // how far ears and hat may stick out
const float STICKER = 3.6;
const float SNOUT = 5.; // how softly the muzzle runs into the cheeks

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
  return melt(d, tail, curly > .5 ? 2. : 7.);
}
float ears(vec3 p) {
  return min(melt(part(20, p), part(21, p), 5.), melt(part(22, p), part(23, p), 5.));
}
float muzzle(vec3 p) { return melt(part(24, p), part(25, p), 2.5); }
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
  float band = length(max(abs(vec2(out_ - 12.4 * girth, up)) - vec2(.5, 1.7), 0.)) - .8;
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
  float far = length(p - head) - headReach;   // skip the face when it is nowhere near
  if (far > 6.) return min(d, far);
  d = melt(d, muzzle(p), SNOUT);
  d = min(melt(d, ears(p), 1.2), hatOn(p));
  return min(d, min(part(26, p), ink(p)));
}
float skin(vec3 p) { return melt(melt(coat(p), muzzle(p), SNOUT), ears(p), 1.2); }
`;
  const PLACE = `vec4(p.x / ${HALF}., (p.y - ${UP}.) / ${HALF}., -p.z / 100., 1.)`;

  const bodyVertex = shared + `
in vec4 spot;    // xyz = direction from the middle line (z along it), w = how far along it
in float which;
uniform float halo; // width of the white edge, 0 = the pet itself
out vec3 at, normal; out float open; flat out int kind;
void main() {
  int i = kind = int(which);
  vec3 ab = B[i].xyz - A[i].xyz;
  float size = length(ab);
  vec3 axis = size > .001 ? ab / size : vec3(0, 1, 0);
  vec3 side = normalize(cross(axis, abs(axis.y) < .9 ? vec3(0, 1, 0) : vec3(1, 0, 0)));
  vec3 way = side * spot.x + cross(axis, side) * spot.y + axis * spot.z;
  vec3 p = mix(A[i].xyz, B[i].xyz, spot.w) + way * (mix(A[i].w, B[i].w, spot.w) + halo);
  normal = way;
  open = 1.;
  if (halo > 0.) {
    gl_Position = ${PLACE};
    gl_Position.z = .99;
    return;
  }
  if (i < 26) {
    // Joints only swell a little. A corner further inside another part stays hidden there:
    // pushed all the way out it would leave a dent.
    float out_ = 0.;
    for (int k = 0; k < 4; k++) out_ = min(out_ - skin(p + way * out_) * .9, 2.4);
    p += way * out_;
    vec2 e = vec2(.35, -.35);
    normal = normalize(e.xyy * skin(p + e.xyy) + e.yyx * skin(p + e.yyx) + e.yxy * skin(p + e.yxy) + e.xxx * skin(p + e.xxx));
    open = clamp(scene(p + normal * 5.) / 5., 0., 1.);
  }
  at = p;
  gl_Position = ${PLACE};
}`;

  const bodyFragment = shared + `
in vec3 at, normal; in float open; flat in int kind;
uniform float halo;
out vec4 color;
// Bumps that stay in place on the body or the head
float curls(vec3 p) {
  vec3 h = p - head, b = p - A[0].xyz;
  h = vec3(dot(h, headX), dot(h, headY), dot(h, headZ)) * .95;
  b = vec3(dot(b, flank), dot(b, back), dot(b, front)) * .95;
  float near = smoothstep(26., 20., length(p - head));
  return .55 * mix(sin(b.x) * sin(b.y) * sin(b.z), sin(h.x) * sin(h.y) * sin(h.z), near);
}
vec3 turned(vec3 v) { return vec3(dot(v, headX), dot(v, headY), dot(v, headZ)); }
// 0 to 1: how much of a stripe is here
float tabby(vec3 p) {
  vec3 q = onHead(p);
  float skull = min(length(p - A[3].xyz) - A[3].w, length(p - B[3].xyz) - B[3].w);
  float trunk = min(part(0, p), part(1, p)), tail = 1e3, at = 0.;
  for (int i = 16; i < 20; i++) {
    float d = part(i, p);
    if (d < tail) {
      vec3 ab = B[i].xyz - A[i].xyz;
      tail = d;
      at = float(i) + clamp(dot(p - A[i].xyz, ab) / dot(ab, ab), 0., 1.);
    }
  }
  float legs = 1e3;
  for (int i = 4; i < 15; i++) legs = min(legs, part(i, p));
  if (skull < min(trunk, tail) && skull < part(2, p)) {
    float brow = smoothstep(9., 12., q.y) * smoothstep(-9., -5., q.z);
    float lines = smoothstep(.45, .75, cos(q.x * 1.15)) * step(abs(q.x), 8.2);
    float cheek = smoothstep(12.5, 14., abs(q.x)) * smoothstep(.35, .7, sin(q.y * .95 + abs(q.x) * .3)) * smoothstep(6., 3., q.y);
    return max(brow * lines, cheek);
  }
  if (tail < min(trunk, legs)) return smoothstep(.2, .6, sin(at * 9.4));
  vec3 spine = B[1].xyz - A[0].xyz, r = p - A[0].xyz;
  float along = dot(r, spine) / length(spine);
  float high = dot(r - spine * dot(r, spine) / dot(spine, spine), back);
  return smoothstep(.25, .6, sin(along * .82 + 1.)) * smoothstep(-3., 2.5, high);
}
// An eye with a coloured iris. i = which part it is
vec3 eyeball(int i, vec3 n) {
  vec3 q = onHead(A[i].xyz), m = turned(n);
  vec3 gaze = normalize(vec3(sign(q.x) * .30, .06, 1.));
  vec3 side = normalize(cross(vec3(0, 1, 0), gaze));
  vec2 v = vec2(dot(m, side), dot(m, cross(gaze, side)));
  float soft = .06 + pixel * .12;
  vec3 c = mix(iris * 1.12, iris * .72, smoothstep(-.5, .8, v.y));
  c = mix(${rgb(C.dark)}, c, smoothstep(1. - soft, 1. + soft, length(v / pupil)));
  c = mix(c, ${rgb(C.dark)}, smoothstep(.86 - soft, .86 + soft, length(v)));
  c = mix(c, vec3(1.), smoothstep(.27 + soft, .27 - soft, length(v - vec2(-.24, .36))));
  return mix(c, vec3(1.), .8 * smoothstep(.12 + soft, .12 - soft, length(v - vec2(.28, -.34))));
}
vec3 paint(vec3 p, vec3 n) {
  float body = coat(p), ear = ears(p), snout = muzzle(p);
  vec3 c = stripe.w > .5 ? mix(fur, stripe.rgb, tabby(p)) : fur;
  float skull = min(length(p - A[3].xyz) - A[3].w, length(p - B[3].xyz) - B[3].w);
  float trunk = min(part(0, p), min(part(1, p), part(2, p)));
  if (bib > .5) {
    float light = max(dot(n, front) - .12, dot(n, -back));
    c = mix(c, cream, smoothstep(.42, .52, light) * smoothstep(-.4, .4, skull - trunk));
  }
  if (face > 0 && skull < trunk + 1.) {
    vec3 q = onHead(p);
    float ax = abs(q.x), on = 0.;
    if (face == 1) on = smoothstep(1.06, .98, length((q.xy - vec2(8.6, 6.5)) / vec2(6.6, 7.6)));
    if (face == 2) on = smoothstep(.4, -.4, ax - 1.9 - .75 * max(4. - q.y, 0.)) * smoothstep(17., 15., q.y);
    if (face == 3) on = smoothstep(.4, -.4, q.y - (1. + 9.5 * smoothstep(1., 6., ax) - 11. * smoothstep(10., 16., ax)));
    c = mix(c, face == 1 ? earFur : cream, on * smoothstep(-.5, .5, q.z - 1.));
  }
  for (int i = 0; i < 4; i++) c = mix(cream, c, smoothstep(.2, .7, part(6 + i * 3, p) - .9 - socks));
  c = mix(cream, c, smoothstep(.2, .7, part(19, p) - .3));
  c = mix(cream, c, smoothstep(-.3, .3, snout - body));
  vec3 lobe = earFur;
  if (inner.w > .5) {
    vec3 q = onHead(p);
    lobe = mix(lobe, inner.rgb, smoothstep(.70, .82, turned(n).z) * smoothstep(13., 15., q.y) * smoothstep(earTop, earTop - 2., q.y));
  }
  c = mix(lobe, c, smoothstep(-.25, .25, ear - min(body, snout)));
  float rest = min(body, min(ear, snout));
  if (gape.z > .1) {
    vec3 q = onHead(p);
    vec2 v = vec2(q.x / gape.x, (gape.y - q.y) / gape.z);   // 0 to 1 downwards
    float soft = pixel / gape.x + .04, lip = v.y - .37 * abs(q.x) / gape.z;
    float hole = smoothstep(1. + soft, 1. - soft, length(vec2(v.x, max(v.y, 0.)))) * smoothstep(-soft, soft, lip);
    c = mix(c, ${rgb(C.throat)}, hole * step(gape.w, q.z));
  }
  if (part(26, p) < rest) c = ${rgb(C.tongue)};
  return c;
}
void main() {
  if (halo > 0.) { color = vec4(mix(vec3(1.), bright, .55), 1.); return; }
  vec3 p = at, n = normalize(normal), c;
  if (curly > .5) {
    vec2 e = vec2(.35, -.35);
    n = normalize(n + (e.xyy * curls(p + e.xyy) + e.yyx * curls(p + e.yyx) + e.yxy * curls(p + e.yxy) + e.xxx * curls(p + e.xxx)) * 2.04); // 2.04 = the true slope for this e
  }
  if (kind > 26) {
    c = kind == 27 ? noseInk : lineInk;
    float shine = smoothstep(.86, .90, dot(n, normalize(vec3(-.35, .5, .8))));
    if ((kind == 28 || kind == 29) && A[28].w > 2.) {
      if (irisOn > .5) c = eyeball(kind, n);
      else c = mix(${rgb(C.dark)}, vec3(1.), shine);
    } else c += .25 * shine;
    c *= mix(vec3(1.), bright, .6); // the eyes stay lively at night
  } else {
    float lit = smoothstep(-.35, .55, dot(n, lightFrom));
    c = kind == 26 ? ${rgb(C.tongue)} : paint(p, n);
    c = mix(c, vec3(.40, .33, .26), dirt);
    c *= mix(vec3(.72, .60, .58), vec3(1.06, 1.04, 1.), lit) * mix(.72, 1., open) * mix(shady, bright, lit);
    c += rim * pow(1. - clamp(n.z, 0., 1.), 2.5) * smoothstep(.1, .8, dot(n, normalize(vec3(lightFrom.xy, 0.)))) * open;
    c = c * (1. - .26 * wet) + .4 * wet * pow(max(dot(n, normalize(vec3(-.35, .6, .75))), 0.), 24.);
  }
  color = vec4(min(c, 1.), 1.);
}`;

  // Hat, collar and toy: each a small square with rays only for that one thing
  const gearVertex = shared + `
in vec4 spot;
uniform vec4 bounds; // middle and radius
out vec2 uv;
void main() {
  vec3 p = bounds.xyz + vec3(spot.xy * bounds.w, 0.);
  uv = p.xy;
  gl_Position = ${PLACE};
}`;
  const gearFragment = shared + `
in vec2 uv;
uniform vec4 bounds;
uniform int gear; // 0 toy, 1 collar, 2 hat
out vec4 color;
float thing(vec3 p) { return gear == 0 ? toy(p) : gear == 1 ? collar(p) : hatOn(p); }
void main() {
  vec3 p = vec3(uv, bounds.z + bounds.w);
  float d = 0., nearest = 1e3;
  bool hit = false;
  for (int i = 0; i < 60; i++) {
    d = thing(p);
    nearest = min(nearest, d);
    if (d < .05) { hit = true; break; }
    p.z -= d * .92;
    if (p.z < bounds.z - bounds.w) break;
  }
  if (!hit) {
    float edge = 1. - smoothstep(STICKER - pixel, STICKER + pixel, nearest);
    if (edge < .01) discard;
    color = vec4(mix(vec3(1.), bright, .55), 1.) * edge;
    gl_FragDepth = .995;
    return;
  }
  gl_FragDepth = .5 - p.z / 200.;
  vec2 e = vec2(.35, -.35);
  vec3 n = normalize(e.xyy * thing(p + e.xyy) + e.yyx * thing(p + e.yyx) + e.yxy * thing(p + e.yxy) + e.xxx * thing(p + e.xxx));
  float lit = smoothstep(-.35, .55, dot(n, lightFrom));
  float open = clamp(thing(p + n * 5.) / 5., 0., 1.);
  vec3 c;
  if (gear == 0) {
    float seam = toyShape == 0 ? abs(n.y - .5 * sin(2. * atan(n.x, n.z))) : 1.;
    c = mix(vec3(1.), toyColor, smoothstep(.06, .12, seam)) * mix(.78, 1.05, lit) * bright; // like the one on the ground (game.js)
  } else {
    c = gear == 2 ? hatPaint(p, n) : length(p - bell) < 3.5 ? vec3(.98, .80, .30) : ringColor;
    c *= mix(vec3(.70, .66, .68), vec3(1.05), lit) * mix(.78, 1., open) * mix(shady, bright, lit);
    c += .10 * smoothstep(.65, 1., dot(n, normalize(vec3(-.35, .6, .75))));
  }
  color = vec4(min(c, 1.), 1.);
}`;

  // One capsule per part: rings of corners from end to end
  const DETAIL = [18, 5, 3]; // corners around, rings per round end, steps along
  const FINE = [32, 9, 4], FACE = [3, 24, 25]; // skull, muzzle and jaw are seen up close
  function makeMesh() {
    const spots = [], corners = [];
    for (let part = 0; part < PARTS; part++) {
      const [around, caps, middle] = FACE.includes(part) ? FINE : part < 26 ? DETAIL : [12, 5, 1];
      const rings = [];
      for (let i = 0; i <= caps; i++) rings.push([-Math.cos(i / caps * Math.PI / 2), 0]);
      for (let i = 1; i < middle; i++) rings.push([0, i / middle]);
      for (let i = 0; i <= caps; i++) rings.push([Math.sin(i / caps * Math.PI / 2), 1]);
      const first = spots.length / 5;
      rings.forEach(([z, t], r) => {
        const wide = Math.sqrt(Math.max(0, 1 - z * z));
        for (let k = 0; k <= around; k++) {
          const a = k / around * TAU;
          spots.push(Math.cos(a) * wide, Math.sin(a) * wide, z, t, part);
          if (r && k) {
            const at = first + r * (around + 1) + k, under = at - around - 1;
            corners.push(at, at - 1, under, under, at - 1, under - 1);
          }
        }
      });
    }
    return { spots: new Float32Array(spots), corners: new Uint16Array(corners) };
  }

  const canvas = document.createElement('canvas');
  canvas.className = 'pet-layer';
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true });
  const from = new Float32Array(PARTS * 4), to = new Float32Array(PARTS * 4);
  let slots = null;    // uniforms of the shader in use, null while there is no graphics context
  let shaders = null;  // { body, gear }

  const channels = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  let coat, collar, hat, shape;
  const FACES = { patch: 1, blaze: 2, mask: 3 };
  function wear({ fur, ear, cream, stripe, inner, iris, nose, line, face, bib, socks, curly }, newCollar = {}, newHat = {}, newShape = Object.values(KINDS)[0]) {
    shape = newShape;
    coat = { fur: channels(fur), ear: channels(ear), cream: channels(cream),
      stripe: stripe ? [...channels(stripe), 1] : [0, 0, 0, 0], inner: inner ? [...channels(inner), 1] : [0, 0, 0, 0],
      iris: iris && channels(iris), nose: channels(nose || C.dark), line: channels(line || C.dark),
      face: FACES[face] || 0, bib: bib ? 1 : 0, socks: socks || 0, curly: curly ? 1 : 0, whisker: line || '#3C2D28' };
    collar = newCollar.main ? channels(newCollar.main) : null;
    hat = newHat.shape ? { shape: newHat.shape, main: channels(newHat.main), trim: channels(newHat.trim) } : null;
  }
  wear(Object.values(DOG_COATS)[0]);

  const NAMES = ['gape', 'curly', 'halo', 'bounds', 'gear', 'A', 'B', 'head', 'ball', 'toyShape', 'toyColor', 'pixel', 'dirt', 'wet', 'fur', 'earFur', 'cream', 'ring', 'ringAxis', 'bell', 'ringColor',
      'girth', 'iris', 'irisOn', 'noseInk', 'lineInk', 'stripe', 'inner', 'back', 'front', 'flank', 'pupil', 'face', 'bib', 'socks', 'earTop', 'headReach', 'lightFrom', 'bright', 'shady', 'rim', 'hat', 'hatLift', 'headX', 'headY', 'headZ', 'hatMain', 'hatTrim'];

  let bodyShape = null, square = null, corners = 0; // the capsules, one square, how many corners to draw
  function build(vertex, fragment) {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, 'spot');
    gl.bindAttribLocation(program, 1, 'which');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    const places = {};
    for (const name of NAMES) places[name] = gl.getUniformLocation(program, name);
    return { program, places };
  }

  function use({ program, places }) {
    gl.useProgram(program);
    slots = places;
  }

  function setUp() {
    shaders = { body: build(bodyVertex, bodyFragment), gear: build(gearVertex, gearFragment) }; // both now: this may take a moment
    const mesh = makeMesh();
    corners = mesh.corners.length;
    const fill = (target, data) => {
      gl.bindBuffer(target, gl.createBuffer());
      gl.bufferData(target, data, gl.STATIC_DRAW);
    };
    bodyShape = gl.createVertexArray();
    gl.bindVertexArray(bodyShape);
    fill(gl.ARRAY_BUFFER, mesh.spots);
    fill(gl.ELEMENT_ARRAY_BUFFER, mesh.corners);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16);
    square = gl.createVertexArray();
    gl.bindVertexArray(square);
    fill(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 0, 1, -1, 0, 0, -1, 1, 0, 0, 1, 1, 0, 0]));
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    // Draw each once, out of sight: Safari only gets a shader ready when it is first used
    gl.enable(gl.BLEND);
    use(shaders.gear);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
    use(shaders.body);
    gl.bindVertexArray(bodyShape);
    gl.drawElements(gl.TRIANGLES, corners, gl.UNSIGNED_SHORT, 0);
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
    const air = p.breath || 0; // 0 to 1: how full the lungs are
    const belly = [p.pelvisX * 0.3, mix(p.pelvisY, p.chestY, 0.5) + 0.5 + 1.2 * air, mix(p.pelvisZ, p.chestZ, 0.5)];
    const neck = [0, mix(p.chestY, p.headY, 0.55), mix(p.chestZ, p.headZ, 0.55)];
    const slim = shape.slim || 1, puffs = shape.puffs, mane = puffs ? 2.6 : 0;
    put(pelvis, 10.4 * slim * (shape.rump || 1) + 1.6 * air, belly, 10.6 * slim + 3.4 * air);
    put(belly, 10.6 * slim + 3.4 * air, chest, 11.2 * slim + mane + 3 * air);
    put(chest, 10.5 * slim + mane + 3 * air, neck, 9 * slim + 1.2 * air);
    put(onHead(0, puffs ? 13 : 2, puffs ? -1 : 0), puffs ? 14.5 : 17, onHead(0, -5, 3), 15.8);

    for (const leg of LEGS) {
      const side = leg[1] === 'l' ? 1 : -1, front = leg[0] === 'f';
      const hip = add(front ? chest : pelvis, [side * 6, -3, front ? 1 : -1]);
      const paw = [p[leg + 'X'] + (front ? 0 : p.pelvisX * 0.7), p[leg + 'Y'] + 4.6 * slim, p[leg + 'Z']];
      const mid = knee(hip, paw, 11.5 + 3.4 * g - 0.5 * shape.low, front ? -1 : 1);
      put(hip, (front ? 5.6 : 6.8) * slim, mid, (front ? 4.6 : 5) * slim);
      put(mid, (front ? 4.6 : 5) * slim, paw, 4.2 * slim);
      if (puffs) put(add(paw, [0, 4.6, -0.5]), 6, add(paw, [0, 2, 1.5]), 5.7);
      else put(paw, 4.6 * slim, add(paw, [0, -0.3 - p[leg + 'Y'] * 0.3, 3.4 + (front ? 0 : shape.feet || 0)]), 4.3 * slim);
    }

    const tail = [];
    let tip = [p.pelvisX, p.pelvisY + 4, p.pelvisZ - 7];
    for (let i = 0; i < 9; i++) {
      tail.push(tip);
      const up = p.tailLift + (shape.rise || 0) * clamp(p.tailLift * 2, 0, 1) + i * (0.13 + shape.curl) * clamp(p.tailLift * 2, 0, 1), side = p.tailSide * (0.3 + i * 0.13);
      const l = 3.6 * shape.tail;
      tip = add(tip, [Math.sin(side) * l, Math.sin(up) * Math.cos(side) * l, -Math.cos(up) * Math.cos(side) * l]);
      tip[1] = Math.max(tip[1], 4);
    }
    const w = shape.tailWide;
    for (let i = 0; i < 4; i++) {
      if (puffs && i === 3) put(tail[7], 7, tail[8], 7); // a ball at the end
      else put(tail[i * 2], (4.4 - i * 0.3) * w, tail[i * 2 + 2], (4.1 - i * 0.3) * w);
    }

    for (const side of [1, -1]) {
      const f = p.ear;
      if (shape.ears === 'cat') { // tall triangles, laid back when f grows
        const mid = onHead(side * 12, 19 - 2 * f, -1 - 5 * f);
        put(onHead(side * 9, 10, -1), 7.8, mid, 4.8);
        put(mid, 4.8, onHead(side * (15 + 3 * f), 29 - 5 * f, -2 - 9 * f), 0.9);
      } else if (shape.ears === 'big') { // like a bat's, with round tips
        const mid = onHead(side * 13, 20 - 2 * f, -1 - 5 * f);
        put(onHead(side * 9.5, 10, -1), 7.4, mid, 5.8);
        put(mid, 5.8, onHead(side * (17 + 3 * f), 31 - 5 * f, -2 - 9 * f), 2.4);
      } else if (shape.ears === 'up' || shape.ears === 'long') {
        const tall = shape.ears === 'long' ? 1 : 0;
        const mid = onHead(side * mix(11.5, 8, tall), mix(19, 28, tall), -2 - 5 * f);
        put(onHead(side * mix(9.5, 6, tall), 11, -1), mix(6, 4, tall), mid, mix(4.4, 4.6, tall));
        put(mid, mix(4.4, 4.6, tall), onHead(side * mix(14, 10.5 + 5 * f, tall), mix(26, 45 - 6 * f, tall), -2 - mix(8, 20, tall) * f), mix(1.5, 3.2, tall));
      } else {
        const puff = shape.ears === 'fluffy' ? 2.2 : 0;
        const mid = onHead(side * (18.5 + 4 * f), 6 + 7 * f, -1 - 4 * f);
        put(onHead(side * 12, 13, -1), 4 + puff, mid, 5.4 + puff);
        put(mid, 5.4 + puff, onHead(side * (19 + 11 * f), -9 + 19 * f, 1 - 9 * f), 5 + puff);
      }
    }
    const drop = 8 * p.mouth * (2 - p.mouth); // opens fast at first, so that panting shows
    const m = (shape.quiet ? 0.6 : 3.2) * g + shape.snout, wide = shape.snoutWide; // longer muzzle
    put(onHead(0, -7, 12), 9.2 * wide, onHead(0, -6.5, 18.5 + m), 7.6 * wide);
    put(onHead(0, -9.5, 11), 7 * wide, onHead(0, -9.5 - drop, 16 + m + Math.min(drop, 4)), (5.8 - 0.12 * drop) * wide);
    const t = p.tongue, lick = mix(1, wide, 0.6);
    if (t > 0.05 && p.mouth > 0.08) {
      // lies on the lower jaw and hangs over its lip
      put(onHead(0, -9.5 - drop * 0.7, 20 + m), 3 * lick, onHead(0, -10.5 - drop * 0.8 - 4 * t, 23.5 + m + 2.5 * t), 2.7 * lick);
    } else put(onHead(0, -8, 12), 1, onHead(0, -8, 12), 1);
    // Thinner muzzle = nose and smile sit further back on it
    const noseZ = 25 + m - 7.6 * (1 - wide), nose = shape.whiskers ? 1.9 : 2.7;
    put(onHead(-1.4, shape.whiskers ? -3 : -1.5, noseZ), nose, onHead(1.4, shape.whiskers ? -3 : -1.5, noseZ), nose);
    for (const side of [1, -1]) { // an open eye is a ball, a closed one a thin line
      const w = 2.6 * (1 - p.eye), r = mix(0.8, shape.eyes || 3.3, p.eye), out = mix(18.4, 19.8 - (shape.eyes || 3.3), p.eye);
      const y = 0.32 * out + 1, z = 0.8 * out + 0.5;
      put(onHead(side * 0.5 * out - w, y, z + side * w * 0.6), r, onHead(side * 0.5 * out + w, y, z - side * w * 0.6), r);
    }
    put(onHead(0, -4, noseZ + 0.8), 0.5, onHead(0, -9.3, noseZ + 0.6), 0.5);
    for (const side of [1, -1]) put(onHead(0, -9.3, noseZ + 0.6), 0.5, onHead(side * 4.6 * wide, -11, noseZ - 2), 0.5);
    const whiskers = [];
    if (shape.whiskers) {
      const root = Math.max(17 + m, 16); // never inside a flat face
      for (const side of [1, -1]) for (const lean of [-3, 0, 3]) {
        whiskers.push([view(onHead(side * 6, -7 + lean * 0.4, root)), view(onHead(side * 21, -6 + lean * 1.5, root - 3))]);
      }
    }
    const toView = (a, b) => view(b).map((v, i) => v - view(a)[i]); // direction from a to b
    const along = [0, neck[1] - chest[1], neck[2] - chest[2]];
    const long = Math.hypot(...along) || 1;
    const axis = along.map(v => v / long);
    const ring = add(chest, axis.map(v => v * 5.5));
    const forward = [0, -axis[2], axis[1]]; // down the chest, at right angles to the collar
    return {
      // Where it can be stroked; head and back are only there to tell the others apart
      spots: [
        { name: 'chin', side: 0, at: view(onHead(0, -14, 14)) },
        { name: 'ear', side: 1, at: view(onHead(14, 10, 0)) },
        { name: 'ear', side: -1, at: view(onHead(-14, 10, 0)) },
        { name: 'belly', side: 0, at: view([0, p.chestY - 7, p.chestZ + 9]) },
        { name: 'belly', side: 0, at: view(add(belly, [0, -8, 0])) },
        { name: 'head', side: 0, at: view(onHead(0, 10, 10)) },
        { name: 'back', side: 0, at: view(add(pelvis, [0, 9, 0])) }
      ],
      gape: [4.4 * wide, -9.6, drop * 1.05, 15 + m],
      whiskers, head: view(head), mouth: view(onHead(0, -11.5, 22 + m)),
      headAxes: [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(a => toView(head, onHead(...a))),
      back: toView([0, 0, 0], [0, 1, 0]), front: toView([0, 0, 0], [0, 0, 1]), flank: toView([0, 0, 0], [1, 0, 0]), ring: view(ring), ringAxis: toView([0, 0, 0], axis),
      bell: view(add(ring, add(forward.map(v => v * 13.5 * (shape.girth || slim)), axis.map(v => v * -3.4))))
    };
  }

  // ---------- Drawing ----------

  // The outline of the whole pet on the ground, away from the light. Uses the capsules of the last skeleton().
  const SHADOW_PARTS = 26; // without the tongue and the face
  function drawCast(ctx, { x, z, strength }, lift) {
    if (strength < 0.01) return;
    const spots = Array.from({ length: SHADOW_PARTS * 2 }, (_, i) => {
      const list = i % 2 ? to : from, n = (i >> 1) * 4;
      const up = Math.max(0, list[n + 1] * COS_T + list[n + 2] * SIN_T) + lift; // undo the tilt of the camera
      return [list[n] + up * x, list[n + 2] * COS_T - list[n + 1] * SIN_T + up * z, list[n + 3]];
    });
    ctx.save();
    ctx.scale(1, SIN_T);
    ctx.fillStyle = `rgba(${C.shadow}, ${0.085 * strength})`;
    for (const soft of [2.4, 0.8, -0.8]) { // three on top of each other = a soft edge
      ctx.beginPath(); // all in one path, so that overlapping parts do not get darker
      for (let i = 0; i < spots.length; i += 2) {
        const [ax, ay, a] = spots[i], [bx, by, b] = spots[i + 1];
        const ra = Math.max(0.3, a + soft), rb = Math.max(0.3, b + soft), far = Math.hypot(bx - ax, by - ay);
        if (far <= Math.abs(ra - rb) + 0.01) {
          const [cx, cy, r] = ra > rb ? [ax, ay, ra] : [bx, by, rb];
          ctx.moveTo(cx + r, cy);
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          continue;
        }
        const way = Math.atan2(by - ay, bx - ax), side = Math.acos((ra - rb) / far);
        ctx.moveTo(ax + ra * Math.cos(way + side), ay + ra * Math.sin(way + side));
        ctx.arc(ax, ay, ra, way + side, way - side + Math.PI * 2);
        ctx.arc(bx, by, rb, way - side, way + side);
        ctx.closePath();
      }
      ctx.fill();
    }
    ctx.restore();
  }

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

  // Everything the shaders need to know about this pet in this pose
  const PLAIN = { from: [-0.45, 0.75, 0.6], bright: [1, 1, 1], shady: [1, 1, 1], rim: [0, 0, 0] }; // shows the true colours
  let lamp = PLAIN;
  function send(size, { gape, head, headAxes, back, front, flank, ring, ringAxis, bell }, p, mouth) {
    gl.uniform4fv(slots.A, from);
    gl.uniform4fv(slots.B, to);
    gl.uniform3fv(slots.head, head);
    if (p.ball) {
      gl.uniform4f(slots.ball, mouth[0] + p.ball.x, mouth[1] + p.ball.y, mouth[2], BALL.radius);
      gl.uniform1i(slots.toyShape, TOYS[p.ball.toy].shape);
      gl.uniform3fv(slots.toyColor, channels(TOYS[p.ball.toy].color));
    } else gl.uniform4f(slots.ball, 0, 0, 0, 0);
    const far = Math.hypot(...lamp.from);
    gl.uniform3fv(slots.lightFrom, lamp.from.map(v => v / far));
    for (const name of ['bright', 'shady', 'rim']) gl.uniform3fv(slots[name], lamp[name]);
    gl.uniform4fv(slots.gape, gape);
    gl.uniform1f(slots.curly, coat.curly);
    gl.uniform1f(slots.pixel, HALF * 2 / size);
    gl.uniform3fv(slots.fur, coat.fur);
    gl.uniform3fv(slots.earFur, coat.ear);
    gl.uniform3fv(slots.cream, coat.cream);
    gl.uniform4fv(slots.stripe, coat.stripe);
    gl.uniform4fv(slots.inner, coat.inner);
    gl.uniform3fv(slots.noseInk, coat.nose);
    gl.uniform3fv(slots.lineInk, coat.line);
    gl.uniform1f(slots.irisOn, coat.iris ? 1 : 0);
    if (coat.iris) gl.uniform3fv(slots.iris, coat.iris);
    gl.uniform1f(slots.girth, shape.girth || shape.slim || 1);
    gl.uniform3fv(slots.back, back);
    gl.uniform3fv(slots.front, front);
    gl.uniform3fv(slots.flank, flank);
    gl.uniform2fv(slots.pupil, shape.feline ? [0.4, 0.66] : [0.6, 0.62]);
    gl.uniform1i(slots.face, coat.face);
    for (const name of ['bib', 'socks']) gl.uniform1f(slots[name], coat[name]);
    gl.uniform1f(slots.headReach, shape.puffs || shape.ears === 'long' ? 52 : 42);
    gl.uniform1f(slots.earTop, shape.ears === 'long' ? 43 : shape.ears === 'big' ? 30 : 27);
    const dressed = !p.bare;
    gl.uniform4f(slots.ring, ...ring, dressed && collar ? 1 : 0);
    gl.uniform3fv(slots.ringAxis, ringAxis);
    gl.uniform3fv(slots.bell, bell);
    if (collar) gl.uniform3fv(slots.ringColor, collar);
    gl.uniform1i(slots.hat, dressed && hat ? hat.shape : 0);
    gl.uniform1f(slots.hatLift, shape.puffs ? 8.5 : 0);
    if (hat) {
      gl.uniform3fv(slots.hatMain, hat.main);
      gl.uniform3fv(slots.hatTrim, hat.trim);
    }
    ['headX', 'headY', 'headZ'].forEach((name, i) => gl.uniform3fv(slots[name], headAxes[i]));
    gl.uniform1f(slots.dirt, p.dirt || 0);
    gl.uniform1f(slots.wet, p.wet || 0);
  }

  function paint(size, bones, p) {
    const { head, headAxes, mouth, ring } = bones;
    if (canvas.width !== size) canvas.width = canvas.height = size;
    gl.viewport(0, 0, size, size);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    use(shaders.body);
    send(size, bones, p, mouth);
    gl.bindVertexArray(bodyShape);
    for (const halo of [3.6, 0]) { // the white edge, then the pet on top
      gl.uniform1f(slots.halo, halo);
      gl.drawElements(gl.TRIANGLES, corners, gl.UNSIGNED_SHORT, 0);
    }
    const gears = []; // [which, middle, radius]
    if (p.ball) gears.push([0, [mouth[0] + p.ball.x, mouth[1] + p.ball.y, mouth[2]], 21]);
    if (collar && !p.bare) gears.push([1, ring, 14 * (shape.girth || shape.slim || 1) + 9]);
    if (hat && !p.bare) gears.push([2, head.map((v, i) => v + headAxes[1][i] * ((shape.puffs ? 8.5 : 0) + 20)), 30]);
    if (!gears.length) return;
    use(shaders.gear);
    send(size, bones, p, mouth);
    gl.bindVertexArray(square);
    gl.enable(gl.BLEND);
    for (const [gear, middle, radius] of gears) {
      gl.uniform1i(slots.gear, gear);
      gl.uniform4f(slots.bounds, ...middle, radius);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.disable(gl.BLEND);
  }

  // The pet's canvas is a layer of its own between two 2D canvases: under = what is behind it,
  // over = what is in front. Copying it into a 2D canvas every frame is slow in Safari.
  // flat = copy it anyway, for a picture that has to stay while the layer is used elsewhere.
  // shade = { x, z, strength } of its shadow outside (effects.js), or null for only a soft spot under it.
  // light = { from, bright, shady, rim }: where the light comes from and its colours (effects.js).
  // camera = { x, y, z }: how the two canvases are moved and enlarged, which its own layer has to follow.
  function draw(under, over, x, y, scale, yaw, p, time, flat = false, shade = null, light = PLAIN, camera = { x: 0, y: 0, z: 1 }) {
    if (!slots) return;
    lamp = light;
    scale *= 1 + SIZE * (p.grown || 0);
    const wide = HALF * 2 * scale, lift = p.lift || 0; // lift = in the air
    const bones = skeleton(p, yaw), { whiskers, head } = bones;
    paint(Math.round(Math.min(640, wide * camera.z * (window.devicePixelRatio || 1))), bones, p);

    under.save();
    under.translate(x, y);
    under.scale(scale, scale);
    if (shade) drawCast(under, shade, lift);
    drawShadow(under, 14, yaw);
    if (flat) under.drawImage(canvas, -HALF, -HALF - UP - lift, HALF * 2, HALF * 2);
    under.restore();
    if (!flat) {
      if (canvas.nextElementSibling !== over.canvas) over.canvas.before(canvas);
      const { z } = camera;
      canvas.style.width = canvas.style.height = `${wide * z}px`;
      canvas.style.transform = `translate(${camera.x + (x - wide / 2) * z}px, ${camera.y + (y - (HALF + UP + lift) * scale) * z}px)`;
    }

    over.save();
    over.translate(x, y);
    over.scale(scale, scale);
    over.translate(0, -lift);
    over.strokeStyle = coat.whisker;
    over.globalAlpha = 0.75;
    over.lineWidth = 0.7;
    over.beginPath();
    for (const [a, b] of whiskers) {
      if (a[2] < head[2] + 7) continue; // on the far side of the face
      over.moveTo(a[0], -a[1]);
      over.lineTo(b[0], -b[1]);
    }
    over.stroke();
    over.globalAlpha = 1;
    drawSleep(over, head[0], -head[1], p.zzz, time);
    drawBark(over, head[0], -head[1], p.bark, Math.sin(yaw) < 0 ? -1 : 1);
    over.restore();
  }

  // The spot nearest to x = right, y = up from where the pet stands, in dog units
  function spotAt(p, yaw, x, y) {
    const big = 1 + SIZE * (p.grown || 0);
    const far = ({ at }) => Math.hypot(at[0] * big - x, at[1] * big - y);
    return skeleton(p, yaw).spots.reduce((a, b) => (far(b) < far(a) ? b : a));
  }

  const mouthAt = (p, yaw) => skeleton(p, yaw).mouth.map(v => v * (1 + SIZE * (p.grown || 0)));

  return {
    poseAt, mixPoses, draw, mouthAt, spotAt, wear,
    get longer() { return shape.long / 2 + shape.snout; }, // how much further the mouth reaches
    get size() { return canvas.width; },
    supported: Boolean(gl)
  };
})();
