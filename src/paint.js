import { W, H, FLOOR as F, position, fanPower, preview, goods } from './world.js';

const crops = {
  vase: [95, 10, 224, 403],
  bowl: [445, 50, 365, 350],
  clock: [838, 8, 409, 406],
  pot: [23, 425, 377, 411],
  flower: [412, 420, 411, 416],
  ship: [835, 422, 403, 411],
  crate: [20, 853, 380, 392],
  case: [405, 847, 423, 388],
  books: [831, 840, 416, 404],
  desk: [12, 78, 420, 274],
  chest: [450, 19, 348, 356],
  cupboard: [850, 38, 391, 333],
  column: [125, 405, 190, 412],
  cushion: [419, 418, 411, 398],
  fan: [900, 391, 289, 423],
  cart: [12, 843, 403, 392],
  lamp: [461, 820, 343, 424],
  weight: [906, 847, 278, 385],
};
const catFrames = [
  [40, 3, 331, 379],
  [475, 3, 332, 379],
  [911, 8, 330, 375],
  [12, 432, 386, 351],
  [414, 444, 480, 275],
  [937, 445, 354, 343],
  [36, 819, 312, 395],
  [455, 818, 401, 395],
  [900, 815, 360, 400],
];
const { PI, cos, sin, abs, min, max } = Math;
const tau = 2 * PI;
export const clamp = (n, a, b) => max(a, min(b, n));
const rng = (n) => {
  let v = sin(n * 78.233 + 1.94) * 43758.5453;
  return v - Math.floor(v);
};
const images = [];
export function loadArt(n) {
  if (!images[n]) {
    const img = (images[n] = new Image());
    img.src = 'art/' + n + '.webp';
  }
  return images[n].decode();
}
const cache = new WeakMap();

// All fragment trajectories are keyed to the time of impact so reverse scrubbing
// through the same accident shows the same shards, including their bounces.
function shards(s, f, e) {
  if (cache.has(e)) return cache.get(e);
  const d = s.items[e.id],
    wet = d.kind === 'bowl',
    out = [];
  let floor = F;
  for (const p of s.items) {
    if (
      !['desk', 'chest', 'column', 'shelf', 'cupboard', 'door'].includes(p.kind) ||
      !position(f, p.id, e.t).visible
    )
      continue;
    const y = p.y - p.h / 2 + Math.tan(p.a || 0) * (e.x - p.x);
    if (y > e.y && abs(p.x - e.x) < p.w / 2) floor = min(floor, y);
  }
  const count = wet ? 74 : 36;
  for (let i = 0; i < count; i++) {
    const k = i * 24 + d.id * 391;
    const x = e.x + (rng(k) - 0.5) * d.w * 0.9,
      y = e.y + (rng(k + 1) - 0.5) * d.h * 0.7;
    const vx = (rng(k + 2) - 0.5) * 437 + e.vx * 0.48,
      vy = -rng(k + 3) * 295 - 27;
    const size = 2 + rng(k + 4) * (i < 15 ? 12 : 5),
      water = wet && i > 21;
    const col = water
      ? '#94deed'
      : [goods[d.kind][5], '#fff0c8', '#f3d09f', goods[d.kind][5], '#e1e5d7'][i % 5];
    const end = min(F, floor) - size * 0.56;
    const gravity = 872,
      hit = (-vy + Math.sqrt(vy * vy + 2 * gravity * max(0, end - y))) / gravity;
    out.push({ x, y, vx, vy, size, water, col, end, hit, gravity, spin: rng(k + 5) * 27 - 13 });
  }
  cache.set(e, out);
  return out;
}

