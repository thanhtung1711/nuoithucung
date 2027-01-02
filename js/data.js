// Content and tuning values. No drawing or game logic here.
// Dog units: x = side, y = up, z = forward. A standing dog is about 70 units tall.

const DOG_COLORS = {
  dark: '#301F1A',     // eyes, nose, mouth
  tongue: '#F2808C',   // also the hearts
  throat: '#6E2B30',   // inside of the open mouth
  sticker: '#FFFFFF',
  zzz: '#FFFFFF',
  shadow: '70, 50, 40'
};

// Coats to choose from; the first one is the default. cream = muzzle, paws, tail tip.
const DOG_COATS = {
  gold:   { label: 'Vàng',   fur: '#E6A359', ear: '#A8632E', cream: '#FFF2DE' },
  brown:  { label: 'Nâu',    fur: '#8A5636', ear: '#553220', cream: '#F2DCC0' },
  black:  { label: 'Đen',    fur: '#55504F', ear: '#332F30', cream: '#F4EBDD' },
  white:  { label: 'Trắng',  fur: '#FBF3E6', ear: '#DDB88C', cream: '#FFFFFF' },
  grey:   { label: 'Xám',    fur: '#9DA7B1', ear: '#66717D', cream: '#F6F6F4' },
  pink:   { label: 'Hồng',   fur: '#F4AEBE', ear: '#D8748F', cream: '#FFF1F1' }
};

// Body shapes; the first one is the default. In dog units, compared to the first one:
// low = shorter legs, long = longer body, snout = longer muzzle (snoutWide = its thickness),
// tail = length and tailWide = thickness factor, curl = how much it curls over the back.
// Optional: slim = thickness of the body, rump = of the hips, girth = of the neck, rise = how much
// steeper the tail stands, eyes = size of the eyes, feet = longer hind feet, quiet = does not pant,
// loves = where it likes to be stroked most (see SPOTS),
// feline and hops = moves like a cat or a rabbit, coat = colour it starts with.
// look = its markings in every colour, coats = its own version of one colour:
// face = patch, blaze or mask, bib = light chest, socks = how far they go up, stripe = tabby stripes,
// inner = inside of the ears, line = mouth, closed eyes and whiskers.
const KINDS = {
  pup:    { label: 'Cún',    loves: 'belly', icon: '🐶', noun: 'chó', cry: 'sủa', word: 'GÂU!', voice: 'bark', ears: 'flop',
    low: 0, long: 0, snout: 0, snoutWide: 1, tail: 1, tailWide: 1, curl: 0, eyes: 3.9,
    look: { iris: '#8A5A34', face: 'patch', bib: true } },
  corgi:  { label: 'Corgi',  loves: 'belly', icon: '🦊', noun: 'chó', cry: 'sủa', word: 'GÂU!', voice: 'bark', ears: 'big',
    low: 9, long: 12, snout: 2, snoutWide: 0.8, tail: 0.3, tailWide: 1.25, curl: 0, rump: 1.12, eyes: 3.8,
    look: { iris: '#8A5A34', face: 'blaze', bib: true, socks: 5, inner: '#F6C3B4', cream: '#FFFBF4', plainEars: true },
    coats: { gold: { fur: '#EC9345' } } },
  husky:  { label: 'Husky',  loves: 'ear', icon: '🐺', noun: 'chó', cry: 'sủa', word: 'GÂU!', voice: 'bark', ears: 'up',
    low: -3, long: 5, snout: 3.5, snoutWide: 0.84, tail: 1.2, tailWide: 1.55, curl: 0.3, slim: 1.05, eyes: 3.9,
    look: { iris: '#6FC3F2', face: 'mask', bib: true, socks: 6, inner: '#E9C9C6', cream: '#FFFFFF' },
    coat: 'grey', coats: { grey: { fur: '#75808E', ear: '#59636F' } } },
  poodle: { label: 'Poodle', loves: 'chin', icon: '🐩', noun: 'chó', cry: 'sủa', word: 'GÂU!', voice: 'bark', ears: 'fluffy',
    low: -3, long: 0, snout: 4, snoutWide: 0.66, tail: 0.85, tailWide: 0.5, curl: 0, slim: 0.84, girth: 1.1, eyes: 3.7, puffs: true,
    look: { iris: '#7A4B2C', curly: true },
    coat: 'brown', coats: {
      gold:  { fur: '#EDB678', ear: '#DD9C58', cream: '#F8D9AE' },
      brown: { fur: '#A06A48', ear: '#84523A', cream: '#BD8763' },
      black: { fur: '#4C474A', ear: '#393538', cream: '#676165' },
      white: { ear: '#F1E4D0' },
      grey:  { ear: '#828D98', cream: '#C3CBD2' },
      pink:  { ear: '#E98FA6', cream: '#FBCBD6' }
    } },
  cat:    { label: 'Mèo',    loves: 'chin', icon: '🐱', noun: 'mèo', cry: 'kêu', word: 'MEO!', voice: 'meow', ears: 'cat', feline: true, quiet: true,
    low: 1, long: 2, snout: -1.7, snoutWide: 0.68, tail: 1.5, tailWide: 0.62, curl: -0.1, rise: 0.4, slim: 0.86, eyes: 5, whiskers: true,
    coat: 'black',
    coats: {
      gold:  { fur: '#EF9C48', ear: '#EF9C48', stripe: '#C86C22', inner: '#F7B9A6', iris: '#8DB84A', nose: '#D9776F' },
      brown: { fur: '#A67C58', ear: '#A67C58', stripe: '#65432C', inner: '#DDAA98', iris: '#9CBF4E', nose: '#B8655C' },
      black: { fur: '#2E2A33', ear: '#2E2A33', cream: '#2E2A33', inner: '#6B5360', iris: '#F5BC3C', nose: '#8A6470', line: '#B5A6AE' },
      white: { fur: '#FBF6EE', ear: '#FBF6EE', inner: '#F7BFC0', iris: '#62B2E2', nose: '#EE9AA0' },
      grey:  { fur: '#A3ADB8', ear: '#A3ADB8', stripe: '#66727F', inner: '#E3B6B8', iris: '#E9C04A', nose: '#C9858B' },
      pink:  { fur: '#F4AEBE', ear: '#F4AEBE', stripe: '#DB7F98', inner: '#FFD9DC', iris: '#7CC4C0', nose: '#D8607E' }
    } },
  rabbit: { label: 'Thỏ',    loves: 'ear', icon: '🐰', noun: 'thỏ', cry: 'kêu', word: 'CHÍT!', voice: 'squeak', ears: 'long', quiet: true, hops: true,
    low: 7, long: -5, snout: -1.6, snoutWide: 0.74, tail: 0.22, tailWide: 1.7, curl: 0, slim: 1.1, rump: 1.14, eyes: 4.6, feet: 4.5, whiskers: true,
    look: { iris: '#8C4A3C', bib: true, inner: '#F7B6BE', nose: '#E58A94', plainEars: true },
    coat: 'white', coats: { black: { line: '#B5A6AE' } } }
};

