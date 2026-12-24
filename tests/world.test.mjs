import test from 'node:test';
import assert from 'node:assert/strict';
import { cases } from '../src/cases.js';
import { simulate, position, bill, form } from '../src/world.js';
import { Transform, Vec2, testOverlap } from 'planck';

// Witnesses live only in tests. No replay data or solution tables enter the bundle.
import { witnesses } from './answers.mjs';
const tr = (d) => new Transform(new Vec2(d.x / 66, d.y / 66), d.a || 0);
test('All six chapters have three cases each', () => {
  assert.equal(cases.length, 18);
  assert.equal(witnesses.length, cases.length);
});
for (const s of cases)
  test(s.title, () => {
    for (const d of s.items)
      for (const e of s.items.slice(0, d.id)) {
        if (!e.type && !d.type && !d.launch && !e.launch && !d.soft && !e.soft) continue;
        assert.ok(
          !testOverlap(form({ ...d, w: d.w - 6, h: d.h - 6 }), 0, form(e), 0, tr(d), tr(e)),
          d.kind + ' overlaps ' + e.kind,
        );
      }
    const b = simulate(s);
    assert.ok(b.loss > 0);
    assert.equal(
      b.loss,
      b.failures.reduce((v, e) => v + e.value, 0),
    );
    const [action, choice, time] = witnesses[s.n];
    const edit = { action, choice, time };
    const f = simulate(s, edit);
    assert.ok(!f.invalid, f.invalid);
    assert.equal(f.events.filter((e) => e.what === 'edit').length, 1);
    assert.equal(f.loss, 0);
    assert.equal(bill(s, b, f).medals, 3);
    assert.deepEqual(b.tape.slice(0, time * 60 * b.K), f.tape.slice(0, time * 60 * b.K));
    assert.deepEqual(f.tape, simulate(s, edit).tape);
    assert.ok(f.tape.every(Number.isFinite));
    for (const e of b.failures) assert.equal(position(b, e.id, e.t + 0.02).visible, false);
  });
test('Timing, costs, physical overlap and collateral damage matter', () => {
  const s = cases[5],
    tryAt = (time) => simulate(s, { action: 0, choice: 0, time });
  const b = simulate(s),
    failure = tryAt(0),
    saved = tryAt(1.5);
  assert.equal(b.loss, failure.loss);
  assert.equal(saved.total, 5);
  assert.equal(saved.events.filter((e) => e.what === 'close').length, 1);
  assert.equal(tryAt(1.2).loss, 280);
  assert.ok(simulate(cases[3], { action: 3, choice: 0, time: 0 }).loss > simulate(cases[3]).loss);
  assert.ok(simulate(cases[0], { action: 0, choice: 1, time: 3 }).invalid);
  assert.ok(simulate(cases[0], { action: 1, choice: 1, time: 1.6 }).invalid);
});
