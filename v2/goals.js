// ===== The two goals: collect the coins, and finish the puzzle =====
import { LIGHTHOUSE } from './portland-head.js';

// ----- Numbers to play with -----
export const COIN_GOAL = LIGHTHOUSE.coinGoal;
const REPAIRS = 3;                    // coins lost when the boat bumps into a trap
const FIRST_BOTTLE = 10, NEXT_BOTTLE = 25;    // coins to pick up before the first bottle, and between the others
export const BOTTLES = LIGHTHOUSE.arrival.length;

// coins: what the player has now. collected: every coin ever picked up, which never goes down.
// bottles: how many were opened. placed: the numbers of the pieces on the board.
// round: how many times the puzzle was started again. celebrated: has the finish been shown?
export function createProgress() {
  return {
    lighthouse: LIGHTHOUSE.id, coins: 0, collected: 0, bumps: 0, coinsDone: false,
    bottles: 0, placed: [], round: 0, celebrated: false
  };
}

// Pick up one coin. Says true when that was the one that reached the goal.
export function collect(progress) {
  progress.collected++;
  if (progress.coinsDone) return false;
  progress.coins++;
  progress.coinsDone = progress.coins >= COIN_GOAL;
  return progress.coinsDone;
}

// Pay for repairs. Says how many coins it really cost: none once the goal is reached.
export function bump(progress) {
  const lost = progress.coinsDone ? 0 : Math.min(REPAIRS, progress.coins);
  progress.bumps++;
  progress.coins -= lost;
  return lost;
}
export const bumpWords = (lost) => (lost ? `Bump! ${lost} ${lost === 1 ? 'coin' : 'coins'} for repairs.` : 'Bump! No harm done.');

// ----- Bottles and puzzle pieces -----
// How many bottles should have turned up by now. Coins lost in bumps don't count against it.
export const bottlesDue = (collected) =>
  (collected < FIRST_BOTTLE ? 0 : Math.min(BOTTLES, 1 + Math.floor((collected - FIRST_BOTTLE) / NEXT_BOTTLE)));

export function openBottle(progress) {
  if (progress.bottles >= BOTTLES) return null;
  const n = progress.bottles++;
  return { message: LIGHTHOUSE.messages[n], piece: LIGHTHOUSE.arrival[n] };
}
// Worked out from the two lists each time, so a piece can never go missing
export const waitingPieces = (progress) =>
  LIGHTHOUSE.arrival.slice(0, progress.bottles).filter((piece) => !progress.placed.includes(piece));

// Put a piece on the board. Says true when it was the last one.
export function placePiece(progress, piece) {
  if (!waitingPieces(progress).includes(piece)) return false;
  progress.placed.push(piece);
  return puzzleDone(progress);
}
export const puzzleDone = (progress) => progress.placed.length === BOTTLES;
export const isFinished = (progress) => progress.coinsDone && puzzleDone(progress);

export function startAgain(progress) {
  Object.assign(progress, createProgress(), { round: progress.round + 1 });
}

// A few words of help, each gone once it isn't needed
export function hintFor(progress, { steered, trapNear, bottleAfloat = false }) {
  if (!steered) return 'Touch the water to steer';
  if (!progress.collected) return 'Sail to the gold coins';
  if (!progress.placed.length && progress.bottles) return 'Press Puzzle to place your piece';
  if (trapNear && !progress.bumps) return 'Steer around the lobster traps';
  if (bottleAfloat && !progress.bottles) return 'A bottle! Follow the golden arrow';
  return null;
}
