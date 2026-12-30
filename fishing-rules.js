// ===== The rules of fishing (no drawing here, just what happens and when) =====
//
//   idle -> flying -> waiting -> bite -> landing -> caught -> idle
//
// One press casts. One press at the bite lands the fish, every time.
// Nothing is ever lost, and the bite waits for as long as the player likes.

// ----- Numbers to play with -----
export const FISH = [             // chance: out of 1. kg: lightest and heaviest.
  { kind: 'mackerel', name: 'Atlantic mackerel', chance: 0.55, kg: [0.3, 1] },
  { kind: 'pollock', name: 'Pollock', chance: 0.3, kg: [1, 5] },
  { kind: 'bass', name: 'Striped bass', chance: 0.15, kg: [4, 15] }
];
export const FLIGHT = 0.8;        // seconds the float is in the air
const WAIT = [3, 6];              // seconds before a bite, shortest and longest
export const LANDING = 2;         // seconds to bring the fish in
const TAP_PAUSE = 0.5;            // presses this soon after the last change are a double tap, so ignore them

const between = ([least, most], random) => least + (most - least) * random();

export function pickFish(random) {
  let roll = random();
  const facts = FISH.find((f) => (roll -= f.chance) < 0) ?? FISH.at(-1);
  const kg = between(facts.kg, random);
  return { kind: facts.kind, name: facts.name, kg, cm: 45 * Math.cbrt(kg) };
}

export function createFishing() {
  // timer: seconds left in this phase. steering: was the player already steering a moment ago?
  return { phase: 'idle', timer: 0, fish: null, steering: false };
}

export const buttonWords = (phase) => ({
  idle: 'Fish', flying: 'Waiting…', waiting: 'Waiting…', bite: 'Pull it in!', landing: 'Pulling…', caught: 'Let it go'
})[phase];

// One small step in time. Returns a list of what just happened.
// touched: did a finger land on the water just now?
export function stepFishing(fishing, { pressed, steering, touched = false }, dt, random) {
  const go = (phase, seconds, event) => {
    fishing.phase = phase;
    fishing.timer = seconds;
    return event ? [event] : [];
  };
  const startedSteering = touched || (steering && !fishing.steering);
  fishing.steering = steering;
  fishing.timer -= dt;
  const timeUp = fishing.timer <= 0;

  switch (fishing.phase) {
    case 'idle':
      return pressed && timeUp ? go('flying', FLIGHT, 'cast') : [];

    case 'flying':
      if (steering) return go('idle', 0, 'broughtIn');
      return timeUp ? go('waiting', between(WAIT, random)) : [];

    case 'waiting':
      if (steering) return go('idle', 0, 'broughtIn');
      return timeUp ? go('bite', 0, 'bite') : [];

    case 'bite':
      if (steering) return go('idle', 0, 'broughtIn');
      if (!pressed) return [];
      fishing.fish = pickFish(random);
      return go('landing', LANDING, 'hooked');

    case 'landing':
      return timeUp ? go('caught', TAP_PAUSE, 'caught') : [];

    case 'caught':
      return timeUp && (pressed || startedSteering) ? go('idle', TAP_PAUSE, 'released') : [];
  }
  return [];
}
