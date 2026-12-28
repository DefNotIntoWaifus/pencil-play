// Gets pictures and points from camera_play.py, and draws everything on top.
import { W, H, clamp, letters } from './pencil.js';
import { readSign, readPair, handSize, dist, Steady } from './signs.js';
import { Stage, Hands, SIGNS, PAIRS, SHH, drawPhotos } from './doodles.js';
import { AirDrawing, Objects, Body, Face, bodyPose, BODY, FACE } from './modes.js';
import { Game } from './game.js';
import { match, InStep } from './tracking.js';
import { savePicture, VideoSaver } from './save.js';

const $ = s => document.querySelector(s),
  canvas = $('canvas'),
  ctx = canvas.getContext('2d'),
  SCALE = 1.5;
canvas.width = W * SCALE;
canvas.height = H * SCALE;
const st = new Stage(ctx),
  doodles = new Hands(st),
  air = new AirDrawing(st),
  things = new Objects(st),
  body = new Body(st),
  face = new Face(st);
let store = null;
try {
  store = localStorage;
} catch {
  /* storage is switched off */
}
const game = new Game(st, SIGNS, store),
  inStep = new InStep();
let mode = 'signs',
  paper = false,
  video = null,
  message = 'Waiting for the camera...',
  nextId = 1,
  bodyNow = null,
  bodySeen = 0,
  pose = null,
  debug = false,
  lastFrame = 0,
  rate = 0;
const poseSteady = new Steady(3, 4),
  pairSteady = new Steady(3, 6);
const HANDS = new Set(['signs', 'draw', 'game']);
const px = p => [p[0] * W, p[1] * H];

// ---------- a new picture ----------
function onFrame(d) {
  const now = performance.now() / 1000;
  if (inStep.mayFollow(now)) {
    // the program restarted, or somebody clicked in another window
    if (d.mode !== mode) world.setMode(d.mode);
    if (d.paper !== undefined && d.paper !== paper) {
      paper = d.paper;
      paint();
    }
  }
  if (d.mode !== mode) return;
  rate = rate * 0.9 + 0.1 / Math.max(0.001, now - lastFrame);
  lastFrame = now;
  st.face = d.face ? readFace(d.face) : st.face && now - st.face.seen < 0.4 ? st.face : null;
  if (d.face) st.face.seen = now;
  if (HANDS.has(mode)) hands(d.hands ?? [], now);
  if (mode === 'draw') air.hands(st.hands.map(h => ({ id: h.id, p: h.goal }))); // where the hands really are, not the smoothed drawing
  if (mode === 'objects')
    things.update(
      (d.objects ?? []).map(o => ({
        ...o,
        box: [o.box[0] * W, o.box[1] * H, o.box[2] * W, o.box[3] * H],
      })),
    );
  if (mode === 'body') {
    if (d.body) {
      bodySeen = now;
      bodyNow = d.body.map((p, i) => {
        const q = px(p),
          old = bodyNow?.[i];
        return old ? [old[0] + (q[0] - old[0]) * 0.6, old[1] + (q[1] - old[1]) * 0.6, p[2]] : [...q, p[2]];
      });
      pose = poseSteady.update(bodyPose(bodyNow));
    } else if (now - bodySeen > 0.4) {
      bodyNow = pose = null;
      poseSteady.reset();
    } // one missed picture does not count
  }
}
function hands(found, now) {
  const left = new Set(st.hands),
    fresh = [];
  const seen = found
    .map(f => {
      const p = f.p.map(px);
      return { f, p, s: handSize(p), size: handSize(p), at: p[0] };
    })
    .filter(q => q.s >= 25);
  const known = match(
    st.hands.map(h => ({ h, at: h.goal[0] })),
    seen,
  );
  for (const [i, { f, p, s }] of seen.entries()) {
    let h = known[i]?.h ?? null;
    left.delete(h);
    if (!h) h = { id: nextId++, p: p.map(q => [...q]), goal: p, S: s, v: [0, 0], steady: new Steady(), seen: now };
    const dt = Math.max(0.02, now - h.seen);
    if (h.seen !== now) h.v = [0, 1].map(i => h.v[i] * 0.5 + (0.5 * (p[9][i] - h.goal[9][i])) / dt);
    h.goal = p;
    h.w = f.w;
    h.size = s;
    h.seen = now;
    const raw = (h.raw = readSign(f.w, p));
    // Dropping the thumb of a gun looks like one finger or a fist: that is the trigger.
    h.trigger = h.sign === 'gun' && (raw === 'ball' || raw === 'wand');
    h.pulled = h.trigger ? (h.pulled ?? now) : undefined;
    h.sign = h.steady.update(h.trigger && now - h.pulled < 0.8 ? 'gun' : raw);
    fresh.push(h);
  }
  for (const h of left)
    if (now - h.seen < 0.35) fresh.push(h);
    else if (mode !== 'draw') doodles.set(h.id, null, h);
  st.hands = fresh;
  if (mode === 'game') {
    game.update(st.hands);
    for (const h of st.hands) {
      h.blade = null;
      doodles.set(h.id, game.shows(h), h);
    }
  }
  if (mode !== 'signs') return;
  const [a, b] = st.hands,
    pair = pairSteady.update(a && b ? readPair(a, b, st.face) : null);
  doodles.set('pair', pair ? PAIRS[pair] : null, pair && a && b ? [a, b] : (doodles.actors.get('pair')?.who ?? [a, b]));
  for (const h of st.hands) {
    let def = pair ? null : (SIGNS[h.sign] ?? null);
    h.blade = null;
    const one = h.raw === 'ball' || h.raw === 'wand' || h.raw === 'gun';
    if (st.face && one && dist(h.p[8], st.face.mouth) < st.face.w * 0.33) def = SHH;
    doodles.set(h.id, def, h);
  }
}
function readFace(f) {
  const p = Object.fromEntries(Object.entries(f.p).map(([k, v]) => [k, px(v)])),
    a = Math.atan2(p.earR[1] - p.earL[1], p.earR[0] - p.earL[0]);
  const n = {
      ...p,
      a,
      w: dist(p.earL, p.earR),
      mid: [(p.earL[0] + p.earR[0]) / 2, (p.earL[1] + p.earR[1]) / 2],
      s: f.s,
      pucker: f.s.pucker,
    },
    o = st.face;
  if (o) for (const k of [...Object.keys(p), 'mid']) n[k] = [0, 1].map(i => o[k][i] + (n[k][i] - o[k][i]) * 0.65);
  return n;
}