// The first collar and hat mean "nothing on".
const COLLARS = {
  none:   { label: 'Không', icon: '🚫' },
  red:    { label: 'Đỏ',    main: '#D8483E' },
  blue:   { label: 'Xanh',  main: '#3B86C8' },
  green:  { label: 'Xanh lá', main: '#5BA24A' },
  purple: { label: 'Tím',   main: '#8A5BB5' }
};

// shape = which hat the shader draws; cone = outline for the button
const HATS = {
  none:  { label: 'Không', icon: '🚫' },
  party: { label: 'Tiệc',  shape: 1, main: '#EF6A8A', trim: '#FFD84F', cone: 'M20 4 32 35H8z' },
  cap:   { label: 'Lưỡi trai', shape: 2, main: '#3B7FC4', trim: '#F4F4F4', icon: '🧢' },
  leaf:  { label: 'Nón lá', shape: 3, main: '#E6CF98', trim: '#B99253', cone: 'M20 9 38 30H2z' },
  bow:   { label: 'Nơ',    shape: 4, main: '#EC5F86', trim: '#C93F68', icon: '🎀' }
};

// Colours to choose from in the room. The first of each is the one in ROOM_COLORS; the others only say
// how they look by day.
const ROOM_STYLES = {
  wall: {
    cream:  { label: 'Kem' },
    mint:   { label: 'Bạc hà', wall: '#DCEFE3', wallLow: '#C6E2D0', stripe: '#D1E9DA' },
    sky:    { label: 'Xanh', wall: '#DCEAF6', wallLow: '#C5DBEE', stripe: '#D1E3F3' },
    rose:   { label: 'Hồng', wall: '#FBDDE0', wallLow: '#F4C8CE', stripe: '#F8D3D8' },
    lilac:  { label: 'Tím', wall: '#E6DDF3', wallLow: '#D3C6E8', stripe: '#DDD2EE' },
    butter: { label: 'Vàng', wall: '#FBF0C4', wallLow: '#F3E2A2', stripe: '#F7E9B4' }
  },
  rug: {
    pink:   { label: 'Hồng' },
    blue:   { label: 'Xanh', rug: '#8FB4DC', rugInner: '#C8DCF1' },
    green:  { label: 'Lá', rug: '#9CC58C', rugInner: '#D3E8C5' },
    sand:   { label: 'Cát', rug: '#D39A55', rugInner: '#F3DDB4' },
    purple: { label: 'Tím', rug: '#B39AD6', rugInner: '#DDD0F0' },
    grey:   { label: 'Xám', rug: '#A2A5B2', rugInner: '#DADCE3' }
  },
  curtain: {
    mint:   { label: 'Ngọc' },
    cream:  { label: 'Kem', curtain: '#EAD3A2' },
    blue:   { label: 'Xanh', curtain: '#86ABDA' },
    rose:   { label: 'Hồng', curtain: '#E39AA6' },
    yellow: { label: 'Vàng', curtain: '#E8BC52' },
    purple: { label: 'Tím', curtain: '#A890CC' }
  }
};

