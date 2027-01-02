// How light it is outside, by the clock of this device: dark = 0 by day to 1 at night,
// glow = how much of the colours of dawn and dusk. Open the page with ?hour=18.5 to see another time,
// with ?hour=16&fast to see a whole day pass in a minute.
const Daylight = (() => {
  const asked = new URLSearchParams(location.search);
  const fixed = parseFloat(asked.get('hour')), fast = asked.has('fast') ? 24 / 60 : 0; // hours per second
  const light = { dark: 0, glow: 0 };
  let sun = null, moon = null; // { across, height }, both 0 to 1, or null while it is down
  const known = new Map(); // colours worked out for the light as it is now

  function clock() {
    const date = new Date(), now = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
    const hour = (Number.isFinite(fixed) ? fixed : now) + fast * performance.now() / 1000;
    return ((hour % 24) + 24) % 24;
  }

  function onItsWay([rise, set], hour) {
    const across = ((hour - rise + 24) % 24) / ((set - rise + 24) % 24);
    return across < 1 ? { across, height: Math.sin(Math.PI * across) ** 0.45 } : null; // climbs quickly, stays up long
  }

  function update() {
    const hour = clock();
    sun = onItsWay(SUN_HOURS, hour);
    moon = onItsWay(MOON_HOURS, hour);
    const next = DAYLIGHT.findIndex(([at]) => at > hour), [from, dark, glow] = DAYLIGHT[next - 1], [to, darker, glowing] = DAYLIGHT[next];
    const k = (hour - from) / (to - from), now = { dark: dark + (darker - dark) * k, glow: glow + (glowing - glow) * k };
    if (now.dark === light.dark && now.glow === light.glow) return;
    Object.assign(light, now);
    known.clear();
  }

  const parts = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  function remember(key, work) {
    if (!known.has(key)) known.set(key, `rgb(${work().map(Math.round).join()})`);
    return known.get(key);
  }

  return {
    update, light,
    get sun() { return sun; },
    get moon() { return moon; },
    // day, dusk and night = the same thing in the three lights
    between: (day, dusk, night) => remember(day + dusk + night, () => mix(mix(parts(day), parts(dusk), light.glow), parts(night), light.dark)),
    // A colour that is only known by day
    tint: hex => remember(hex, () => {
      const shade = mix(mix([1, 1, 1], [1, 0.88, 0.8], light.glow), [0.42, 0.47, 0.7], light.dark);
      return parts(hex).map((v, i) => v * shade[i]);
    })
  };
})();
