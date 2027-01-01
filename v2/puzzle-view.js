// ===== The puzzle board on screen =====
// Ordinary page elements, moved with CSS. puzzle-rules.js decides where things go and what fits.
import { LIGHTHOUSE } from './portland-head.js';
import { BOTTLES, waitingPieces, puzzleDone, isFinished } from './goals.js';
import { COLUMNS, ROWS, TAB, layout, home, fits } from './puzzle-rules.js';

const ADMIRE = 1600;                  // how long to look at the finished picture before the dolphins, in milliseconds

// onPlace(piece): a piece snapped in. onClose(justDone): back to the boat. onStartAgain(): a new puzzle, please.
export function createPuzzleView({ onPlace, onClose, onStartAgain }) {
  const get = (id) => document.getElementById(id);
  const whole = get('puzzle'), table = get('table'), guide = get('guide'), side = get('puzzle-side');
  const note = get('puzzle-note'), again = get('start-again'), sure = get('sure');
  get('credit').textContent = LIGHTHOUSE.credit;
  const picture = new Image();
  // The pieces get their picture once it has really arrived. If the connection was away, try again.
  picture.onload = () => {
    for (const { element, ghost } of pieces) element.style.backgroundImage = ghost.style.backgroundImage = `url(${LIGHTHOUSE.sheet})`;
  };
  picture.onerror = () => setTimeout(fetchPicture, 3000);
  const fetchPicture = () => { if (!picture.complete || !picture.naturalWidth) picture.src = LIGHTHOUSE.sheet; };
  let progress = null, plan = null, held = null, justDone = false, closing = null;

  // One piece is a window onto its own spot of the sheet
  function makePiece(piece, parent) {
    const element = document.createElement('div'), spot = LIGHTHOUSE.onSheet.indexOf(piece);
    element.className = 'piece';
    element.style.backgroundSize = `${COLUMNS * 100}% ${ROWS * 100}%`;
    element.style.backgroundPosition = `${spot % COLUMNS / (COLUMNS - 1) * 100}% ${Math.floor(spot / COLUMNS) / (ROWS - 1) * 100}%`;
    parent.append(element);
    return element;
  }
  const pieces = LIGHTHOUSE.onSheet.map((_, piece) => ({ piece, element: makePiece(piece, table), ghost: makePiece(piece, guide) }));
  fetchPicture();

  function put(element, x, y, scale = 1) {
    const wide = plan.pieceWidth * (1 + 2 * TAB), high = plan.pieceHeight * (1 + 2 * TAB);
    element.style.width = `${wide}px`;
    element.style.height = `${high}px`;
    element.style.transform = `translate(${x - wide / 2}px, ${y - high / 2}px) scale(${scale})`;
  }

  // Put everything in its place. Called when something changes, and when the iPad is turned.
  function arrange() {
    const waiting = waitingPieces(progress), done = puzzleDone(progress);
    plan = layout(table.clientWidth, table.clientHeight, waiting.length);
    for (const { piece, element, ghost } of pieces) {
      const place = home(piece, plan), placed = progress.placed.includes(piece), n = waiting.indexOf(piece);
      put(ghost, place.x, place.y);
      element.hidden = !placed && n < 0;
      element.classList.toggle('placed', placed);
      if (placed) put(element, place.x, place.y);
      else if (n >= 0 && held?.piece !== piece) put(element, plan.tray[n].x, plan.tray[n].y, plan.tray[n].scale);
    }
    const box = (element, { x, y, width, height }) => Object.assign(element.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
    box(get('board'), plan.board);
    box(side, plan.space);
    whole.classList.toggle('done', done);

    side.hidden = waiting.length > 0;
    get('puzzle-title').textContent = done ? LIGHTHOUSE.name : waiting.length && !progress.placed.length ? 'Drag it into place' : 'Puzzle';
    const left = BOTTLES - progress.bottles;
    note.textContent = !done ? `${progress.bottles ? 'Well done! ' : ''}${left === 1 ? 'One more bottle is' : `${left} more bottles are`} out there, each with a piece inside.`
      : isFinished(progress) ? (progress.round ? `Finished ${progress.round + 1} times!` : 'You finished it!')
        : 'The puzzle is finished! Now collect all the coins.';
    get('credit').hidden = !done;
    again.hidden = !isFinished(progress) || !sure.hidden;
  }

  // ----- Dragging, one piece at a time -----
  const middle = (event) => {
    const { left, top } = table.getBoundingClientRect();
    return [Math.max(0, Math.min(table.clientWidth, event.clientX - left)), Math.max(0, Math.min(table.clientHeight, event.clientY - top))];
  };
  for (const { piece, element } of pieces) {
    element.addEventListener('pointerdown', (event) => {
      if (held && !event.isPrimary) return;
      if (event.button !== 0 || progress.placed.includes(piece)) return;
      if (held) letGo();
      held = { piece, element, finger: event.pointerId };
      element.setPointerCapture(event.pointerId);
      element.classList.add('held');
      put(element, ...middle(event));
    });
    element.addEventListener('pointermove', (event) => {
      if (held?.piece === piece && held.finger === event.pointerId) put(element, ...middle(event));
    });
    element.addEventListener('pointerup', (event) => {
      if (held?.piece !== piece || held.finger !== event.pointerId) return;
      const fitted = fits(piece, ...middle(event), plan);
      letGo(fitted);
    });
    for (const type of ['pointercancel', 'lostpointercapture']) {
      element.addEventListener(type, (event) => { if (held?.piece === piece && held.finger === event.pointerId) letGo(); });
    }
  }
  function letGo(fitted = false) {
    const { piece, element } = held;
    held = null;
    element.classList.remove('held');
    if (fitted && onPlace(piece)) {
      justDone = true;
      closing = setTimeout(close, ADMIRE);
    }
    if (fitted) {
      element.classList.add('snapped');
      setTimeout(() => element.classList.remove('snapped'), 700);
    }
    arrange();                        // into its place, or sliding back to where it waited
  }

  // ----- Opening and closing -----
  function open(now) {
    progress = now;
    sure.hidden = true;
    whole.hidden = false;
    arrange();
  }
  function close() {
    if (whole.hidden) return;
    clearTimeout(closing);
    if (held) letGo();
    whole.hidden = true;
    const done = justDone;
    justDone = false;
    onClose(done);
  }
  get('close-puzzle').addEventListener('click', close);
  addEventListener('keydown', (event) => { if (event.key === 'Escape') close(); });
  again.addEventListener('click', () => { sure.hidden = false; arrange(); });
  get('keep-it').addEventListener('click', () => { sure.hidden = true; arrange(); });
  get('yes-again').addEventListener('click', () => { onStartAgain(); close(); });
  new ResizeObserver(() => { if (!whole.hidden) arrange(); }).observe(table);

  return { open, get isOpen() { return !whole.hidden; }, refresh() { if (!whole.hidden && !held) arrange(); } };
}