// The light outside by the clock: [hour, dark, glow of dawn or dusk], sliding from one line to the next
const DAYLIGHT = [
  [0, 1, 0],
  [5, 1, 0], [5.4, 0.45, 1], [5.8, 0.05, 1], [6.5, 0, 0],
  [16.8, 0, 0], [17.6, 0, 1], [18.3, 0.15, 1], [19, 1, 0.6], [19.3, 1, 0],
  [24, 1, 0]
];
// When they rise and set. The moon waits until the sun is gone.
const SUN_HOURS = [5.3, 18.6], MOON_HOURS = [18.7, 5.1];

const YARD_COLORS = {
  star: '#FFF6D0',
  day: {
    sun: '#FFD95A',
    sky: '#A9DBF3', skyLow: '#E4F5FB', hill: '#BEE3A2', bush: '#7DBB66',
    grass: '#A8D880', grassNear: '#8AC866', tuft: '#6FB04F',
    fence: '#FFFFFF', fenceShade: '#E3E8E6',
    flowers: ['#FFFFFF', '#FFD75E', '#F7A1B5', '#B9A2EC'], flowerHeart: '#F2A93B',
    wood: '#E9BE86', woodLine: '#D3A266', door: '#6B4630', roof: '#D8594C',
    cushion: '#8FC3E8', cushionEdge: '#6BA6D2', shade: 'rgba(50, 80, 30, 0.22)'
  },
  dusk: {
    sun: '#FF9A5C',
    sky: '#F0AFA6', skyLow: '#FFE3B3', hill: '#CFCB8C', bush: '#8F9E58',
    grass: '#C2C878', grassNear: '#A0B560', tuft: '#82994A',
    fence: '#FFEBDD', fenceShade: '#EACFC0',
    flowers: ['#FFEBDD', '#FFC857', '#F58FA0', '#B793D6'], flowerHeart: '#E8963A',
    wood: '#E3AE78', woodLine: '#CA935A', door: '#63402F', roof: '#CF5548',
    cushion: '#94B2D6', cushionEdge: '#7396C0', shade: 'rgba(70, 60, 30, 0.24)'
  },
  night: {
    sky: '#28305E', skyLow: '#5A64A0', hill: '#4A6C6C', bush: '#355653',
    grass: '#4C7560', grassNear: '#3E6551', tuft: '#345747',
    fence: '#A3ABC8', fenceShade: '#858DB0',
    flowers: ['#A9B0CC', '#B3A56F', '#A97C98', '#8479B0'], flowerHeart: '#97764F',
    wood: '#94806F', woodLine: '#7D6B5D', door: '#33283A', roof: '#8A4654',
    cushion: '#5F83B4', cushionEdge: '#4B6C9C', shade: 'rgba(10, 20, 30, 0.3)'
  }
};

// The room indoors
const ROOM_COLORS = {
  day: {
    wall: '#FBE8D3', wallLow: '#F6D9BC', stripe: '#F8E0C6', board: '#FFFFFF',
    floor: '#DDB07C', floorNear: '#CE9C66', plank: '#C08F5A',
    rug: '#F3A6A0', rugInner: '#FBD3CB', frame: '#B98655', glass: '#A9DBF3', glassLow: '#E4F5FB', curtain: '#8FC3B4',
    cushion: '#8FC3E8', cushionEdge: '#6BA6D2', basket: '#B98655', shade: 'rgba(90, 55, 25, 0.2)', shelf: '#B98655', lamp: '#E58B6F', lampEdge: '#B9604A', lampFoot: '#7D5436',
    sofa: '#7FA99B', sofaLight: '#98BFB1', sofaEdge: '#668F82', pillow: '#F2C879', caseBack: '#96683F', cup: '#FFFFFF', leaf: '#6FA05A', tv: '#3A3640', screen: '#55515F', gleam: 'rgba(255, 255, 255, 0.1)',
    books: ['#D9705F', '#5F93BE', '#EBC065', '#7FAE78', '#A98BC4', '#F3E6D0']
  },
  dusk: {
    wall: '#F8D8BE', wallLow: '#F0C6A4', stripe: '#F4CFB2', board: '#FFF1E4',
    floor: '#D6A06C', floorNear: '#C58D5A', plank: '#B47F4E',
    rug: '#E99488', rugInner: '#F6C4B4', frame: '#AE7A4C', glass: '#F0AFA6', glassLow: '#FFE3B3', curtain: '#90B3A2',
    cushion: '#94B2D6', cushionEdge: '#7396C0', basket: '#AE7A4C', shade: 'rgba(90, 50, 25, 0.22)', shelf: '#AE7A4C', lamp: '#DB7F62', lampEdge: '#AC5642', lampFoot: '#754D32',
    sofa: '#7F9C8C', sofaLight: '#98B09F', sofaEdge: '#688374', pillow: '#E9B76C', caseBack: '#8C6039', cup: '#FFF1E4', leaf: '#728F50', tv: '#38323A', screen: '#524A54', gleam: 'rgba(255, 225, 190, 0.1)',
    books: ['#CC6653', '#6385A5', '#DEAE58', '#80996A', '#A17FAC', '#EBD5BA']
  },
  night: {
    wall: '#6B6286', wallLow: '#5C5478', stripe: '#665D81', board: '#8D86A6',
    floor: '#6C5668', floorNear: '#5B4859', plank: '#4E3D4D',
    rug: '#8A5B70', rugInner: '#A37A88', frame: '#5F4A58', glass: '#28305E', glassLow: '#5A64A0', curtain: '#56788A',
    cushion: '#5F83B4', cushionEdge: '#4B6C9C', basket: '#5F4A58', shade: 'rgba(20, 10, 30, 0.3)', shelf: '#5F4A58', lamp: '#8F6570', lampEdge: '#6E4A58', lampFoot: '#46343F',
    sofa: '#4F6878', sofaLight: '#5F7888', sofaEdge: '#3F5566', pillow: '#93806F', caseBack: '#49384A', cup: '#A39DBA', leaf: '#4A6858', tv: '#211D2B', screen: '#302C40', gleam: 'rgba(200, 210, 255, 0.06)',
    books: ['#83505F', '#4C6690', '#8E7B64', '#54706C', '#6C5E90', '#948DA0']
  }
};