// ---------- every screen refresh ----------
let before = 0;
function step(now) {
  st.dt = clamp(now - before, 0, 0.05);
  before = now;
  st.t += st.dt;
  st.video = video;
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.fillStyle = paper ? '#f7f2e7' : '#3b3631';
  ctx.fillRect(0, 0, W, H);
  if (video) ctx.drawImage(video, 0, 0, W, H);
  const e = 1 - Math.exp(-st.dt * 26);
  for (const h of st.hands) {
    h.p = h.p.map((q, i) => [q[0] + (h.goal[i][0] - q[0]) * e, q[1] + (h.goal[i][1] - q[1]) * e]);
    h.S += (h.size - h.S) * e;
  }
  doodles.draw();
  if (mode === 'draw') air.draw();
  if (mode === 'objects') things.draw();
  if (mode === 'body') body.draw(bodyNow, pose);
  if (mode === 'face') face.draw(st.face);
  if (mode === 'game') game.draw();
  st.drawBits();
  if (mode === 'signs') drawPhotos(st);
  if (message) letters(ctx, message, W / 2, H - 50, 36, { t: st.t });
  if (debug) {
    ctx.fillStyle = '#0f0';
    ctx.font = '20px monospace';
    ctx.fillText(
      `${rate.toFixed(0)} fps  ${st.hands.map(h => `${h.raw}>${h.sign}`).join('  ')}  ${pose ?? ''}  ${st.face ? JSON.stringify(st.face.s) : ''}`,
      14,
      24,
    );
    for (const h of st.hands) for (const q of h.p) ctx.fillRect(q[0] - 3, q[1] - 3, 6, 6);
  }
}
export const world = {
  st,
  game,
  step,
  onFrame,
  air,
  doodles,
  setMode: m => {
    if (mode === m) return;
    mode = m;
    paint();
    clear();
  },
  getVideo: () => video,
  setVideo: v => {
    video = v;
    message = '';
  },
  setMessage: m => (message = m),
};
function clear() {
  for (const h of st.hands) doodles.set(h.id, null, h);
  st.hands = [];
  doodles.set('pair', null);
  st.face = null;
  bodyNow = pose = null;
  things.list = [];
  body.pose = null;
  air.lift();
  game.reset();
  poseSteady.reset();
  pairSteady.reset();
}

