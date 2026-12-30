// ===== Goals: the short list, the totals, and the treasures found so far =====
import { TREASURES } from './treasures.js';

const FULL_SHELF_COINS = 10;          // what a chest holds once all twelve treasures are found

const roll = (low, high, random) => low + Math.floor(random() * (high - low + 1));

// Each line of a list is [how many so far, how many it asks for]
export function newList(listsFinished, random) {
  if (listsFinished === 0) return { coins: [0, 5], lobsters: [0, 1], treasure: [0, 0] };     // an easy start
  return { coins: [0, roll(8, 12, random)], lobsters: [0, roll(2, 3, random)], treasure: [0, 1] };
}
export const isFinished = (list) => Object.values(list).every(([have, need]) => have >= need);

export function createProgress(random) {
  return { coins: 0, lobsters: 0, fish: 0, lists: 0, treasures: [], list: newList(0, random) };
}

// Write down something the player just found. Says which treasure it was, if any,
// how many coins a chest held instead, and whether that finished the list.
export function record(progress, { kind, count }, random) {
  let treasure = null, bonus = 0;
  const line = { coin: 'coins', lobsters: 'lobsters', chest: 'treasure' }[kind];
  const tick = (name, many) => {
    const entry = progress.list[name];
    entry[0] = Math.min(entry[1], entry[0] + many);
  };
  tick(line, count);
  if (kind === 'coin') progress.coins += count;
  if (kind === 'lobsters') progress.lobsters += count;
  if (kind === 'chest') {
    const missing = TREASURES.filter(({ id }) => !progress.treasures.includes(id));
    if (missing.length) {
      treasure = missing[roll(0, missing.length - 1, random)];
      progress.treasures.push(treasure.id);
    } else {
      bonus = FULL_SHELF_COINS;
      progress.coins += bonus;
      tick('coins', bonus);
    }
  }
  // The next list starts at once, so closing the game during the fireworks loses nothing
  const finished = isFinished(progress.list);
  if (finished) {
    progress.lists++;
    progress.list = newList(progress.lists, random);
  }
  return { treasure, bonus, finished };
}

// Fish are an extra: they count in the totals, but no list ever asks for them
export function countFish(progress) {
  progress.fish++;
}

// A few words of help, each gone for good once the player has done it
export function hintFor(progress, hasSailed) {
  if (!hasSailed) return 'Touch the water to sail there';
  if (!progress.coins) return 'Sail to the gold coins';
  if (!progress.lobsters) return 'Sail to a striped buoy to find lobsters';
  if (!progress.treasures.length && progress.list.treasure[1]) return 'Somewhere out there is a treasure chest';
  return null;
}
