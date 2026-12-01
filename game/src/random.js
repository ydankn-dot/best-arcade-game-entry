// NEON REEF — deterministic random numbers.
// One clear job: a small seeded generator (mulberry32) plus the helpers the
// simulation uses, so a ?seed= run plays exactly the same way every time.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRandom(seed) {
  const next = mulberry32(seed);
  return {
    next,
    // Float in [min, max).
    range(min, max) {
      return min + next() * (max - min);
    },
    // Integer in [min, max].
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    // Pick one item from an array.
    pick(items) {
      return items[Math.floor(next() * items.length)];
    },
    // True with probability p.
    chance(p) {
      return next() < p;
    },
  };
}

// A seed for a fresh run: from the clock when the player just plays, or from
// ?seed= when a screenshot (or a replay) wants a fixed reef.
export function seedFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('seed');
  if (raw !== null && /^-?\d+$/.test(raw)) return Number(raw) | 0;
  return (Date.now() ^ (Math.random() * 0xffffffff)) | 0;
}
