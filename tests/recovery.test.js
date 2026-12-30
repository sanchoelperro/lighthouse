import { test } from 'node:test';
import assert from 'node:assert/strict';
import { whatToDo } from '../recovery.js';

test('a lost picture gets two seconds to come back, then one reload, then a message', () => {
  assert.equal(whatToDo({ lostFor: 1, sinceReload: Infinity }), 'wait');
  assert.equal(whatToDo({ lostFor: 2.1, sinceReload: Infinity }), 'reload');
  assert.equal(whatToDo({ lostFor: 2.1, sinceReload: 30 }), 'explain', 'never reload over and over');
  assert.equal(whatToDo({ lostFor: 2.1, sinceReload: 600 }), 'reload');
});
