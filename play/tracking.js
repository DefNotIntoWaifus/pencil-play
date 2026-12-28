// Which hand in the new picture is which hand from the last one?
import { dist } from './signs.js';

/** old: [{at, ...}], fresh: [{at, size}]. Closest pairs first, so two hands never swap. Returns the old one, or null, for each fresh one. */
export function match(old, fresh) {
  const pairs = [],
    out = fresh.map(() => null),
    used = new Set();
  fresh.forEach((f, i) =>
    old.forEach(o => {
      const d = dist(o.at, f.at);
      if (d < Math.max(3 * f.size, 220)) pairs.push([d, i, o]);
    }),
  );
  pairs.sort((a, b) => a[0] - b[0]);
  for (const [, i, o] of pairs)
    if (!out[i] && !used.has(o)) {
      out[i] = o;
      used.add(o);
    }
  return out;
}

/** Follows the mode and paper that the server reports, except just after a click here. */
export class InStep {
  constructor(quiet = 1) {
    this.quiet = quiet;
    this.waiting = 0;
    this.until = 0;
  }
  sent() {
    this.waiting++;
  }
  answered(now) {
    this.waiting = Math.max(0, this.waiting - 1);
    this.until = now + this.quiet;
  }
  mayFollow(now) {
    return !this.waiting && now >= this.until;
  }
}
