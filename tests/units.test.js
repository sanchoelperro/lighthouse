import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatWeight, formatLength } from '../units.js';

test('weights show pounds and kilograms', () => {
  assert.equal(formatWeight(3), '6.6 lb (3.0 kg)');
});
test('lengths show inches and centimeters', () => {
  assert.equal(formatLength(65), '26 in (65 cm)');
});
