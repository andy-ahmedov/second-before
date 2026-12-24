import { cases } from '../src/cases.js';
import { simulate } from '../src/world.js';
for (const s of cases) {
  if (process.argv[2] && !process.argv.slice(2).includes(String(s.n + 1))) continue;
  const b = simulate(s, null, false);
  const broken = (f) =>
    f.failures
      .map(
        (e) =>
          s.items[e.id].kind +
          '@' +
          e.t.toFixed(2) +
          '/' +
          Math.round(e.shock) +
          '(' +
          s.items[e.other].kind +
          ')',
      )
      .join(',');
  console.log(s.n + 1, s.title, b.loss, broken(b));
  for (const [a, act] of s.actions.entries()) {
    const opts = [];
    for (const [c, op] of act.choices.entries()) {
      const out = [];
      for (let i = 0; i < Math.min(3.9, b.failures.at(-1)?.t || 0.4); i += 0.3) {
        const f = simulate(s, { action: a, choice: c, time: i }, false);
        out.push(
          f.invalid ? '×' : f.loss === 0 ? '✓' : f.loss < b.loss ? 'o' : f.loss > b.loss ? '!' : '·',
        );
      }
      opts.push(op.title + ' ' + out.join(''));
    }
    console.log(' ', act.name, act.cost, ...opts);
  }
}
