import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FOV, cameraPose, followAngle } from '../camera-rules.js';
import { BAND, TOWER, toXZ } from '../water-band.js';

const minus = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => a.map((v) => v / Math.hypot(...a));

// Where a point lands in the picture: -1 to 1 across and up. Outside that is out of view.
function inPicture(pose, point, shape) {
  const forward = unit(minus(pose.target, pose.position));
  const right = unit(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  const to = minus(point, pose.position);
  const scale = Math.tan(FOV * Math.PI / 360) * dot(to, forward);
  return { across: dot(to, right) / (scale * shape), up: dot(to, up) / scale };
}
const places = [];
for (const radius of [40, 55, 70]) {
  for (let i = 0; i < 5; i++) places.push({ radius, angle: BAND.minAngle + (BAND.maxAngle - BAND.minAngle) * i / 4 });
}
// An iPad held upright and on its side, in Safari and full screen from the Home Screen
const shapes = [768 / 954, 768 / 1024, 1024 / 698, 1024 / 768];

const onWater = (place, further, sideways = 0) => {
  const { x, z } = toXZ({ ...place, radius: place.radius + further });
  return [x + sideways * Math.cos(place.angle), 0, z - sideways * Math.sin(place.angle)];
};
const everywhere = (check) => {
  for (const place of places) for (const shape of shapes) {
    check(place, shape, (point) => inPicture(cameraPose(place), point, shape));
  }
};

test('the whole boat is in the picture', () => {
  everywhere((place, shape, see) => {
    for (const further of [-3.6, 3.6]) {
      const { across, up } = see(onWater(place, further));
      assert.ok(Math.abs(across) < 0.95 && Math.abs(up) < 0.95);
    }
  });
});
test('the tower tip is at least 10% of the picture below the top edge', () => {
  everywhere((place, shape, see) => assert.ok(see([TOWER.x, 20.7, TOWER.z]).up < 0.8));
});
test('there is water to touch around the boat', () => {
  everywhere((place, shape, see) => {
    const side = shape > 1 ? 18 : 12;
    for (const sideways of [-side, side]) assert.ok(Math.abs(see(onWater(place, 0, sideways)).across) <= 1, `side ${shape}`);
    assert.ok(see(onWater(place, 8)).up >= -1, 'behind');
  });
});
test('the tower is centered left to right', () => {
  for (const place of places) for (const shape of shapes) {
    assert.ok(Math.abs(inPicture(cameraPose(place), [TOWER.x, 10, TOWER.z], shape).across) < 0.02);
  }
});
test('nothing hides the lantern', () => {
  for (const place of places) {
    const [x, y, z] = cameraPose(place).position;
    const away = Math.hypot(x - TOWER.x, z - TOWER.z);
    for (let d = 3; d <= 22; d++) assert.ok(18.25 + (y - 18.25) * d / away > 12);
  }
});
test('followAngle closes the gap smoothly and never overshoots', () => {
  let angle = 0, step = Infinity;
  for (let i = 0; i < 300; i++) {
    const next = followAngle(angle, 1, 1 / 60);
    assert.ok(next > angle && next <= 1 && next - angle <= step);
    step = next - angle; angle = next;
  }
  assert.ok(angle > 0.99);
  assert.ok(followAngle(0, 1, 100) <= 1);
});
