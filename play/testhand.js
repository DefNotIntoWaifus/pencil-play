// Made-up hands, for the tests and for looking at the drawings without a camera.
const rad = d => (d * Math.PI) / 180;
const BASE = [
  [-0.28, -0.95],
  [-0.05, -1],
  [0.17, -0.93],
  [0.37, -0.8],
];
const BONES = [
  [0.42, 0.27, 0.2],
  [0.47, 0.3, 0.21],
  [0.43, 0.28, 0.2],
  [0.33, 0.2, 0.18],
];
export const POSES = {
  gun: { up: '11000' },
  gun2: { up: '11100', fan: [0, 2, 8, 18] },
  point: { up: '01000' },
  phone: { up: '10001' },
  rock: { up: '01001' },
  web: { up: '11001' },
  rude: { up: '00100' },
  tea: { up: '00001' },
  candles: { up: '01110' },
  candles3: { up: '11100', fan: [-16, 6, 8, 18] },
  four: { up: '01111' },
  sword: { up: '00000' },
  peace: { up: '01100', fan: [-14, 8, 8, 18] },
  lucky: { up: '01100', fan: [12, -10, 8, 18] },
  ufo: { up: '01111', fan: [-9, -7, 16, 20] },
  magic: { up: '11111', fan: [-12, -2, 8, 20] },
  thumb: { up: '10000' },
  ok: { up: '00111', touch: true },
  pinch: { up: '00000', touch: true },
};
/** o: x, y, size (palm in pixels), turn (degrees), mirror. Returns {p, w}. */
export function makeHand(name, o = {}) {
  const pose = POSES[name],
    on = [...pose.up].map(Number),
    fan = pose.fan ?? [-6, 0, 8, 18],
    q = [[0, 0, 0]];
  if (on[0]) q.push([-0.25, -0.2, 0], [-0.48, -0.42, 0], [-0.68, -0.64, 0], [-0.85, -0.84, 0]);
  else q.push([-0.25, -0.2, 0], [-0.42, -0.48, -0.1], [-0.24, -0.62, -0.25], [0.0, -0.66, -0.3]);
  for (let f = 0; f < 4; f++) {
    let [x, y] = BASE[f],
      z = 0,
      bend = 0;
    q.push([x, y, z]);
    const dir = [Math.sin(rad(fan[f])), -Math.cos(rad(fan[f]))];
    BONES[f].forEach((l, i) => {
      bend += on[f + 1] ? 5 : [75, 95, 55][i];
      x += dir[0] * l * Math.cos(rad(bend));
      y += dir[1] * l * Math.cos(rad(bend));
      z -= l * Math.sin(rad(bend));
      q.push([x, y, z]);
    });
  }
  if (pose.touch) {
    q[3] = [-0.56, -0.72, -0.15];
    q[4] = [-0.52, -1.0, -0.25];
    q[6] = [-0.4, -1.32, -0.1];
    q[7] = [-0.5, -1.25, -0.2];
    q[8] = [-0.56, -1.06, -0.27];
  }
  const c = Math.cos(rad(o.turn ?? 0)),
    s = Math.sin(rad(o.turn ?? 0)),
    k = o.mirror ? -1 : 1;
  const w = q.map(([x, y, z]) => [(x * k * c - y * s) * 0.09, (x * k * s + y * c) * 0.09, z * 0.09]);
  const size = o.size ?? 110;
  return { w, p: w.map(([x, y]) => [(o.x ?? 640) + (x / 0.09) * size, (o.y ?? 450) + (y / 0.09) * size]) };
}
