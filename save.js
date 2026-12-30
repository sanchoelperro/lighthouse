// ===== Remembering everything between visits =====
// The browser keeps a little notebook for each page, called localStorage. It can be missing, full
// or damaged, so nothing here is ever allowed to fail out loud: the game just carries on.
import { createProgress, newList, isFinished } from './goals.js';
import { TREASURES } from './treasures.js';

const NAME = 'lighthouse';

export function save(getStorage, progress) {
  try {
    getStorage().setItem(NAME, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

const isCount = (n) => Number.isInteger(n) && n >= 0;

function read(getStorage) {
  try {
    const saved = JSON.parse(getStorage().getItem(NAME));
    return saved && typeof saved === 'object' ? saved : null;
  } catch {
    return null;                      // nothing there, or nothing we can read
  }
}

// Keep each part that makes sense, even if another part does not
function repair(saved, random) {
  const progress = createProgress(random);
  for (const name of ['coins', 'lobsters', 'fish', 'lists']) if (isCount(saved[name])) progress[name] = saved[name];
  if (Array.isArray(saved.treasures)) {
    const real = TREASURES.map(({ id }) => id);
    progress.treasures = [...new Set(saved.treasures)].filter((id) => real.includes(id));
  }
  progress.list = newList(progress.lists, random);
  const lines = Object.keys(progress.list).map((name) => [name, saved.list?.[name]]);
  const readable = lines.every(([, line]) => Array.isArray(line) && line.length === 2
    && line.every(isCount) && line[0] <= line[1] && line[1] <= 12);
  if (readable && !isFinished(Object.fromEntries(lines))) progress.list = Object.fromEntries(lines);
  return progress;
}

export function load(getStorage, random) {
  const saved = read(getStorage);
  return saved ? repair(saved, random) : createProgress(random);
}

// The game may be open in two tabs. Before writing, take in whatever the other one saved,
// so that an old tab can never wipe out something found in a newer one.
export function catchUp(getStorage, progress, random) {
  const raw = read(getStorage);
  if (!raw) return;
  const saved = repair(raw, random);
  const done = (list) => Object.values(list).reduce((sum, [have]) => sum + have, 0);
  if (saved.lists > progress.lists || (saved.lists === progress.lists && done(saved.list) > done(progress.list))) {
    progress.list = saved.list;
  }
  for (const name of ['coins', 'lobsters', 'fish', 'lists']) progress[name] = Math.max(progress[name], saved[name]);
  progress.treasures = [...new Set([...progress.treasures, ...saved.treasures])];
}
