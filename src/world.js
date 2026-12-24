import { World, Box, Circle, Polygon, RevoluteJoint, Vec2, testOverlap } from 'planck';

export const W = 1280,
  H = 720,
  FLOOR = 676,
  FPS = 60;
const SCALE = 66,
  g = 845,
  DT = 1 / (FPS * 2);
const vec = (x, y) => new Vec2(x / SCALE, y / SCALE);
export const goods = {
  vase: ['Ваза «Ласточка»', 58, 114, 450, 248, '#4868ac'],
  bowl: ['Аквариум', 106, 91, 620, 283, '#50c0d0'],
  clock: ['Каминные часы', 92, 90, 730, 295, '#bd682d'],
  pot: ['Чайник', 77, 84, 310, 292, '#cb422e'],
  flower: ['Гортензия', 86, 91, 280, 280, '#df7e81'],
  ship: ['Парусник', 118, 115, 980, 240, '#e1ab52'],
  lamp: ['Плафон', 84, 86, 560, 245, '#ffeabd'],
};
export const roundTime = (t) => Math.round(t * FPS) / FPS;
export function form(item) {
  if (item.round) return new Circle(item.w / 2 / SCALE);
  if (item.kind === 'vase' || item.kind === 'bowl' || item.kind === 'flower' || item.kind === 'ship') {
    const a = item.kind === 'flower' ? 0.29 : 0.35,
      b = item.kind === 'vase' ? 0.33 : 0.42;
    return new Polygon(
      [
        [-b, -0.5],
        [b, -0.5],
        [0.49, -0.13],
        [0.48, 0.15],
        [a, 0.5],
        [-a, 0.5],
        [-0.48, 0.15],
        [-0.49, -0.13],
      ].map(([x, y]) => vec(item.w * x, item.h * y)),
    );
  }
  return new Box(item.w / 2 / SCALE, item.h / 2 / SCALE);
}

function spawn(world, d) {
  const body = world.createBody({
    type: d.type ?? 'static',
    position: vec(d.x, d.y),
    angle: d.a || 0,
    bullet: !!d.round,
    angularDamping: d.round ? 0.23 : 0.27,
    linearDamping: d.drag ?? 0.08,
    userData: d,
  });
  body.createFixture(form(d), {
    density: d.mass ?? 1,
    friction: d.friction ?? 0.49,
    restitution: d.bounce ?? 0.06,
  });
  return body;
}

export function preview(stage, option) {
  const d = stage.items[option.id];
  return { ...d, x: option.x ?? d.x, y: option.y ?? d.y, a: option.a ?? d.a ?? 0 };
}

