import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLUMNS, ROWS, TAB, layout, home, fits } from '../puzzle-rules.js';

const screens = [[768, 954], [1024, 698], [744, 1063], [1133, 674], [820, 1110], [1180, 750], [1024, 1296], [1366, 954]];

test('pieces are big on every iPad, held either way', () => {
  for (const [w, h] of screens) {
    const plan = layout(w, h, 1);
    assert.ok(plan.pieceWidth >= 168, `${w}x${h}: ${plan.pieceWidth}`);
    assert.ok(Math.abs(plan.pieceWidth * COLUMNS / (plan.pieceHeight * ROWS) - 1650 / 1275) < 0.01, 'the photo keeps its shape');
  }
});
test('the board and every waiting piece are on the screen, and nothing overlaps', () => {
  for (const [w, h] of screens) for (let waiting = 0; waiting <= 12; waiting++) {
    const plan = layout(w, h, waiting), { board } = plan;
    assert.equal(plan.tray.length, waiting);
    const boxes = [board, ...plan.tray.map(({ x, y, scale }) => {        // x, y: the middle of the piece
      const bw = plan.pieceWidth * (1 + 2 * TAB) * scale, bh = plan.pieceHeight * (1 + 2 * TAB) * scale;
      return { x: x - bw / 2, y: y - bh / 2, width: bw, height: bh };
    })];
    boxes.forEach((a, i) => {
      assert.ok(a.x >= 0 && a.y >= 80 && a.x + a.width <= w + 0.01 && a.y + a.height <= h + 0.01, `${w}x${h}, ${waiting} waiting, box ${i}: ${JSON.stringify(a)}`);
      for (const b of boxes.slice(i + 1)) {
        const apart = a.x + a.width <= b.x + 0.01 || b.x + b.width <= a.x + 0.01 || a.y + a.height <= b.y + 0.01 || b.y + b.height <= a.y + 0.01;
        assert.ok(apart, `${w}x${h}, ${waiting} waiting overlap`);
      }
    });
    for (const { scale } of plan.tray) assert.ok(scale * plan.pieceWidth >= 64, `too small: ${scale * plan.pieceWidth}`);
  }
});
test('a piece fits near its own place only', () => {
  const plan = layout(768, 954, 3);
  for (let piece = 0; piece < 12; piece++) for (let place = 0; place < 12; place++) {
    const { x, y } = home(place, plan);
    assert.equal(fits(piece, x + plan.pieceWidth * 0.25, y - plan.pieceWidth * 0.25, plan), piece === place);
  }
  const { x, y } = home(5, plan);
  assert.equal(fits(5, x + plan.pieceWidth * 0.6, y, plan), false);
});