// {dog} becomes the pet's name, {cry} what it does when touched, {toy} the toy.
const HINT = 'Kéo {toy} rồi thả để ném. Rê lên {dog} để vuốt ve, bấm thì nó {cry}.';

// The first hints on a new device, one at a time. Each goes once it is done, or after a while.
const FIRST_HINTS = {
  stroke: 'Rê nhẹ lên {dog} để vuốt ve.',
  throw: 'Kéo {toy} rồi thả để ném.',
  care: 'Bấm 🍖 khi muốn cho {dog} ăn hay tắm.'
};
const FIRST_HINT_TIME = 25; // seconds

// The door between the yard and the room, in ms: wait = how long it stays closed
const DOOR = { close: 550, wait: 200, open: 800 };

// What the television shows. glow = its light in the room
const TV_CHANNELS = {
  fire: { icon: '🔥', label: 'Lò sưởi', glow: '255, 140, 50' },
  fish: { icon: '🐠', label: 'Bể cá',   glow: '80, 180, 230' },
  rain: { icon: '🌧️', label: 'Mưa rơi', glow: '150, 180, 205' }
};

// Indoors, until something in the room has been tapped once
const ROOM_HINT = 'Thử bấm vào đèn, rèm, cửa kính hoặc tivi xem.';

// The page behind the ? button
const HELP = [
  { title: 'Chạm và vuốt', items: [
    ['👋', 'Rê nhẹ lên {dog} để vuốt ve. Mỗi giống thích một chỗ riêng.'],
    ['🎾', 'Kéo đồ chơi rồi thả để ném.'],
    ['👆', 'Bấm vào {dog} thì nó {cry}.'],
    ['🐾', 'Để yên một lúc, {dog} tự tìm việc để làm.']
  ] },
  { title: 'Nút phía dưới', items: [
    ['🍖', 'Chăm sóc: cho ăn, tắm, chải lông, khám bệnh.'],
    ['🎾', 'Chơi: đổi đồ chơi, đi dạo phố hoặc ra biển, hứng xương, dạy trò.'],
    ['🏠', 'Nghỉ: vào nhà hoặc ra sân, đi ngủ. Trời sáng tối theo giờ thật.'],
    ['🌙', '{dog} ngủ thì bấm vào để gọi dậy.']
  ] },
  { title: 'Trong nhà và ngoài sân', items: [
    ['💡', 'Bấm cây đèn để bật hoặc tắt.'],
    ['📺', 'Bấm tivi để chọn kênh hoặc dán link YouTube, bấm lần nữa để tắt.'],
    ['🌧️', 'Bấm cửa kính hoặc đám mây để gọi mưa, bấm lại thì tạnh.'],
    ['🪟', 'Bấm rèm để kéo lại hoặc mở ra.'],
    ['🎨', 'Nghỉ → Trang trí: đổi màu phòng.']
  ] },
  { title: 'Nút ở trên và bên phải', items: [
    ['✏️', 'Đặt tên, đổi giống, trang điểm, sao lưu, đổi ngôn ngữ.'],
    ['📖', 'Quà nhặt khi đi dạo. Bấm món nào để bày lên kệ.'],
    ['🍃', 'Ẩn hết chữ và nút để ngắm.'],
    ['🧘', 'Thở chậm cùng {dog} trong 2 phút.'],
    ['↔️', 'Trên điện thoại: vuốt ngang bảng chữ hoặc các nút để cất đi.'],
    ['📲', 'Thêm vào màn hình chính để chơi cả khi mất mạng.']
  ] }
];
const HELP_NOTE = 'Bận thì cứ nghỉ. {dog} không sao đâu.';

