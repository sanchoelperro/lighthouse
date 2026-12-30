// ===== The words and pictures on top of the scene =====
// These are ordinary page elements from index.html; three.js has nothing to do with them.
import { TREASURES } from './treasures.js';

const svg = (picture) => `<svg viewBox="0 0 64 64" aria-hidden="true">${picture}</svg>`;

export function createHud() {
  const get = (id) => document.getElementById(id);
  const goals = get('goals'), hint = get('hint'), message = get('message'), speed = get('speed');
  const fishButton = get('fish');
  const shelf = get('shelf'), places = get('places'), totals = get('totals'), open = get('open-shelf'), close = get('close-shelf');
  let messageLeft = 0, cheerLeft = 0, lastHint = null;

  // Change the page only when the words really change
  const say = (element, words) => { if (element.textContent !== words) element.textContent = words; };

  close.addEventListener('click', () => { shelf.hidden = true; open.focus({ preventScroll: true }); open.blur(); });
  addEventListener('keydown', (event) => { if (event.key === 'Escape' && !shelf.hidden) close.click(); });

  // The fish button. The space bar presses it too, for playing on a computer.
  let fishPresses = 0;
  fishButton.addEventListener('click', () => { fishPresses++; fishButton.blur(); });
  addEventListener('keydown', (event) => {
    if (event.code !== 'Space' || event.repeat || !shelf.hidden || event.target?.closest?.('button')) return;
    event.preventDefault();
    fishPresses++;
  });

  return {
    ready() { document.body.classList.remove('loading'); },     // the first picture is up
    fishPressed() {                            // was it pressed since we last asked?
      const pressed = fishPresses > 0;
      fishPresses = 0;
      return pressed;
    },
    showFishButton(words, glowing, resting) {
      say(fishButton, words);
      fishButton.classList.toggle('glowing', glowing);
      fishButton.classList.toggle('resting', resting);
    },
    get shelfIsOpen() { return !shelf.hidden; },
    whenShelfOpens(action) { open.addEventListener('click', action); },

    showList(list) {
      for (const [name, [have, need]] of Object.entries(list)) {
        const line = get(`goal-${name}`);
        line.hidden = need === 0;
        line.classList.toggle('done', have >= need);
        say(line.querySelector('.count'), `${have}/${need}`);
      }
    },
    cheer(seconds) { cheerLeft = seconds; },                   // "Well done!" takes the list's place for a while

    showHint(words) {
      if (words === lastHint) return;
      lastHint = words;
      hint.classList.toggle('gone', !words);
      if (words) hint.textContent = words;                     // when it fades, keep the old words until it is gone
    },
    showMessage(words, picture = '', seconds = 5) {
      message.innerHTML = picture && svg(picture);             // our own drawings, never anything typed in
      message.append(Object.assign(document.createElement('span'), { textContent: words }));
      messageLeft = seconds;                                   // Infinity stays until hideMessage
    },
    hideMessage(words) { if (message.textContent === words) messageLeft = 0; },   // unless something newer is showing

    showShelf(progress) {
      places.innerHTML = TREASURES.map(({ id, name, picture }) => {
        const found = progress.treasures.includes(id);
        return `<li class="${found ? 'found' : ''}">${svg(picture)}<span>${found ? name : 'Not found yet'}</span></li>`;
      }).join('');
      const some = (n, one, many) => `${n} ${n === 1 ? one : many}`;
      totals.textContent = [some(progress.coins, 'coin', 'coins'), some(progress.lobsters, 'lobster', 'lobsters'),
        some(progress.fish, 'fish', 'fish'),
        some(progress.lists, 'list finished', 'lists finished')].join('  ·  ');
      shelf.hidden = false;
      close.focus({ preventScroll: true });
    },

    update(dt) {
      messageLeft = Math.max(0, messageLeft - dt);
      cheerLeft = Math.max(0, cheerLeft - dt);
      message.classList.toggle('gone', messageLeft === 0);
      hint.classList.toggle('waiting', messageLeft > 0);       // one thing to read at a time
      goals.classList.toggle('cheering', cheerLeft > 0);
    },
    showSpeed(words) {                         // only for testing
      speed.hidden = false;
      say(speed, words);
    }
  };
}
