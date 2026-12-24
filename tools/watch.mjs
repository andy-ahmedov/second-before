import { cases } from '../src/cases.js';
import { simulate, position } from '../src/world.js';
for (const arg of process.argv.slice(2)) {
  const [i, a, c, t] = arg.split(':').map(Number),
    s = cases[i - 1];
  const b = simulate(s, a >= 0 ? { action: a, choice: c, time: t || 0 } : null);
  if (b.invalid) {
    console.log(b.invalid);
    continue;
  }
  console.log(
    i,
    b.total,
    b.events
      .filter((e) => e.what === 'break' || e.speed > 150)
      .map((e) =>
        [
          e.t.toFixed(2),
          e.what,
          s.items[e.id].kind,
          s.items[e.other].kind,
          Math.round(e.speed || e.shock),
        ].join(' '),
      )
      .join(', '),
  );
  for (const d of s.items.filter((d) => d.launch || d.type === 'dynamic')) {
    let prev = '';
    const output = [];
    for (let time = 0; time <= b.seconds; time += 0.5) {
      const p = position(b, d.id, time),
        v = p.visible ? [p.x, p.y, (p.a * 180) / Math.PI].map(Math.round).join('/') : 'X';
      output.push(prev === v ? '.' : v);
      prev = v;
    }
    console.log(d.kind + d.id, output.join(' '));
  }
}