// Resting key poses. Every value is a number, so poses can be mixed freely.
// Paws: X = distance from the middle, Y = lift, Z = forward.
const DOG_POSES = {
  stand: {
    pelvisX: 0, pelvisY: 27, pelvisZ: -14, chestY: 28, chestZ: 10,
    headY: 52, headZ: 20, headYaw: 0, headPitch: 0, headRoll: 0,
    flX: 7, flY: 0, flZ: 12, frX: -7, frY: 0, frZ: 12,
    blX: 7, blY: 0, blZ: -15, brX: -7, brY: 0, brZ: -15,
    tailLift: 0.95, tailSide: 0, ear: 0, eye: 1, mouth: 0, tongue: 0,
    zzz: 0, bark: 0
  },
  sit: {
    pelvisY: 13, pelvisZ: -10, chestY: 26, chestZ: 5,
    headY: 50, headZ: 12,
    flX: 6, flZ: 13, frX: -6, frZ: 13,
    blX: 12, blZ: 4, brX: -12, brZ: 4,
    tailLift: -0.6
  },
  sleep: {
    pelvisY: 12, pelvisZ: -13, chestY: 12, chestZ: 9,
    headY: 19, headZ: 25, headPitch: -0.08, headRoll: 0.1,
    flX: 9, flZ: 27, frX: -9, frZ: 27,
    blX: 13, blZ: -4, brX: -13, brZ: -4,
    tailLift: -0.6, tailSide: 0.9, eye: 0, zzz: 1
  }
};

// Moving clips: phase = when each paw lands (0..1), reach = half step length,
// duty = share of the cycle a paw stays on the ground.
const DOG_CLIPS = {
  stand: {},
  walk: {
    reach: 8.5, duty: 0.6, lift: 5, bob: 0.7,
    phase: { bl: 0, fl: 0.2, br: 0.5, fr: 0.7 }
  },
  run: {
    reach: 15, duty: 0.42, lift: 8, bob: 3.5,
    phase: { fl: 0, fr: 0.1, bl: 0.5, br: 0.6 }
  },
  sit: {},
  sleep: {},
  // The two barks in the sound file are timed to the two mouth openings.
  bark: { duration: 1.1, sound: 'assets/audio/bark.wav' }
};

// Places to stroke
const SPOTS = { chin: 'gãi cằm', ear: 'gãi tai', belly: 'xoa bụng' };

const BEHAVIOR = {
  startDistance: 75,   // dog units: starts chasing when the pointer is farther
  stopDistance: 48,    // stops this far from the pointer
  maxSpeed: 210,       // dog units per second
  minSpeed: 24,
  slowDown: 1.8,       // higher = brakes later
  paceRate: 11,        // higher = speeds up and stops more sharply
  walkFrom: [6, 40],   // speed range over which standing turns into walking
  runFrom: [85, 170],  // speed range over which walking turns into running
  maxCycles: 3.2,      // most step cycles per second
  turnRate: 13,        // higher = turns quicker
  sitAfter: 4,         // seconds without moving
  petFrom: 110,        // how much stroking (dog units) makes the dog happy
  petFade: 70,         // how fast that wears off, per second
  petSpot: 30          // stroking (dog units) in one place before the pet reacts to that place
};

// What the pet does by itself when left alone. from = the clip it grows out of,
// turn = how far it turns sideways so that the act shows, calm = also when it is hungry, dirty or bored
// own = only for the kinds that have it in their NATURES, outdoors and indoors = only there,
// spot = where it goes first, evening = when the lamp is on, rain = only in the rain, dry = not out in the rain
const WHIMS = {
  stretch:   { time: 3.8, from: 'stand', turn: 1.25, calm: true },
  scratch:   { time: 3.4, from: 'sit', turn: 0.95, calm: true },
  roll:      { time: 6, from: 'sleep', dry: true },
  butterfly: { time: 15, from: 'stand', outdoors: true, dry: true },
  sill:      { time: 14, from: 'sit', turn: 2.7, calm: true, indoors: true, spot: 'window' },
  rug:       { time: 16, from: 'sleep', calm: true, indoors: true, spot: 'rug' },
  lamp:      { time: 13, from: 'sit', turn: 0.5, calm: true, indoors: true, spot: 'lamp', evening: true },
  shelter:   { time: 25, from: 'sit', turn: 0.7, calm: true, outdoors: true, spot: 'umbrella', rain: true },
  tail:      { time: 4.2, from: 'stand', own: true },
  wiggle:    { time: 4, from: 'stand', turn: 2.5, own: true },
  howl:      { time: 5, from: 'sit', turn: 0.95, own: true },
  prance:    { time: 4.5, from: 'stand', turn: 0.75, own: true },
  groom:     { time: 6, from: 'sit', turn: 0.6, calm: true, own: true },
  binky:     { time: 2.6, from: 'stand', turn: 0.95, own: true }
};
const FIRST_WHIM = 5;    // seconds of quiet before the first one

