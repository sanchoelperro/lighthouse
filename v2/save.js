// ===== Remembering everything between visits =====
// The browser keeps a little notebook for each page, called localStorage. It can be missing, full
// or damaged, so nothing here is ever allowed to fail out loud: the game just carries on.
import { BOTTLES, COIN_GOAL, createProgress } from './goals.js';
import { LIGHTHOUSE } from './portland-head.js';

export const NAME = `lighthouse-${LIGHTHOUSE.id}`;       // each lighthouse gets its own page in the notebook

export function save(getStorage, progress) {
  try {
    getStorage().setItem(NAME, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

function read(getStorage) {
  try {
    const saved = JSON.parse(getStorage().getItem(NAME));
    return saved && typeof saved === 'object' ? repair(saved) : null;
  } catch {
    return null;                      // nothing there, or nothing we can read
  }
}

// Keep each part that makes sense, even if another part does not
function repair(saved) {
  const progress = createProgress();
  for (const name of ['coins', 'collected', 'bumps', 'bottles', 'round']) {
    if (Number.isInteger(saved[name]) && saved[name] >= 0) progress[name] = saved[name];
  }
  progress.coinsDone = saved.coinsDone === true || progress.coins >= COIN_GOAL;
  if (progress.coinsDone) progress.coins = COIN_GOAL;
  progress.collected = Math.max(progress.collected, progress.coins);
  // Every piece on the board must have come from a bottle
  const { arrival } = LIGHTHOUSE;
  if (Array.isArray(saved.placed)) progress.placed = [...new Set(saved.placed)].filter((piece) => arrival.includes(piece));
  progress.bottles = Math.min(BOTTLES, Math.max(progress.bottles, ...progress.placed.map((piece) => arrival.indexOf(piece) + 1)));
  progress.celebrated = saved.celebrated === true;
  return progress;
}

export const load = (getStorage) => read(getStorage) ?? createProgress();

// The game may be open in two tabs. Before writing, take in whatever the other one saved,
// so that an old tab can never wipe out something found in a newer one.
export function catchUp(getStorage, progress) {
  const saved = read(getStorage);
  if (!saved) return;
  // Somebody pressed "Start again": the later round is the real one
  if (saved.round !== progress.round) {
    if (saved.round > progress.round) Object.assign(progress, saved);
    return;
  }
  // Coins can go down, so follow the tab where more were ever picked up, and then the one with more bumps
  const further = saved.collected - progress.collected || saved.bumps - progress.bumps;
  const { coins, collected, bumps, coinsDone } = further > 0 ? saved : progress;
  Object.assign(progress, {
    coins, collected, bumps, coinsDone,
    bottles: Math.max(progress.bottles, saved.bottles),
    placed: [...new Set([...progress.placed, ...saved.placed])],
    celebrated: progress.celebrated || saved.celebrated
  });
}
