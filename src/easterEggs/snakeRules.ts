/*
 * First-person snake: rules, kept free of React so scripts/check-snake.ts can
 * test them. The field is SIZE × SIZE cells with a wall all round; x grows to
 * the east, y to the south. The snake only ever turns left or right relative
 * to where it is heading, one quarter turn per step.
 *
 * Besides the professor (the food) the field holds at most one item at a time.
 * A deadline extension cuts the tail short; coffee speeds the snake up and
 * doubles what a catch is worth; a nap slows it down; a bug (only once the
 * game is under way) swaps left and right. Timed effects last a number of
 * steps, one at a time: a new one replaces the old.
 *
 * Whenever the professor is missing (no room when he was caught, or his cell
 * taken by an item) he comes back on the next free cell. A snake that fills
 * the whole field has won.
 */

export const SIZE = 16;

export type Cell = [number, number];

/** 0 east, 1 south, 2 west, 3 north. A right turn adds 1. */
export type Dir = 0 | 1 | 2 | 3;

export const STEP: Record<Dir, Cell> = {
  0: [1, 0],
  1: [0, 1],
  2: [-1, 0],
  3: [0, -1],
};

export type ItemKind = "deadline" | "coffee" | "nap" | "bug";

export interface Item {
  kind: ItemKind;
  at: Cell;
  /** Steps left before it goes away untaken. */
  ttl: number;
}

export type EffectKind = Exclude<ItemKind, "deadline">;

export interface Effect {
  kind: EffectKind;
  left: number;
}

/** How many steps each timed effect lasts. */
export const LASTS: Record<EffectKind, number> = { coffee: 16, nap: 12, bug: 10 };
/** How much the effect stretches (or shrinks) each step. */
const PACE: Record<EffectKind, number> = { coffee: 0.6, nap: 1.8, bug: 1 };
/** An item turns up every this many steps, when none is on the field. */
export const SPAWN_EVERY = 24;
/** An untaken item stays this many steps. */
export const ITEM_TTL = 40;
/** The bug only turns up after this many catches. */
export const BUG_FROM = 5;
/** A deadline extension cuts this many segments, never below MIN_LENGTH. */
export const CUT = 3;
export const MIN_LENGTH = 3;
/** Cells inside the walls: a snake this long fills the field. */
export const FIELD = (SIZE - 2) ** 2;

export interface Snake {
  /** Head first. */
  body: Cell[];
  dir: Dir;
  food: Cell | null;
  /** Times the professor was caught. */
  eaten: number;
  /** Points: one a catch, two under coffee. */
  score: number;
  alive: boolean;
  /** The snake fills the field: the game is over, and won. */
  won: boolean;
  item: Item | null;
  effect: Effect | null;
  steps: number;
}

export const isWall = ([x, y]: Cell) =>
  x <= 0 || y <= 0 || x >= SIZE - 1 || y >= SIZE - 1;

const same = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1];

export const turn = (dir: Dir, by: -1 | 1) => ((dir + by + 4) % 4) as Dir;

/** A random free cell, or null when there is none. */
export function freeCell(taken: Cell[], random: () => number): Cell | null {
  const free: Cell[] = [];
  for (let y = 1; y < SIZE - 1; y++) {
    for (let x = 1; x < SIZE - 1; x++) {
      if (!taken.some((cell) => cell[0] === x && cell[1] === y)) free.push([x, y]);
    }
  }
  return free.length ? free[Math.floor(random() * free.length)] : null;
}

/** Which items can turn up after this many catches. */
export const itemPool = (eaten: number): ItemKind[] =>
  eaten >= BUG_FROM
    ? ["deadline", "coffee", "nap", "bug"]
    : ["deadline", "coffee", "nap"];

export function start(random: () => number): Snake {
  const body: Cell[] = [
    [5, 8],
    [4, 8],
    [3, 8],
  ];
  return {
    body,
    dir: 0,
    food: freeCell(body, random),
    eaten: 0,
    score: 0,
    alive: true,
    won: false,
    item: null,
    effect: null,
    steps: 0,
  };
}

/** One step forward in `dir`: eat, pick up, grow, or crash. */
export function step(snake: Snake, dir: Dir, random: () => number): Snake {
  if (!snake.alive || snake.won) return snake;
  const [hx, hy] = snake.body[0];
  const head: Cell = [hx + STEP[dir][0], hy + STEP[dir][1]];
  const eats = snake.food !== null && same(head, snake.food);
  // The tail moves out of the way this step unless the snake grows.
  const stays = eats ? snake.body : snake.body.slice(0, -1);
  if (isWall(head) || stays.some((part) => same(part, head))) {
    return { ...snake, dir, alive: false };
  }
  let body = [head, ...stays];
  let effect =
    snake.effect && snake.effect.left > 1
      ? { ...snake.effect, left: snake.effect.left - 1 }
      : null;
  let item =
    snake.item && snake.item.ttl > 1
      ? { ...snake.item, ttl: snake.item.ttl - 1 }
      : null;

  if (snake.item && same(head, snake.item.at)) {
    const kind = snake.item.kind;
    if (kind === "deadline")
      body = body.slice(0, Math.max(MIN_LENGTH, body.length - CUT));
    else effect = { kind, left: LASTS[kind] };
    item = null;
  }

  const score = snake.score + (eats ? (snake.effect?.kind === "coffee" ? 2 : 1) : 0);
  const eaten = snake.eaten + (eats ? 1 : 0);
  const food =
    eats || !snake.food
      ? freeCell(item ? [...body, item.at] : body, random)
      : snake.food;
  const steps = snake.steps + 1;

  if (!item && steps % SPAWN_EVERY === 0) {
    const pool = itemPool(eaten);
    const kind = pool[Math.floor(random() * pool.length)];
    const at = freeCell(food ? [...body, food] : body, random);
    if (at) item = { kind, at, ttl: ITEM_TTL };
  }

  const won = body.length >= FIELD;
  return { body, dir, food, eaten, score, alive: true, won, item, effect, steps };
}

/**
 * Milliseconds per step: a little quicker with every catch, never under 200.
 * Coffee and naps change the pace while they last.
 */
export const stepMs = (eaten: number, effect: Effect | null = null) =>
  Math.max(200, 520 - eaten * 10) * (effect ? PACE[effect.kind] : 1);
