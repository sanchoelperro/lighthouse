// ===== When the picture is lost =====
// An iPad short of memory can take the picture away from a page while it is in the background.
// It usually hands it back. If not, opening the page afresh fixes it, and everything is already saved.
const PATIENCE = 2;               // seconds to wait for it to come back by itself
const TOO_SOON = 120;             // reloading again this soon would not help, so explain instead

export function whatToDo({ lostFor, sinceReload }) {
  if (lostFor < PATIENCE) return 'wait';
  return sinceReload < TOO_SOON ? 'explain' : 'reload';
}
