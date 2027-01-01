// ===== Fingers, mouse and keys =====
// The rest of the game never looks at the screen or keyboard itself. It asks this file:
// is a finger down, and where? Which way are the arrow keys pushing?
const STEER = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1]
};

// Hands holding the iPad rest on its sides. Right at the edge we ignore them. A little further in
// they may steer, but give way as soon as another finger touches the water.
const EDGE = 24, NEAR_EDGE = 60;       // from the left and right sides, in the page's pixels

export function createInput(target = window) {
  const down = new Set();                                   // arrow keys held right now
  const touch = { down: false, across: 0, up: 0, number: 0 };   // across and up go from -1 to 1; number counts touches
  let finger = null;                                        // which finger is steering
  let givesWay = false;                                     // did it start near the edge?

  const place = (event) => {
    touch.across = event.clientX / target.innerWidth * 2 - 1;
    touch.up = 1 - event.clientY / target.innerHeight * 2;
  };
  const letGo = () => { finger = null; touch.down = false; };

  // A "pointer" is a finger, a mouse or a pencil; they all work the same way.
  // Only the first finger steers, so a resting hand or a second finger does no harm.
  // "Primary" means no other finger is down, so if we still remember one, it is a mistake.
  target.addEventListener('pointerdown', (event) => {
    if (finger !== null && (givesWay || event.isPrimary)) letGo();
    if (finger !== null || event.button !== 0 || event.target?.closest?.('button, #puzzle')) return;
    const fromSide = Math.min(event.clientX, target.innerWidth - event.clientX);
    if (event.pointerType !== 'mouse' && fromSide > 0 && fromSide < EDGE) return;
    finger = event.pointerId;
    givesWay = fromSide < NEAR_EDGE;
    touch.down = true;
    touch.number++;
    place(event);
  });
  target.addEventListener('pointermove', (event) => { if (event.pointerId === finger) place(event); });
  for (const type of ['pointerup', 'pointercancel']) {
    target.addEventListener(type, (event) => { if (event.pointerId === finger) letGo(); });
  }

  target.addEventListener('keydown', (event) => {
    if (!STEER[event.code] || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();                                 // no page scrolling
    down.add(event.code);
  });
  target.addEventListener('keyup', (event) => down.delete(event.code));
  // Switching to another app hides the finger or key going up from us, so let go of everything
  for (const type of ['blur', 'visibilitychange']) target.addEventListener(type, () => { down.clear(); letGo(); });

  return {
    touch,
    keys() {
      let x = 0, y = 0;
      for (const code of down) { x += STEER[code][0]; y += STEER[code][1]; }
      return { x: Math.sign(x), y: Math.sign(y) };
    }
  };
}