// ---------- buttons ----------
const post = path => {
  inStep.sent();
  return fetch(path, { method: 'POST' })
    .catch(() => {})
    .finally(() => inStep.answered(performance.now() / 1000));
};
function paint() {
  document.querySelectorAll('[data-mode]').forEach(b => {
    b.classList.toggle('on', b.dataset.mode === mode);
    b.setAttribute('aria-pressed', b.dataset.mode === mode);
  });
  $('#undo').hidden = mode !== 'draw';
  $('#hat').hidden = mode !== 'face';
  $('#clear').hidden = mode !== 'draw' && mode !== 'signs';
  $('#paper').classList.toggle('on', paper);
  const rows = {
    signs: [...Object.values(SIGNS), SHH, ...Object.values(PAIRS)].map(s => [`${s.icon} ${s.name}`, s.how]),
    body: BODY,
    face: FACE,
    draw: [
      ['Pinch and move', 'Thumb and first finger together draw a line. Both hands can draw at once.'],
      ['Circle', 'becomes a sun'],
      ['Heart', 'beats'],
      ['Square', 'becomes a house'],
      ['Triangle', 'becomes a tree'],
      ['Star', 'dances'],
      ['Zigzag', 'makes a storm'],
      ['Wave', 'becomes a sea with a fish'],
      ['Spiral', 'becomes a snail and walks away'],
      ['Anything else', 'stays as you drew it'],
    ],
    objects: [
      ['Point the camera at things', 'They get eyes, arms and legs, and start talking.'],
      ['It knows 80 things', 'cup, bottle, phone, laptop, book, chair, banana, scissors, cat, dog...'],
      ['People', 'get a party hat'],
    ],
    game: [
      ['Show an open hand', 'to start. You have 45 seconds.'],
      ['Copy the hand on the card', 'Every right sign is a point.'],
      ['Too hard?', 'Wait 8 seconds and you get another card.'],
    ],
  }[mode];
  $('aside').replaceChildren(
    ...rows.map(([a, b]) => {
      const d = document.createElement('div'),
        t = document.createElement('b'),
        s = document.createElement('span');
      t.textContent = a;
      s.textContent = b;
      d.append(t, s);
      return d;
    }),
  );
}
document.querySelectorAll('[data-mode]').forEach(
  b =>
    (b.onclick = () => {
      world.setMode(b.dataset.mode);
      post('/mode/' + b.dataset.mode);
    }),
);
$('#paper').onclick = () => {
  paper = !paper;
  post('/paper/' + (paper ? 'on' : 'off'));
  paint();
};
$('#help').onclick = () => {
  $('aside').hidden = !$('aside').hidden;
  $('#help').classList.toggle('on', !$('aside').hidden);
};
$('#clear').onclick = () => {
  if (mode === 'draw') air.clear();
  st.photos = [];
};
$('#undo').onclick = () => air.undo();
$('#hat').onclick = () => face.restyle();
let noteTimer = 0;
const note = text => {
  $('#note').textContent = text;
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => ($('#note').textContent = ''), 5000);
};
const recorder = new VideoSaver(canvas, note, text => {
  $('#record').textContent = text ?? 'Record video';
  $('#record').classList.toggle('live', text !== null);
});
$('#save').onclick = () => savePicture(canvas, note);
$('#record').onclick = () => recorder.toggle();
addEventListener('keydown', e => {
  if (e.key === 'd' && !e.metaKey && !e.ctrlKey && !e.altKey) debug = !debug;
});

// ---------- camera_play.py ----------
async function listen() {
  let n = 0;
  for (;;)
    try {
      const r = await fetch('/frame?after=' + n);
      if (!r.ok) throw 0;
      if (r.status === 204) {
        message = 'The camera is not sending pictures';
        continue;
      }
      const buf = await r.arrayBuffer(),
        size = new DataView(buf).getUint32(0),
        d = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, size)));
      const pic = await createImageBitmap(new Blob([new Uint8Array(buf, 4 + size)], { type: 'image/jpeg' }));
      video?.close?.();
      video = pic;
      message = '';
      n = d.n;
      try {
        onFrame(d);
      } catch (e) {
        console.error(e);
      } // a mistake in a drawing is not a camera problem
    } catch {
      message = 'Waiting for the camera...';
      n = 0;
      await new Promise(r => setTimeout(r, 1000));
    }
}
paint();
if (new URLSearchParams(location.search).has('demo')) import('./demo.js').then(m => m.run(world));
else {
  const s = await fetch('/state')
    .then(r => r.json())
    .catch(() => null);
  if (s) {
    world.setMode(s.mode);
    paper = s.paper;
    paint();
  }
  listen();
  const loop = t => {
    try {
      step(t / 1000);
    } catch (e) {
      console.error(e);
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
