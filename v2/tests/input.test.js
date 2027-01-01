import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInput } from '../input.js';

// A stand-in for the browser window: a bare EventTarget, 800 by 600, that we send events to
function setup() {
  const target = Object.assign(new EventTarget(), { innerWidth: 800, innerHeight: 600 });
  const send = (type, more = {}) => {
    const event = Object.assign(new Event(type, { cancelable: true }), { button: 0, pointerId: 1 }, more);
    target.dispatchEvent(event);
    return event;
  };
  return { input: createInput(target), send };
}

test('across and up run from -1 to 1', () => {
  const { input, send } = setup();
  assert.equal(input.touch.down, false);
  send('pointerdown', { clientX: 0, clientY: 0 });
  assert.deepEqual([input.touch.down, input.touch.across, input.touch.up], [true, -1, 1]);
  send('pointermove', { clientX: 800, clientY: 600 });
  assert.deepEqual([input.touch.down, input.touch.across, input.touch.up], [true, 1, -1]);
  send('pointerup');
  assert.equal(input.touch.down, false);
});
test('moving a mouse with no button down does nothing', () => {
  const { input, send } = setup();
  send('pointermove', { clientX: 100, clientY: 100 });
  assert.equal(input.touch.down, false);
});
test('a second finger is ignored until the first lifts', () => {
  const { input, send } = setup();
  send('pointerdown', { clientX: 400, clientY: 300 });
  send('pointerdown', { clientX: 800, clientY: 0, pointerId: 2 });
  send('pointermove', { clientX: 0, clientY: 0, pointerId: 2 });
  assert.deepEqual([input.touch.across, input.touch.up], [0, 0]);
  send('pointerup', { pointerId: 2 });
  assert.equal(input.touch.down, true, 'lifting the second does not end the first');
  send('pointerup');
  assert.equal(input.touch.down, false);
  send('pointerdown', { clientX: 800, clientY: 300, pointerId: 3 });
  assert.equal(input.touch.across, 1);
});
test('pointercancel and blur end the touch', () => {
  for (const type of ['pointercancel', 'blur']) {
    const { input, send } = setup();
    send('pointerdown', { clientX: 1, clientY: 1 });
    send(type);
    assert.equal(input.touch.down, false, type);
  }
});
test('a touch that starts on a button is ignored', () => {
  const handlers = {};
  const target = { innerWidth: 800, innerHeight: 600, addEventListener: (type, f) => { handlers[type] = f; } };
  const input = createInput(target);
  const onButton = { closest: (what) => (what.includes('button') ? {} : null) };
  handlers.pointerdown({ button: 0, pointerId: 1, clientX: 300, clientY: 300, target: onButton });
  assert.equal(input.touch.down, false);
  handlers.pointerdown({ button: 0, pointerId: 1, clientX: 300, clientY: 300, target: { closest: () => null } });
  assert.equal(input.touch.down, true);
});
test('arrows and WASD steer; opposite keys cancel', () => {
  for (const [code, want] of Object.entries({
    ArrowRight: { x: 1, y: 0 }, KeyD: { x: 1, y: 0 }, ArrowLeft: { x: -1, y: 0 }, KeyA: { x: -1, y: 0 },
    ArrowUp: { x: 0, y: 1 }, KeyW: { x: 0, y: 1 }, ArrowDown: { x: 0, y: -1 }, KeyS: { x: 0, y: -1 }
  })) {
    const { input, send } = setup();
    assert.ok(send('keydown', { code }).defaultPrevented, 'no page scrolling');
    assert.deepEqual(input.keys(), want, code);
    send('keyup', { code });
    assert.deepEqual(input.keys(), { x: 0, y: 0 });
  }
  const { input, send } = setup();
  send('keydown', { code: 'ArrowLeft' }); send('keydown', { code: 'KeyD' });
  assert.deepEqual(input.keys(), { x: 0, y: 0 });
});
test('blur lets go of the keys, and browser shortcuts are left alone', () => {
  const { input, send } = setup();
  send('keydown', { code: 'ArrowLeft' }); send('blur');
  assert.deepEqual(input.keys(), { x: 0, y: 0 });
  send('keydown', { code: 'KeyS', ctrlKey: true });
  assert.deepEqual(input.keys(), { x: 0, y: 0 });
});
test('a thumb resting at the edge gives way to a real touch', () => {
  const { input, send } = setup();
  send('pointerdown', { clientX: 8, clientY: 300 });
  assert.equal(input.touch.down, false, 'holding the iPad is not steering');
  send('pointerdown', { clientX: 45, clientY: 300, pointerId: 2 });
  assert.equal(input.touch.down, true);
  send('pointerdown', { clientX: 600, clientY: 300, pointerId: 3 });
  assert.equal(input.touch.across, 0.5);
  send('pointermove', { clientX: 46, clientY: 300, pointerId: 2 });
  send('pointerup', { pointerId: 2 });
  assert.deepEqual([input.touch.down, input.touch.across], [true, 0.5]);
});
test('if a finger lifting was never reported, the next touch still works', () => {
  const { input, send } = setup();
  send('pointerdown', { clientX: 400, clientY: 300, isPrimary: true });
  send('pointerdown', { clientX: 800, clientY: 300, pointerId: 9, isPrimary: true });
  assert.equal(input.touch.across, 1);
  send('visibilitychange');
  assert.equal(input.touch.down, false);
});
test('each new touch has its own number, even when it takes over at once', () => {
  const { input, send } = setup();
  send('pointerdown', { clientX: 45, clientY: 300 });
  const first = input.touch.number;
  send('pointermove', { clientX: 46, clientY: 300 });
  assert.equal(input.touch.number, first);
  send('pointerdown', { clientX: 600, clientY: 300, pointerId: 2 });
  assert.notEqual(input.touch.number, first);
});