// The character of each kind. likes = how often it picks an act (1 when not named, 0 = never),
// gap = seconds between two acts, acts = how many before a nap, nap = how long that takes
const NATURES = {
  pup:    { likes: { tail: 3, roll: 2, rug: 1.5 }, gap: [3, 7], acts: 7, nap: 30 },                    // playful
  corgi:  { likes: { wiggle: 3, butterfly: 1.5, rug: 3 }, gap: [4, 8], acts: 5, nap: 45 },           // jolly, likes its rest
  husky:  { likes: { howl: 3, butterfly: 2, sill: 2 }, gap: [3, 6], acts: 9, nap: 25 },               // full of energy
  poodle: { likes: { prance: 3, roll: 0.3, scratch: 0.5, lamp: 2.5 }, gap: [4, 8], acts: 6, nap: 40 },  // elegant
  cat:    { likes: { groom: 4, stretch: 2, roll: 0.7, sill: 5 }, gap: [6, 11], acts: 3, nap: 70 },    // clean and sleepy
  rabbit: { likes: { binky: 3, butterfly: 0.5, roll: 0, rug: 2 }, gap: [4, 8], acts: 6, nap: 40 }    // jumps for joy
};

// Breathing slowly together with the pet
const BREATH = {
  settle: 4,           // seconds to sit down first
  inhale: 4,
  exhale: 6,
  rounds: 12,          // two minutes
  spoken: 3,           // rounds with words, after that only the pet shows it
  start: 'Cứ thả lỏng, rồi thở theo {dog}.',
  words: ['Hít vào', 'Thở ra'],
  end: 'Xong rồi. Bạn cứ ngồi đây bao lâu cũng được.'
};

const BALL = {         // the same for every toy
  radius: 6.5,         // dog units
  chaseSpeed: 235,     // how fast the dog runs after it
  tug: 900             // pulling (dog units) until the dog wins the rope
};
// bounce = share of the speed kept after hitting the floor; higher roll = stops sooner;
// maxThrow = dog units per second; shape = what the shader draws in the mouth
const TOYS = {
  ball: { icon: '🎾', label: 'Bóng', name: 'quả bóng', shape: 0, color: '#C6DB3A', gravity: 620, bounce: 0.62, roll: 2.2, maxThrow: 430 },
  disc: { icon: '🥏', label: 'Đĩa bay', name: 'đĩa bay', shape: 1, color: '#E8697D', gravity: 210, bounce: 0.2, roll: 5, maxThrow: 400 },
  bone: { icon: '🦴', label: 'Xương', name: 'khúc xương', shape: 2, color: '#F6E3BE', gravity: 620, bounce: 0.35, roll: 5, maxThrow: 400 },
  rope: { icon: '🪢', label: 'Dây kéo', name: 'sợi dây', shape: 3, color: '#4AA8D8', gravity: 620, bounce: 0.1, roll: 7, maxThrow: 360,
    hint: 'Giữ sợi dây, đợi {dog} cắn đầu kia rồi kéo qua kéo lại.' }
};

// food = how much it fills the bar. One of them is the dog's favourite.
const FOODS = {
  kibble: { icon: '🥣', label: 'Hạt', food: 40 },
  meat:   { icon: '🥩', label: 'Thịt', food: 45 },
  biscuit: { icon: '🦴', label: 'Bánh xương', food: 25 },
  carrot: { icon: '🥕', label: 'Cà rốt', food: 25 },
  melon:  { icon: '🍉', label: 'Dưa hấu', food: 20 }
};

const CARE = {
  // Bars go from 0 to 100. perMinute = how fast each one drops while playing.
  needs: {
    food:  { label: 'No',   icon: '🍖', color: '#E88B3A', start: 60, perMinute: 1.3 },
    clean: { label: 'Sạch', icon: '🛁', color: '#4AA8D8', start: 60, perMinute: 0.8 },
    fun:   { label: 'Vui',  icon: '🎾', color: '#7DB342', start: 60, perMinute: 1.3 }
  },
  // Filling the bars makes the dog grow: 1 point = one empty bar filled up
  ages: [
    { from: 0, label: 'con' },
    { from: 3, label: 'nhỡ' },
    { from: 8, label: 'lớn' }
  ],
  low: 25,             // below this the dog looks sad and asks for it
  awayPerHour: 2.7,      // drop while the page is closed...
  awayLowest: 30,      // ...but never below this
  mealTime: 3,         // seconds
  scrub: 750,          // rubbing needed to soap the whole dog, in dog units
  rinseTime: 3,        // seconds under the shower
  dryTime: 3,          // seconds under the dryer
  funDry: 8,           // fun for a finished bath
  shakeTime: 1,
  funCatch: 12,        // fun from catching the ball
  funPet: 6,           // fun per second of petting
  funSpot: 4,          // and this much more in its favourite place
  funFavourite: 15,    // extra fun from the favourite food
  brush: 1100,         // brushing needed for the whole coat, in dog units
  cleanBrush: 15,
  funBrush: 10,
  dizzyFrom: 1450,     // pointer travel (dog units) within 0.9 s that makes the dog dizzy
  dizzyTime: 3.6,      // seconds
  vetTime: 2.2         // seconds for each step at the vet
};

