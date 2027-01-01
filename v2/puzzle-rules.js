// ===== The puzzle board: where everything goes, and when a piece fits (no drawing here) =====

// ----- Numbers to play with -----
export const COLUMNS = 4, ROWS = 3;
export const TAB = 0.25;              // room around each piece for its knobs, as part of a piece
const SHAPE = 1440 / 1110;            // the finished picture's width divided by its height
const TOP = 88;                       // kept free for the title and the button
const GAP = 16;
const TRAY = { beside: 232, below: 200 };     // the least room for pieces that are waiting
const BIGGEST = 0.85;                 // waiting pieces are drawn at most this size, so the board stands out
const SNAP = 0.45;                    // let go this near its place, in piece widths, and it snaps in

// Share out the screen: the board, and a tray beside or below it.
// Every x and y for a piece is the middle of that piece.
export function layout(width, height, waiting) {
  const beside = width > height;
  const roomWide = width - 2 * GAP - (beside ? TRAY.beside + GAP : 0);
  const roomHigh = height - TOP - GAP - (beside ? 0 : TRAY.below + GAP);
  const boardWidth = Math.min(roomWide, roomHigh * SHAPE), boardHeight = boardWidth / SHAPE;
  const pieceWidth = boardWidth / COLUMNS, pieceHeight = boardHeight / ROWS;
  const board = { x: beside ? GAP : (width - boardWidth) / 2, y: TOP, width: boardWidth, height: boardHeight };
  const space = beside
    ? { x: board.x + boardWidth + GAP, y: TOP, width: width - boardWidth - 3 * GAP, height: height - TOP - GAP }
    : { x: GAP, y: TOP + boardHeight + GAP, width: width - 2 * GAP, height: height - TOP - boardHeight - 2 * GAP };

  // Try every number of columns in the tray, and keep the one with the biggest pieces
  const wide = pieceWidth * (1 + 2 * TAB), high = pieceHeight * (1 + 2 * TAB);
  let best = { scale: 0, columns: 1, rows: 1 };
  for (let columns = 1; columns <= waiting; columns++) {
    const rows = Math.ceil(waiting / columns);
    const scale = Math.min(BIGGEST, space.width / columns / wide, space.height / rows / high);
    if (scale > best.scale) best = { scale, columns, rows };
  }
  const tray = Array.from({ length: waiting }, (_, i) => ({
    x: space.x + (i % best.columns + 0.5) * space.width / best.columns,
    y: space.y + (Math.floor(i / best.columns) + 0.5) * space.height / best.rows,
    scale: best.scale
  }));
  return { board, pieceWidth, pieceHeight, space, tray };
}

// Where a piece belongs on the board
export const home = (piece, { board, pieceWidth, pieceHeight }) => ({
  x: board.x + (piece % COLUMNS + 0.5) * pieceWidth,
  y: board.y + (Math.floor(piece / COLUMNS) + 0.5) * pieceHeight
});

export function fits(piece, x, y, plan) {
  const place = home(piece, plan);
  return Math.hypot(x - place.x, y - place.y) < SNAP * plan.pieceWidth;
}
