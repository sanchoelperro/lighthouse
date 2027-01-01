// ===== The words on top of the scene =====
// These are ordinary page elements from index.html; three.js has nothing to do with them.
import { BOTTLES, COIN_GOAL, puzzleDone, waitingPieces } from './goals.js';

export function createHud() {
  const get = (id) => document.getElementById(id);
  const goals = get('goals'), coins = get('goal-coins'), bottles = get('goal-bottles'), button = get('open-puzzle'), hint = get('hint'), message = get('message'), speed = get('speed');
  let messageLeft = 0, important = false, cheerLeft = 0, lastHint = null;

  // Change the page only when the words really change
  const say = (element, words) => { if (element.textContent !== words) element.textContent = words; };

  return {
    ready() { document.body.classList.remove('loading'); },     // the first picture is up

    whenPuzzleOpens(action) { button.addEventListener('click', () => { button.blur(); action(); }); },
    showGoals(progress) {
      coins.classList.toggle('done', progress.coinsDone);
      say(coins.querySelector('.count'), `${progress.coins}/${COIN_GOAL}`);
      bottles.classList.toggle('done', puzzleDone(progress));
      say(bottles.querySelector('.count'), `${progress.bottles}/${BOTTLES}`);
      const waiting = waitingPieces(progress).length;
      say(button, waiting ? `Puzzle (${waiting})` : 'Puzzle');
      button.classList.toggle('glowing', waiting > 0);
    },
    cheer(seconds) { cheerLeft = seconds; },                   // "Well done!" takes the goal's place for a while

    showHint(words) {
      if (words === lastHint) return;
      lastHint = words;
      hint.classList.toggle('gone', !words);
      if (words) hint.textContent = words;                     // when it fades, keep the old words until it is gone
    },
    // An important message, such as the one from a bottle, is never pushed aside by a small one
    showMessage(words, seconds = 5, matters = false) {
      if (important && messageLeft > 0 && !matters) return;
      important = matters;
      say(message, words);
      messageLeft = seconds;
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
