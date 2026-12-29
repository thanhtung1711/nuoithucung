// Content and tuning values. No drawing or game logic here.
// Dog units: x = side, y = up, z = forward. A standing dog is about 70 units tall.

const DOG_COLORS = {
  dark: '#301F1A',     // eyes, nose, mouth
  tongue: '#F2808C',   // also the hearts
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
const KINDS = {
  pup:    { label: 'Cún',    icon: '🐶', noun: 'chó', cry: 'sủa', word: 'GÂU!', voice: 'bark', ears: 'flop',
    low: 0, long: 0, snout: 0, snoutWide: 1, tail: 1, tailWide: 1, curl: 0 },
  corgi:  { label: 'Corgi',  icon: '🦊', noun: 'chó', cry: 'sủa', word: 'GÂU!', voice: 'bark', ears: 'up',
    low: 7, long: 9, snout: 1.5, snoutWide: 0.92, tail: 0.4, tailWide: 1.15, curl: 0 },
  husky:  { label: 'Husky',  icon: '🐺', noun: 'chó', cry: 'sủa', word: 'GÂU!', voice: 'bark', ears: 'up',
    low: -3, long: 4, snout: 3, snoutWide: 0.92, tail: 1.15, tailWide: 1.35, curl: 0.3 },
  poodle: { label: 'Poodle', icon: '🐩', noun: 'chó', cry: 'sủa', word: 'GÂU!', voice: 'bark', ears: 'fluffy',
    low: -2, long: 0, snout: 2, snoutWide: 0.8, tail: 0.75, tailWide: 0.8, curl: 0, puffs: true },
  cat:    { label: 'Mèo',    icon: '🐱', noun: 'mèo', cry: 'kêu', word: 'MEO!', voice: 'meow', ears: 'up',
    low: 1, long: 0, snout: -2.6, snoutWide: 0.78, tail: 1.35, tailWide: 0.75, curl: 0.05, whiskers: true },
  rabbit: { label: 'Thỏ',    icon: '🐰', noun: 'thỏ', cry: 'kêu', word: 'CHÍT!', voice: 'squeak', ears: 'long',
    low: 4, long: -3, snout: -2.6, snoutWide: 0.82, tail: 0.22, tailWide: 1.5, curl: 0, whiskers: true }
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

const YARD_COLORS = {
  star: '#FFF6D0',
  day: {
    sky: '#A9DBF3', skyLow: '#E4F5FB', hill: '#BEE3A2', bush: '#7DBB66',
    grass: '#A8D880', grassNear: '#8AC866', tuft: '#6FB04F',
    fence: '#FFFFFF', fenceShade: '#E3E8E6',
    flowers: ['#FFFFFF', '#FFD75E', '#F7A1B5', '#B9A2EC'], flowerHeart: '#F2A93B',
    wood: '#E9BE86', woodLine: '#D3A266', door: '#6B4630', roof: '#D8594C',
    cushion: '#8FC3E8', cushionEdge: '#6BA6D2', shade: 'rgba(50, 80, 30, 0.22)'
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
    cushion: '#8FC3E8', cushionEdge: '#6BA6D2', basket: '#B98655', shade: 'rgba(90, 55, 25, 0.2)', shelf: '#B98655'
  },
  night: {
    wall: '#6B6286', wallLow: '#5C5478', stripe: '#665D81', board: '#8D86A6',
    floor: '#6C5668', floorNear: '#5B4859', plank: '#4E3D4D',
    rug: '#8A5B70', rugInner: '#A37A88', frame: '#5F4A58', glass: '#28305E', glassLow: '#5A64A0', curtain: '#56788A',
    cushion: '#5F83B4', cushionEdge: '#4B6C9C', basket: '#5F4A58', shade: 'rgba(20, 10, 30, 0.3)', shelf: '#5F4A58'
  }
};

// {dog} becomes the pet's name, {cry} what it does when touched, {toy} the toy.
const HINT = 'Kéo {toy} rồi thả để ném. Rê lên {dog} để vuốt ve, bấm thì nó {cry}.';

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
// duty = share of the cycle a paw stays on the ground, speed = pace of the test button.
const DOG_CLIPS = {
  stand: { label: 'Đứng' },
  walk: {
    label: 'Đi', speed: 48, reach: 8.5, duty: 0.6, lift: 5, bob: 0.7,
    phase: { bl: 0, fl: 0.2, br: 0.5, fr: 0.7 }
  },
  run: {
    label: 'Chạy', speed: 190, reach: 15, duty: 0.42, lift: 8, bob: 3.5,
    phase: { fl: 0, fr: 0.1, bl: 0.5, br: 0.6 }
  },
  sit: { label: 'Ngồi' },
  sleep: {}, // no label = no button: the bedtime button covers it
  // The two barks in the sound file are timed to the two mouth openings.
  bark: { label: 'Sủa', duration: 1.1, sound: 'assets/audio/bark.wav' }
};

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
  sleepAfter: 12,
  petFrom: 110,        // how much stroking (dog units) makes the dog happy
  petFade: 70          // how fast that wears off, per second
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
  walk: { icon: '🐾', label: 'Đi dạo', hint: 'Đưa chuột hoặc chạm sang bên phải để dắt {dog} đi, lên xuống để nhặt đồ.' },
  game: { icon: '🧺', label: 'Hứng xương', hint: 'Đưa {dog} chạy qua lại để hứng xương, né mấy chiếc tất.' },
  train: { icon: '🎓', label: 'Dạy trò', hint: 'Chọn một trò để dạy {dog}. Tập vài lần là quen.' },
  vet:  { icon: '🩺', label: 'Khám bệnh' },
  home: { icon: '🏠', label: 'Vào nhà' },
  bed:  { icon: '🌙', label: 'Đi ngủ', hint: '{dog} đang ngủ. Bấm vào {dog} để gọi dậy.' }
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
