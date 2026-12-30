import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAY, PART, FADE, lookAt, bodiesAt } from '../day.js';

const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) < by, `${a} is not near ${b}`);

test('a day is 15 minutes, in four parts', () => {
  assert.deepEqual([DAY, PART, FADE], [900, 225, 60]);
  assert.deepEqual([0, 225, 450, 675].map((s) => lookAt(s).from), ['sunrise', 'noon', 'sunset', 'night']);
});
test('each part holds still, then fades over its last 60 seconds', () => {
  assert.equal(lookAt(100).blend, 0);
  const middle = lookAt(195);
  assert.deepEqual([middle.from, middle.to], ['sunrise', 'noon']);
  near(middle.blend, 0.5);
  assert.ok(lookAt(224.99).blend > 0.99);
});
test('night fades into sunrise and the day repeats', () => {
  const dawn = lookAt(870);
  assert.deepEqual([dawn.from, dawn.to], ['night', 'sunrise']);
  assert.deepEqual(lookAt(900), lookAt(0));
  assert.deepEqual(bodiesAt(1900), bodiesAt(100));
});
test('the sun and moon are never in the sky together', () => {
  for (let s = 0; s < DAY; s++) {
    const { sun, moon } = bodiesAt(s);
    assert.ok(sun[1] <= -0.05 || moon[1] <= -0.05, `both up at ${s}`);
  }
});
test('the sun is up at noon and sunset, the moon in the middle of the night', () => {
  assert.ok(bodiesAt(330).sun[1] > 0.15);
  assert.ok(bodiesAt(550).sun[1] > 0.05);
  assert.ok(bodiesAt(760).moon[1] > 0.15);
});
test('neither ever jumps', () => {
  for (let s = 0; s < DAY; s++) for (const body of ['sun', 'moon']) {
    const a = bodiesAt(s)[body], b = bodiesAt(s + 1)[body];
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.012, `${body} at ${s}`);
  }
});