export function painting(canvas) {
  const c = canvas.getContext('2d', { alpha: false });
  const rect = (x, y, w, h, fill) => {
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
  };
  function circle(x, y, r, fill, border, w = 1) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fillStyle = fill;
    c.fill();
    if (border) {
      c.strokeStyle = border;
      c.lineWidth = w;
      c.stroke();
    }
  }
  function line(x1, y1, x2, y2, stroke, w = 1) {
    c.strokeStyle = stroke;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
  }
  function glow(x, y, r, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, a);
    g.addColorStop(1, 'rgba(255,201,101,0)');
    rect(x - r, y - r, 2 * r, 2 * r, g);
  }
  function shadow(x, y, w, h) {
    c.save();
    c.translate(x, y);
    c.scale(1, h / w);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, w / 2);
    g.addColorStop(0, '#1e0e0acc');
    g.addColorStop(0.55, '#1f0a086e');
    g.addColorStop(1, '#21100000');
    circle(0, 0, w / 2, g);
    c.restore();
  }
  function bolt(x, y, r = 6) {
    circle(x, y, r, '#b36d2e', '#421f12', 2);
    circle(x - r * 0.12, y - r * 0.15, r * 0.68, '#f4c778', '#ffd890', 1);
    line(x - r * 0.45, y + r * 0.25, x + r * 0.45, y - r * 0.25, '#613a1e', r * 0.3);
  }
  function board(k, w, h) {
    const dark = k === 'door',
      spring = k === 'spring';
    const g = c.createLinearGradient(0, -h / 2, 0, h / 2);
    const stops = dark
      ? ['#a4aaa2', '#507470', '#223f44', '#121e25']
      : ['#f5bf73', '#b66e33', '#7d381c', '#411d14'];
    [0, 0.16, 0.61, 1].forEach((t, i) => g.addColorStop(t, stops[i]));
    rect(-w / 2 - 2, -h / 2 - 1, w + 4, h + 3, '#301910');
    rect(-w / 2, -h / 2, w, h, g);
    if (!dark)
      for (let i = 0; i < w / 3; i++) {
        const x = -w / 2 + rng(i) * w * 0.95,
          y = (rng(i + 30) - 0.5) * h * 0.78;
        line(x, y, x + 12 * rng(i + 45), y + 0.5, i % 2 ? '#ffcd7138' : '#42170c40');
      }
    for (const d of [-1, 1]) {
      const x = d * (w / 2 - 17);
      rect(x - 12, -h / 2, 24, h, '#8a4c26');
      rect(x - 9, -h / 2, 18, h, '#cb954c');
      bolt(x, 0);
    }
    if (spring || dark) {
      for (let i = -w / 2 + 36; i < w / 2 - 42; i += 15) {
        line(i, 7, i + 7, -7, dark ? '#ce9741' : '#f6d990', 3);
        if (spring) line(i + 7, -7, i + 14, 7, '#c1864d', 3);
      }
      if (spring) rect(-w / 2, -h / 2, w, 4, '#c33825');
    }
    if (k === 'lever') {
      circle(0, 0, 19, '#713e26', '#3d2219', 3);
      bolt(0, 0, 14);
    }
  }
  function ball(k, r, a) {
    const red = k === 'ball';
    const g = c.createRadialGradient(-r * 0.36, -r * 0.45, 1, 0, 0, r);
    [
      red ? '#ffca73' : '#c6c4ac',
      red ? '#f55220' : '#777365',
      red ? '#c62212' : '#444344',
      red ? '#65100d' : '#221d21',
    ].forEach((color, i) => g.addColorStop([0, 0.31, 0.73, 1][i], color));
    circle(0, 0, r, g, '#341d12', 2.2);
    c.save();
    c.rotate(a);
    c.beginPath();
    c.ellipse(0, 0, r * 0.44, r * 0.99, 0, PI / 2, PI * 1.5);
    c.strokeStyle = red ? '#fac15b' : '#242625';
    c.lineWidth = r * 0.095;
    c.stroke();
    if (!red) bolt(r * 0.28, r * 0.15, r * 0.18);
    c.restore();
    circle(-0.37 * r, -0.46 * r, r * 0.13, '#fffadaad');
  }
  function volumeBook(d) {
    const w = d.w,
      h = d.h;
    const col = ['#174746', '#883228', '#ab6c2d', '#214256'][d.id % 4];
    rect(-w / 2, -h / 2, w, h, '#361d18');
    rect(-w / 2 + 2, -h / 2 + 1, w - 4, h - 3, col);
    rect(-w / 2 + 3, -h / 2 + 1, 3, h - 2, '#ffc67266');
    for (const i of [4, 9, 16, 30, h - 13, h - 8]) rect(-w / 2 + 2, -h / 2 + i, w - 4, 2, '#d7ad64');
    rect(-w / 2 + 3, -h / 2 + 18, w - 6, 10, '#482114');
    circle(0, -h * 0.05, 5, '#dcac5c', '#7e511b', 1.5);
    circle(0, -h * 0.05, 3, col);
  }
  function drawBody(d, p, ghost = false) {
    const { w, h, kind: k } = d,
      { x, y, a } = p;
    if (!p.visible || k === 'floor' || k === 'leg' || k === 'bound') return;
    c.save();
    if (!ghost) {
      if (k === 'lamp') glow(x, y + 21, 138, 'rgba(255,218,122,.43)');
      if ((d.type || d.launch || d.soft || k === 'fan' || k === 'case') && !d.pin && abs(a % PI) < 0.36)
        shadow(x + 1, y + h * 0.51, 1.3 * w, min(27, w * 0.28));
      c.shadowColor = '#210e0a9c';
      c.shadowBlur = 6;
      c.shadowOffsetX = 4;
      c.shadowOffsetY = 6;
    }
    c.translate(x, y);
    if (k === 'ball' || k === 'iron') ball(k, w / 2, a);
    else {
      c.rotate(a);
      if (crops[k]) {
        let ww = w * 1.04,
          hh = h * 1.04,
          dy = -hh / 2;
        if (k === 'desk') {
          hh = d.visualH * 1.035;
          dy = -h / 2 - 6;
          ww = w * 1.012;
        } else if (['column', 'cupboard', 'chest'].includes(k)) {
          hh = h * 1.024;
          dy = -hh / 2;
          ww = w * 1.028;
        } else if (k === 'weight') {
          hh = w * 1.46;
          dy = -w * 0.93;
          ww = w * 1.05;
        } else if (k === 'fan' && d.dir < 0) c.scale(-1, 1);
        c.drawImage(
          images[
            ['desk', 'chest', 'column', 'cupboard', 'fan', 'weight', 'cushion', 'cart', 'lamp'].includes(
              k,
            )
              ? 8
              : 6
          ],
          ...crops[k],
          -ww / 2,
          dy,
          ww,
          hh,
        );
      } else {
        c.shadowColor = 'transparent';
        if (k === 'book') volumeBook(d);
        else board(k, w, h);
      }
    }
    c.restore();
  }
  function drawCat(s, f, t, ambient) {
    let [x, y, dir] = s.cat;
    const last = f.failures.filter((e) => e.t <= t).at(-1);
    let age = t - (last?.t ?? -4);
    const launch = f.events.find((e) => e.what === 'release');
    const dt = t - (launch?.t ?? 1);
    let n = ambient % 4.2 < 0.17 ? 1 : 0;
    if (dt > -0.3 && dt < -0.13) n = 2;
    if (dt >= -0.13 && dt < 0.01) n = 3;
    if (dt >= 0.01 && dt < 0.25) n = 2;
    if (age < 1.38) n = age < 0.41 ? 7 : 6;
    else if (t > f.seconds - 0.8) n = f.loss ? 6 : 8;
    if (s.n === 0 && dt > -0.2 && dt < 0.4) {
      const lift = clamp((dt + 0.2) / 0.38, 0, 1);
      x += dir * 18 * sin(PI * lift);
      y -= 8 * sin(PI * lift);
      n = dt < -0.13 ? 3 : dt < 0.05 ? 4 : dt < 0.2 ? 5 : 2;
    }
    if (s.n === 17 && dt >= 0 && dt < 0.53) {
      const u = dt / 0.53;
      x -= 42 * u;
      y -= 65 * 4 * u * (1 - u);
      n = u < 0.78 ? 4 : 5;
    } else if (s.n === 17 && dt > 0.53) x -= 42;
    const crop = catFrames[n],
      height = [120, 120, 121, 96, 79, 103, 114, 135, 118][n];
    const width = (height * crop[2]) / crop[3];
    shadow(x, s.cat[1] + 1, 122, 22);
    c.save();
    c.translate(x, y + 4);
    c.scale(dir, 1);
    c.shadowColor = '#221109ac';
    c.shadowBlur = 5;
    c.shadowOffsetY = 4;
    c.drawImage(images[9], ...crop, -width / 2, -height, width, height);
    c.restore();
  }
  function weather(s, t, a) {
    if (s.room === 5) {
      const x = 640,
        y = 71;
      for (const [angle, l, w] of [
        [t * 0.08 + PI * 0.38, 98, 8],
        [t * 1.8 - PI * 0.45, 160, 4],
      ]) {
        line(x, y, x + cos(angle) * l, y + sin(angle) * l, '#552311', w);
      }
      bolt(x, y, 15);
    }
    if (s.room === 2) {
      for (let i = 0; i < 165; i++) {
        let x = 100 + rng(i) * 1070,
          y = (rng(i + 1) * 520 + a * (390 + 220 * rng(i + 52))) % 514;
        line(x, y, x - 5, y + 24, '#c9ffff4a', 1.8);
      }
    }
    const lamps = [
      [
        [436, 116],
        [1154, 116],
      ],
      [],
      [
        [143, 137],
        [1119, 137],
      ],
      [
        [1220, 120],
        [1250, 209],
      ],
      [
        [191, 81],
        [1090, 81],
      ],
      [[1170, 132]],
    ];
    for (const [x, y] of lamps[s.room]) glow(x, y, 122 + 6 * sin(3 * a + x), 'rgba(255,191,79,.26)');
    for (let i = 0; i < 60; i++) {
      const x = rng(i) * W + 18 * cos(a * 0.45 + i),
        y = (rng(i + 301) * H + a * (2 + 5 * rng(i + 67))) % H;
      circle(x, y, 0.5 + rng(i + 55) * 1.8, 'rgba(255,226,149,' + (0.24 + 0.23 * sin(i + a)) + ')');
    }
  }
  function breaking(s, f, e, u) {
    if (u < 0) return;
    for (const b of shards(s, f, e)) {
      let { x, y, vx, vy, size, end, gravity, hit, spin, col } = b;
      const dt = max(0, u - hit),
        v = (vy + gravity * hit) * 0.22,
        air = min(dt, (2 * v) / gravity);
      x += vx * (min(hit, u) + 0.48 * air + 0.19 * min(0.21, dt - air));
      y = u < hit ? y + vy * u + 0.5 * gravity * u * u : end - v * air + 0.5 * gravity * air * air;
      const angle = spin * (min(hit, u) + air);
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      if (b.water) {
        c.globalAlpha = 0.78;
        circle(0, 0, size * 0.69, col);
        circle(-1, -1, 1, '#fff');
      } else {
        c.beginPath();
        c.moveTo(-size * 0.59, -size * 0.6);
        c.lineTo(size * 0.66, -size * 0.17);
        c.lineTo(size * 0.3, size * 0.36);
        c.lineTo(-size * 0.36, size * 0.43);
        c.closePath();
        c.fillStyle = col;
        c.fill();
        c.strokeStyle = '#4b2218b3';
        c.lineWidth = 0.85;
        c.stroke();
      }
      c.restore();
    }
    if (u < 1.32) {
      c.save();
      c.globalAlpha = clamp((1.32 - u) * 3, 0, 1);
      c.font = 'bold 34px Golos, sans-serif';
      c.textAlign = 'center';
      const x = clamp(e.x, 79, W - 79),
        y = max(58, e.y - 48 - 92 * (1 - Math.exp(-u * 2))),
        msg = '−' + e.value + ' ₽';
      c.lineWidth = 7;
      c.lineJoin = 'round';
      c.strokeStyle = '#62201a';
      c.strokeText(msg, x, y);
      c.fillStyle = '#ffead6';
      c.fillText(msg, x, y);
      c.restore();
    }
  }
  function markings(s, f, t, selected, option, hover, pins, a, z) {
    const factor = clamp(760 / (canvas.clientWidth * z), 1, 1.96);
    for (const [i, act] of s.actions.entries()) {
      const d = s.items[act.item],
        p = position(f, d.id, t);
      if (!p.visible) continue;
      const active = i === selected || i === hover;
      if (!active && !pins) continue;
      const r = (active ? 22 : 17) * factor,
        x = clamp(p.x, r + 5, W - r - 5),
        y = clamp(p.y - (d.pin && d.kind === 'lever' ? 35 : d.h / 2) - 32 * factor, r + 5, H - r - 5);
      if (active) {
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.a);
        c.strokeStyle = '#fff0a5';
        c.lineWidth = 3;
        c.setLineDash([6, 6]);
        c.lineDashOffset = -a * 12;
        c.strokeRect(-d.w / 2 - 5, -d.h / 2 - 5, d.w + 10, d.h + 10);
        c.restore();
      }
      line(x, y, x, y + 26 * factor, '#492516', 4);
      line(x, y, x, y + 24 * factor, '#f4cd75', 2);
      circle(x, y, r + 3, '#331a10');
      circle(x, y, r, active ? '#ffe9a8' : '#0a403c', '#edc77d', 2.5);
      c.fillStyle = active ? '#422414' : '#ffeba0';
      c.font = 'bold ' + 21 * factor + 'px Golos,sans-serif';
      c.textAlign = 'center';
      c.fillText(i + 1, x, y + 7 * factor);
    }
    if (selected < 0 || option < 0) return;
    const op = s.actions[selected].choices[option],
      d = preview(s, op),
      p = position(f, d.id, t);
    if (op.op === 'move' || op.op === 'rotate') {
      c.save();
      c.globalAlpha = 0.73 + 0.12 * sin(4 * a);
      drawBody(d, { ...d, visible: true }, true);
      c.translate(d.x, d.y);
      c.rotate(d.a);
      c.strokeStyle = '#a5ffe9';
      c.lineWidth = 3;
      c.setLineDash([10, 5]);
      c.strokeRect(-d.w / 2 - 2, -d.h / 2 - 2, d.w + 4, d.h + 4);
      c.restore();
    }
    if (op.op === 'kick' || op.op === 'blast') {
      const angle = op.op === 'kick' ? Math.atan2(op.vy, op.vx) : d.dir === 1 ? 0 : PI;
      c.save();
      c.translate(p.x, p.y);
      c.rotate(angle);
      for (const [color, w] of [
        ['#04383b', 10],
        ['#abffef', 5],
      ]) {
        line(14, 0, 101, 0, color, w);
        line(100, 0, 76, 15, color, w);
        line(100, 0, 76, -15, color, w);
      }
      c.restore();
    }
  }
  return function draw({
    stage: s,
    film: f,
    t,
    ambient,
    selected,
    option,
    hover,
    pins,
    camera,
    underlay,
  }) {
    const w = canvas.width / W;
    c.setTransform(w, 0, 0, w, 0, 0);
    c.scale(camera.z, camera.z);
    c.translate(-camera.x, -camera.y);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    c.drawImage(images[s.room], 0, 0, W, H);
    weather(s, t, ambient);
    const edit = f.edit,
      op = edit && s.actions[edit.action].choices[edit.choice];
    for (const d of s.items) {
      const p = position(f, d.id, t);
      if (d.pin && d.round) {
        line(...d.pin, p.x, p.y, '#37221c', 9);
        line(...d.pin, p.x, p.y, '#ba8144', 4);
        bolt(...d.pin, 13);
      }
      if (d.cord) {
        const cut = t >= d.launch.at && f.events.some((e) => e.id === d.id && e.what === 'release');
        const end = d.y - d.h * 0.4 - (cut ? 19 : 0);
        line(d.x, 0, d.x + (cut ? 10 * sin((t - d.launch.at) * 7) : 0), end, '#2d1f15', 5);
        line(d.x - 1, 0, d.x + (cut ? 10 * sin((t - d.launch.at) * 7) : 0) - 1, end, '#cf9856', 2);
      }
      if (d.kind === 'ball' || d.kind === 'iron') {
        const tail = position(f, d.id, t - 0.055);
        const dx = p.x - tail.x,
          dy = p.y - tail.y;
        if (abs(dx) + abs(dy) > 12)
          for (let j = -1; j < 2; j++) {
            const dist = Math.hypot(dx, dy),
              off = (j * 12) / dist;
            const x = p.x - dx * 1.35 - dy * off,
              y = p.y - dy * 1.35 + dx * off;
            line(x, y, x - dx * (1 - abs(j) * 0.25), y - dy * (1 - abs(j) * 0.25), '#ffe3b669', 2.2);
          }
      }
      if (d.kind === 'fan') {
        const power = fanPower(d, op?.id === d.id && t >= edit.time ? op : null, t - (edit?.time || 0));
        if (power)
          for (let i = 0; i < 22; i++) {
            const dx = ((t * 810 + rng(i) * d.reach) % d.reach) * d.dir,
              y = d.y + (rng(i + 7) - 0.5) * d.band;
            line(d.x + dx, y, d.x + dx + 62 * d.dir, y + sin(i + t * 2) * 4, '#d6f7fdbd', 3);
          }
      }
      drawBody(d, p);
    }
    if (underlay) {
      for (const d of s.items) {
        const old = position(underlay, d.id, t),
          p = position(f, d.id, t);
        if (
          !old.visible ||
          (p.visible && Math.hypot(old.x - p.x, old.y - p.y) < 4 && abs(old.a - p.a) < 0.12)
        )
          continue;
        c.save();
        c.globalAlpha = 0.5;
        c.shadowColor = '#bcffe9';
        c.shadowBlur = 14;
        drawBody(d, old, true);
        c.globalAlpha = 0.97;
        c.translate(old.x, old.y);
        c.rotate(old.a);
        c.setLineDash([6, 5]);
        if (d.round) circle(0, 0, d.w / 2 + 3, '#caffee33', '#d5fff9', 3);
        else {
          c.strokeStyle = '#cffff4';
          c.lineWidth = 3;
          c.strokeRect(-d.w / 2, -d.h / 2, d.w, d.h);
        }
        c.restore();
      }
    }
    drawCat(s, f, t, ambient);
    for (const e of f.events) {
      const u = t - e.t;
      if (u < 0) continue;
      if (e.what === 'break') breaking(s, f, e, u);
      else if ((e.what === 'hit' || e.what === 'spring' || e.what === 'edit') && u < 0.27) {
        c.save();
        c.globalAlpha = 1 - u / 0.27;
        const special = e.what === 'edit';
        if (special) circle(e.x, e.y, 25 + u * 390, '#fde38b25', '#ffef98', 4);
        for (let i = 0; i < 9; i++) {
          const r = (special ? 50 : 16) + u * 124,
            dx = cos((tau * i) / 9),
            dy = sin((tau * i) / 9);
          line(e.x + dx * r, e.y + dy * r, e.x + dx * (r + 15), e.y + dy * (r + 15), '#fff2b5', 3);
        }
        c.restore();
      }
    }
    if (!edit) markings(s, f, t, selected, option, hover, pins, ambient, camera.z);
  };
}
