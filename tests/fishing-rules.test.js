import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FISH, createFishing, stepFishing, pickFish, buttonWords } from '../fishing-rules.js';
import { createProgress, countFish } from '../goals.js';

const dt = 1 / 60, half = () => 0.5;
const nothing = { pressed: false, steering: false };
const press = { pressed: true, steering: false }, sail = { pressed: false, steering: true };

function dice(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
// Step until a phase begins; returns the seconds it took
function until(fishing, phase, controls = nothing, random = half, limit = 20) {
  for (let t = 0; t < limit; t += dt) {
    if (fishing.phase === phase) return t;
    stepFishing(fishing, controls, dt, random);
  }
  assert.fail(`never got to ${phase}, stuck in ${fishing.phase}`);
}
function at(phase, random = half) {
  const fishing = createFishing();
  if (phase === 'idle') return fishing;
  stepFishing(fishing, press, dt, random);
  if (['landing', 'caught'].includes(phase)) {
    until(fishing, 'bite', nothing, random);
    stepFishing(fishing, press, dt, random);
  }
  until(fishing, phase, nothing, random);
  return fishing;
}

test('nothing happens until the button is pressed', () => {
  const fishing = createFishing();
  for (let i = 0; i < 600; i++) assert.deepEqual(stepFishing(fishing, i % 2 ? sail : nothing, dt, half), []);
});
test('one press casts, and a fish bites after 3 to 6 seconds', () => {
  for (let seed = 1; seed < 200; seed++) {
    const random = dice(seed * 7919), fishing = createFishing();
    assert.deepEqual(stepFishing(fishing, press, dt, random), ['cast']);
    until(fishing, 'waiting', nothing, random);
    const wait = until(fishing, 'bite', nothing, random);
    assert.ok(wait > 2.9 && wait < 6.1);
  }
});
test('the bite waits as long as the player likes', () => {
  const fishing = at('bite');
  for (let i = 0; i < 60 * 600; i++) assert.deepEqual(stepFishing(fishing, nothing, dt, half), []);
  assert.equal(fishing.phase, 'bite');
});
test('one press lands the fish in about 2 seconds, every time', () => {
  for (let seed = 1; seed < 300; seed++) {
    const fishing = at('bite', dice(seed * 31));
    assert.deepEqual(stepFishing(fishing, press, dt, dice(seed)), ['hooked']);
    const seconds = until(fishing, 'caught');
    assert.ok(seconds > 1.8 && seconds < 2.2);
    assert.ok(fishing.fish.kg > 0);
  }
});
test('extra taps change nothing while casting, waiting or landing', () => {
  for (const phase of ['flying', 'waiting', 'landing']) {
    const fishing = at(phase);
    assert.deepEqual(stepFishing(fishing, press, dt, half), []);
    assert.equal(fishing.phase, phase);
  }
});
test('sailing away brings the line in, and never loses a fish that is being landed', () => {
  for (const phase of ['flying', 'waiting', 'bite']) {
    const fishing = at(phase);
    assert.deepEqual(stepFishing(fishing, sail, dt, half), ['broughtIn']);
    assert.equal(fishing.phase, 'idle');
  }
  const fishing = at('landing');
  until(fishing, 'caught', sail);
});
test('the card stays until the fish is let go, by the button or by sailing off', () => {
  for (const leave of [press, sail]) {
    const fishing = at('caught');
    for (let i = 0; i < 60 * 60; i++) stepFishing(fishing, nothing, dt, half);
    assert.equal(fishing.phase, 'caught');
    assert.deepEqual(stepFishing(fishing, leave, dt, half), ['released']);
  }
});
test('a double tap never closes the card or casts again', () => {
  const fishing = at('caught');
  assert.deepEqual(stepFishing(fishing, press, dt, half), [], 'the card just opened');
  for (let i = 0; i < 60; i++) stepFishing(fishing, nothing, dt, half);
  assert.deepEqual(stepFishing(fishing, press, dt, half), ['released']);
  for (let i = 0; i < 15; i++) stepFishing(fishing, nothing, dt, half);
  assert.deepEqual(stepFishing(fishing, press, dt, half), []);
  for (let i = 0; i < 30; i++) stepFishing(fishing, nothing, dt, half);
  assert.deepEqual(stepFishing(fishing, press, dt, half), ['cast']);
});
test('a finger already steering when the fish comes up does not send it away', () => {
  const fishing = at('landing');
  until(fishing, 'caught', sail);
  for (let i = 0; i < 120; i++) assert.deepEqual(stepFishing(fishing, sail, dt, half), []);
  stepFishing(fishing, nothing, dt, half);
  assert.deepEqual(stepFishing(fishing, sail, dt, half), ['released']);
});
test('all three fish turn up, with sensible weights', () => {
  const random = dice(99), seen = {};
  for (let i = 0; i < 2000; i++) {
    const fish = pickFish(random), facts = FISH.find((f) => f.kind === fish.kind);
    assert.ok(fish.kg >= facts.kg[0] && fish.kg <= facts.kg[1] && fish.cm > 25 && fish.cm < 120);
    seen[fish.kind] = (seen[fish.kind] ?? 0) + 1;
  }
  assert.ok(seen.mackerel > seen.pollock && seen.pollock > seen.bass && seen.bass > 100);
});
test('the button always says what it does', () => {
  assert.deepEqual(['idle', 'flying', 'waiting', 'bite', 'landing', 'caught'].map(buttonWords),
    ['Fish', 'Waiting…', 'Waiting…', 'Pull it in!', 'Pulling…', 'Let it go']);
});
test('a caught fish counts in the totals but not on the list', () => {
  const progress = createProgress(half), list = structuredClone(progress.list);
  countFish(progress);
  assert.equal(progress.fish, 1);
  assert.deepEqual(progress.list, list);
});
test('a new touch lets the fish go even if the boat is already sailing', () => {
  const fishing = at('landing');
  until(fishing, 'caught', sail);
  for (let i = 0; i < 60; i++) stepFishing(fishing, sail, dt, half);
  assert.deepEqual(stepFishing(fishing, { ...sail, touched: true }, dt, half), ['released']);
});