// Rebuild from initial conditions on every branch. A snapshot only feeds the renderer.
export function simulate(stage, edit = null, record = true) {
  const world = new World(vec(0, g)),
    items = stage.items,
    N = items.length;
  const bodies = items.map((d) => spawn(world, d)),
    events = [],
    failures = [],
    changes = new Map();
  const pins = world.createBody();
  for (const d of items)
    if (d.pin) {
      const j = new RevoluteJoint(
        {
          enableLimit: !!d.limit,
          lowerAngle: -(d.limit || 0),
          upperAngle: d.limit || 0,
          enableMotor: !!d.torque,
          motorSpeed: 0,
          maxMotorTorque: d.torque || 0,
        },
        pins,
        bodies[d.id],
        vec(...d.pin),
      );
      world.createJoint(j);
    }
  const action = edit && stage.actions[edit.action],
    opt = action?.choices[edit.choice];
  const frames = Math.round((stage.duration || 6) * FPS);
  const K = 4 * N,
    tape = record ? new Float32Array((frames + 1) * K) : null;
  let loss = 0,
    tick = 0,
    invalid = '',
    applied = false;
  const pending = new Map(),
    cooldown = new Map();
  const add = (what, id, x, y, extra = {}) => events.push({ t: tick * DT, what, id, x, y, ...extra });
  // Measure closing speed at the contact point before the impulse, including rotation.
  world.on('pre-solve', (contact) => {
    const A = contact.getFixtureA().getBody(),
      B = contact.getFixtureB().getBody();
    const a = A.getUserData(),
      b = B.getUserData();
    const m = contact.getWorldManifold(null);
    if (!m || !m.pointCount) return;
    const p = m.points[0],
      va = A.getLinearVelocityFromWorldPoint(p),
      vb = B.getLinearVelocityFromWorldPoint(p);
    const speed = ((va.x - vb.x) * m.normal.x + (va.y - vb.y) * m.normal.y) * SCALE;
    if (speed < 62) return;
    for (const [d, other, body, peer] of [
      [a, b, A, B],
      [b, a, B, A],
    ]) {
      if (!d.value || !body.isActive() || other.soft) continue;
      // A light rolling object can nudge a heavy one without smashing it.
      const ratio = peer.isDynamic()
        ? Math.min(1, (1.35 * peer.getMass()) / (peer.getMass() + body.getMass()))
        : 1;
      const shock = speed * ratio;
      if (shock > d.limitV && (!pending.has(d.id) || shock > pending.get(d.id).shock))
        pending.set(d.id, { shock, other: other.id });
    }
    const key = Math.min(a.id, b.id) * N + Math.max(a.id, b.id);
    if (speed > 112 && tick - (cooldown.get(key) ?? -100) > 20) {
      cooldown.set(key, tick);
      add(
        a.soft || b.soft ? 'soft' : a.bounce > 0.55 || b.bounce > 0.55 ? 'spring' : 'hit',
        a.id,
        p.x * SCALE,
        p.y * SCALE,
        { other: b.id, speed },
      );
    }
  });
  const switchAt = edit ? Math.round(edit.time / DT) : Infinity;
  function change() {
    const body = bodies[opt.id],
      d = items[opt.id],
      p = body.getPosition();
    if (!body.isActive()) {
      invalid = 'Предмет уже разбит. Отмотайте чуть раньше.';
      return;
    }
    const kind = opt.op;
    if (kind === 'move' || kind === 'rotate') {
      if (kind === 'move') body.setTransform(vec(opt.x, opt.y), opt.a ?? 0);
      else body.setTransform(p, opt.a);
      // Reject material overlap. Contact with a support is expected (polygon skin).
      for (let i = 0; i < N; i++) {
        const peer = bodies[i];
        if (peer === body || !peer.isActive() || items[i].kind === 'fan' || items[i].kind === 'air')
          continue;
        if (
          !testOverlap(
            body.getFixtureList().getShape(),
            0,
            peer.getFixtureList().getShape(),
            0,
            body.getTransform(),
            peer.getTransform(),
          )
        )
          continue;
        const t = body.getTransform(),
          smaller = { ...d, w: d.w - 4, h: d.h - 4 };
        if (testOverlap(form(smaller), 0, peer.getFixtureList().getShape(), 0, t, peer.getTransform())) {
          invalid = 'Место занято. Выберите другую позицию или секунду.';
          return;
        }
      }
      body.setLinearVelocity(vec(0, 0));
      body.setAngularVelocity(0);
      body.setAwake(true);
    } else if (kind === 'remove' || kind === 'gate') body.setActive(false);
    else if (kind === 'lock') {
      body.setType('static');
      body.setLinearVelocity(vec(0, 0));
    } else if (kind === 'kick') {
      if (!body.isDynamic()) {
        invalid = 'Дождитесь, пока предмет придёт в движение.';
        return;
      }
      body.applyLinearImpulse(
        vec(opt.vx * body.getMass(), opt.vy * body.getMass()),
        body.getWorldCenter(),
        true,
      );
    }
    applied = true;
    changes.set(d.id, opt);
    bodies.forEach((b) => b.setAwake(true));
    add('edit', d.id, body.getPosition().x * SCALE, body.getPosition().y * SCALE);
  }
  const releases = items.filter((d) => d.launch),
    fans = items.filter((d) => d.kind === 'fan');
  function save(frame) {
    if (!record) return;
    for (let i = 0; i < N; i++) {
      const b = bodies[i],
        j = frame * K + i * 4,
        p = b.getPosition();
      tape[j] = p.x * SCALE;
      tape[j + 1] = p.y * SCALE;
      tape[j + 2] = b.getAngle();
      tape[j + 3] = b.isActive() ? 1 : 0;
    }
  }
  for (tick = 0; tick < frames * 2; tick++) {
    for (const d of releases)
      if (tick === Math.round(d.launch.at / DT) && !changes.has(d.id)) {
        const body = bodies[d.id];
        if (!body.isActive()) continue;
        body.setType('dynamic');
        body.setLinearVelocity(vec(d.launch.vx || 0, d.launch.vy || 0));
        body.setAngularVelocity(d.launch.spin || 0);
        body.setAwake(true);
        add('release', d.id, d.x, d.y);
      }
    if (tick === switchAt) {
      change();
      if (invalid) return { invalid };
    }
    if (
      applied &&
      opt.op === 'gate' &&
      !bodies[opt.id].isActive() &&
      tick >= switchAt + Math.round(opt.seconds / DT)
    ) {
      // Wait until the shutter can return without intersecting a moving body.
      const door = bodies[opt.id];
      const blocked = bodies.some(
        (b) =>
          b.isActive() &&
          b.isDynamic() &&
          testOverlap(
            form(items[opt.id]),
            0,
            b.getFixtureList().getShape(),
            0,
            door.getTransform(),
            b.getTransform(),
          ),
      );
      if (!blocked) {
        door.setActive(true);
        add('close', opt.id, items[opt.id].x, items[opt.id].y);
      }
    }
    for (const f of fans) {
      const on = fanPower(f, changes.get(f.id), (tick - switchAt) * DT);
      if (!on) continue;
      for (const b of bodies) {
        if (!b.isDynamic() || !b.isActive()) continue;
        const p = b.getPosition(),
          dx = (p.x * SCALE - f.x) * f.dir;
        if (dx < 0 || dx > f.reach || Math.abs(p.y * SCALE - f.y) > f.band / 2) continue;
        b.applyForceToCenter(vec(on * f.dir * b.getMass() * (1 - (0.5 * dx) / f.reach), 0), true);
      }
    }
    if (!(tick % 2)) save(tick / 2);
    world.step(DT, 10, 5);
    for (const [id, hit] of pending) {
      const b = bodies[id],
        d = items[id],
        p = b.getPosition(),
        v = b.getLinearVelocity();
      if (!b.isActive()) continue;
      const e = {
        id,
        t: (tick + 1) * DT,
        x: p.x * SCALE,
        y: p.y * SCALE,
        a: b.getAngle(),
        vx: v.x * SCALE,
        vy: v.y * SCALE,
        what: 'break',
        value: d.value,
        ...hit,
      };
      events.push(e);
      failures.push(e);
      loss += d.value;
      b.setActive(false);
    }
    pending.clear();
  }
  save(frames);
  if (edit && !applied) return { invalid: 'Плёнка закончилась. Вернитесь к началу.' };
  const cost = (opt?.cost ?? action?.cost) || 0;
  return {
    events,
    failures,
    loss,
    cost,
    total: loss + cost,
    tape,
    frames,
    K,
    edit,
    seconds: frames / FPS,
  };
}

export function fanPower(f, opt, elapsed) {
  if (!opt) return f.power;
  if (opt.op === 'blast') return elapsed < opt.seconds ? opt.power : f.power;
  return opt.power;
}
export function position(film, id, time) {
  const frame = Math.min(film.frames, Math.max(0, Math.round(time * FPS)));
  const i = frame * film.K + 4 * id,
    t = film.tape;
  return { x: t[i], y: t[i + 1], a: t[i + 2], visible: !!t[i + 3] };
}
export function bill(stage, original, film) {
  const gain = original.loss - film.total;
  return {
    gain,
    medals: gain <= 0 ? 0 : film.total <= stage.par ? 3 : film.total <= stage.silver ? 2 : 1,
  };
}