const CARE_ACTIONS = {
  eat:  { icon: '🍖', label: 'Cho ăn', hint: 'Hôm nay cho {dog} ăn gì?' },
  bath: { icon: '🛁', label: 'Tắm' },
  brush: { icon: '✨', label: 'Chải lông', hint: 'Chải chậm rãi khắp người {dog} cho mượt lông.' },
  toys: { icon: '🎾', label: 'Đồ chơi' },
  walk: { icon: '🐾', label: 'Đi dạo', hint: 'Trỏ bên phải {dog} để đi tới, bên trái để quay lại, lên xuống để nhặt đồ.' },
  beach: { icon: '🏖️', label: 'Ra biển' },
  game: { icon: '🧺', label: 'Hứng xương', hint: 'Đưa {dog} chạy qua lại để hứng xương, né mấy chiếc tất.' },
  train: { icon: '🎓', label: 'Dạy trò', hint: 'Chọn một trò để dạy {dog}. Tập vài lần là quen.' },
  vet:  { icon: '🩺', label: 'Khám bệnh' },
  home: { icon: '🏠', label: 'Vào nhà' },
  decor: { icon: '🎨', label: 'Trang trí' },
  bed:  { icon: '🌙', label: 'Đi ngủ', hint: '{dog} đang ngủ. Bấm vào {dog} để gọi dậy.' }
};

// The buttons at the bottom; each opens its own actions.
const CARE_GROUPS = {
  care: { icon: '🍖', label: 'Chăm sóc', actions: ['eat', 'bath', 'brush', 'vet'] },
  play: { icon: '🎾', label: 'Chơi', actions: ['toys', 'walk', 'beach', 'game', 'train'] },
  rest: { icon: '🏠', label: 'Nghỉ', actions: ['home', 'decor', 'bed'] }
};

// The bath, in this order. Each step has its own button.
const BATH_STEPS = [
  { tool: 'soap',  icon: '🧽', label: 'Xà bông',  hint: 'Chà xà bông khắp người {dog}.' },
  { tool: 'rinse', icon: '🚿', label: 'Xối nước', hint: 'Đưa vòi nước lên {dog} cho trôi hết bọt.' },
  { tool: 'dry',   icon: '💨', label: 'Hong khô', hint: 'Đưa máy sấy lên {dog} cho khô lông.' }
];

// The check-up, in this order.
const VET_STEPS = [
  { tool: 'listen', icon: '🩺', label: 'Nghe tim', hint: 'Đặt ống nghe lên {dog} để nghe tim đập.' },
  { tool: 'warm',   icon: '🌡️', label: 'Đo nhiệt độ', hint: 'Đưa nhiệt kế lại gần {dog}.' },
  { tool: 'pill',   icon: '💊', label: 'Uống thuốc', hint: 'Đưa viên thuốc lại gần miệng {dog}.' }
];

const WALK = {
  length: 4200,        // dog units until the present at the end
  topSpeed: 200,
  fun: 3,              // for each thing found
  funEnd: 12,
  finds: {             // food = also fills the tummy a bit
    bone:      { icon: '🦴', food: 3 },
    flower:    { icon: '🌼', food: 0 },
    butterfly: { icon: '🦋', food: 0 }
  },
  beachFinds: {
    shell:     { icon: '🐚', food: 0 },
    crab:      { icon: '🦀', food: 0 },
    coconut:   { icon: '🥥', food: 3 }
  }
};
// Presents from the walks, one new one each time. All of them are in the book; the latest six
// also stand on the shelf indoors. The keys are saved, so do not rename them.
const PRESENTS = {
  teddy: { icon: '🧸', label: 'gấu bông' },
  basketball: { icon: '🏀', label: 'quả bóng rổ' },
  plant: { icon: '🪴', label: 'chậu cây' },
  car: { icon: '🚗', label: 'ô tô đồ chơi' },
  fish: { icon: '🐠', label: 'chú cá vàng' },
  cup: { icon: '🏆', label: 'chiếc cúp' },
  coffee: { icon: '☕', label: 'tách cà phê' },
  candle: { icon: '🕯️', label: 'cây nến thơm' },
  camera: { icon: '📷', label: 'máy ảnh cũ' },
  headphones: { icon: '🎧', label: 'tai nghe' },
  books: { icon: '📚', label: 'chồng sách' },
  tea: { icon: '🍵', label: 'chén trà' },
  cactus: { icon: '🌵', label: 'cây xương rồng' },
  shell: { icon: '🐚', label: 'vỏ ốc biển' },
  mushroom: { icon: '🍄', label: 'cây nấm' },
  leaf: { icon: '🍁', label: 'lá phong' },
  guitar: { icon: '🎸', label: 'cây đàn' },
  chime: { icon: '🎐', label: 'chuông gió' },
  boat: { icon: '⛵', label: 'thuyền buồm' },
  puzzle: { icon: '🧩', label: 'mảnh ghép' },
  sunflower: { icon: '🌻', label: 'hoa hướng dương' },
  yarn: { icon: '🧶', label: 'cuộn len' },
  lantern: { icon: '🏮', label: 'đèn lồng' },
  crystal: { icon: '🔮', label: 'quả cầu pha lê' }
};

const CATCH = {
  time: 30,            // seconds
  every: 0.75,         // seconds between treats
  speed: 130,          // of falling, dog units per second
  runSpeed: 320,       // of the pet
  items: {
    bone: { icon: '🦴', points: 1 },
    meat: { icon: '🍖', points: 3, chance: 0.12 },
    sock: { icon: '🧦', points: -2, chance: 0.2 }
  }
};

// time = seconds the trick takes, from = the clip it is done in
const TRICKS = {
  paw:  { icon: '🤝', label: 'Bắt tay',   time: 2.6, from: 'sit' },
  spin: { icon: '🌀', label: 'Xoay vòng', time: 1.7, from: 'stand' },
  roll: { icon: '🤸', label: 'Lăn tròn',  time: 2.2, from: 'sleep' },
  up:   { icon: '🐻', label: 'Đứng hai chân', time: 2.8, from: 'stand' },
  dead: { icon: '😵', label: 'Giả chết',  time: 3.2, from: 'sleep' },
  hoop: { icon: '⭕', label: 'Nhảy vòng', time: 1.9, from: 'stand' }
};
const TRAINING = {
  chance: [0.45, 0.6, 0.75, 0.88, 0.95, 1], // of doing it right, by skill from 0 to 5
  confused: 1.5,                           // seconds of not getting it
  fun: 5
};

// The soft lights and what floats in the yard (effects.js). Colours without # are red, green, blue.
const EFFECTS = {
  petals: 9, fall: 11,           // how many on a screen 900 wide, seconds one takes to fall
  petalColors: ['#F9BDD0', '#FFE3EA', '#F7A1B5', '#FFF6F2'],
  fireflies: 16, firefly: '233, 255, 130',
  ring: '255, 226, 130', spark: '255, 246, 200',
  sparkTime: 1.3, growTime: 3.2, // seconds
  leafColors: ['#E8A23C', '#D9673C', '#8DB84A', '#F0C95A'],
  zoom: { stroke: 1.16, breathe: 1.4 }, // how near the view comes
  shadowLong: 1.1,               // length of the shadow at sunrise and sunset, times the height
  // The light on the pet: red, green, blue as factors, 1 = its own colour. bright = the side towards the
  // light, shady = the other side, rim = added along the edge towards the light
  tones: {
    day:   { bright: [1, 1, 1],          shady: [1, 1, 1],          rim: [0.05, 0.05, 0.03] },
    dusk:  { bright: [1.06, 0.93, 0.8],  shady: [0.9, 0.79, 0.86],  rim: [0.5, 0.25, 0.06] },
    rain:  { bright: [0.87, 0.91, 0.96], shady: [0.9, 0.93, 1],     rim: [0, 0, 0] },
    night: { bright: [0.68, 0.74, 0.95], shady: [0.56, 0.62, 0.88], rim: [0.16, 0.22, 0.36] },
    lamp:  { bright: [1.02, 0.9, 0.74],  shady: [0.8, 0.68, 0.66],  rim: [0.28, 0.17, 0.05] }
  }
};

const BEACH_COLORS = {
  day:   { sea: '#4FB3D9', seaNear: '#9BE0E4', sand: '#F6E3B4', sandNear: '#EFD39A', wet: '#DDBF88', grain: '#DDBE86', island: '#9CCBB4' },
  dusk:  { sea: '#C77F9B', seaNear: '#F3B79E', sand: '#F3CDA0', sandNear: '#E4AE85', wet: '#CE9878', grain: '#CC9872', island: '#A57C95' },
  night: { sea: '#263B6E', seaNear: '#42659A', sand: '#6F6F8C', sandNear: '#5B5C7C', wet: '#50527A', grain: '#54557A', island: '#2C3A63' }
};
