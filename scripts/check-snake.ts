/*
 * Self-check for the first-person snake rules (src/easterEggs/snakeRules.ts).
 * Run: bun run check:snake
 */
import assert from "node:assert/strict";
import {
  BUG_FROM,
  FIELD,
  ITEM_TTL,
  MIN_LENGTH,
  SIZE,
  SPAWN_EVERY,
  type Snake,
  freeCell,
  isWall,
  itemPool,
  start,
  step,
  stepMs,
  turn,
} from "../src/easterEggs/snakeRules";

const zero = () => 0;

// Turning: four rights or four lefts come back; right from east is south.
assert.equal(turn(0, 1), 1);
assert.equal(turn(0, -1), 3);
assert.equal(turn(turn(turn(turn(2, 1), 1), 1), 1), 2);

// The start sits inside the walls and the food is not on the snake.
const first = start(zero);
assert.ok(first.body.every((cell) => !isWall(cell)));
assert.ok(
  first.food &&
    !first.body.some((c) => c[0] === first.food![0] && c[1] === first.food![1]),
);

// A plain step moves the head and drops the tail.
const moved = step({ ...first, food: [1, 1] }, 0, zero);
assert.deepEqual(moved.body, [
  [6, 8],
  [5, 8],
  [4, 8],
]);
assert.equal(moved.alive, true);

// Eating grows the snake by one and places new food off the snake.
const fed = step({ ...first, food: [6, 8] }, 0, zero);
assert.equal(fed.body.length, 4);
assert.equal(fed.eaten, 1);
assert.ok(
  fed.food && !fed.body.some((c) => c[0] === fed.food![0] && c[1] === fed.food![1]),
);

// Running into the wall ends the game.
let runner: Snake = { ...first, food: [1, 1] };
for (let i = 0; i < SIZE; i++) runner = step(runner, 0, zero);
assert.equal(runner.alive, false);

// Biting its own body ends the game; chasing its own tail does not.
const square: Snake = {
  body: [
    [5, 5],
    [5, 6],
    [6, 6],
    [6, 5],
    [7, 5],
  ],
  dir: 3,
  food: [1, 1],
  eaten: 0,
  score: 0,
  alive: true,
  won: false,
  item: null,
  effect: null,
  steps: 0,
};
assert.equal(step(square, 0, zero).alive, false, "bites [6,5]");
const loop: Snake = { ...square, body: square.body.slice(0, 4) };
assert.equal(step(loop, 0, zero).alive, true, "the tail moves away in time");

// A full field leaves no room for food.
const full = [];
for (let y = 1; y < SIZE - 1; y++) for (let x = 1; x < SIZE - 1; x++) full.push([x, y]);
assert.equal(freeCell(full as [number, number][], zero), null);

// Speed rises with every bite and bottoms out.
assert.ok(stepMs(1) < stepMs(0));
assert.equal(stepMs(1000), 200);

// Items. A long snake heading east along row 8, with the food out of the way.
const long: Snake = {
  ...first,
  food: [1, 1],
  body: [
    [8, 8],
    [7, 8],
    [6, 8],
    [5, 8],
    [4, 8],
    [3, 8],
    [2, 8],
  ],
};

// A deadline extension cuts three off the tail, but never below the minimum.
const cut = step({ ...long, item: { kind: "deadline", at: [9, 8], ttl: 5 } }, 0, zero);
assert.equal(cut.body.length, long.body.length - 3);
assert.equal(cut.item, null);
const short = step(
  { ...first, food: [1, 1], item: { kind: "deadline", at: [6, 8], ttl: 5 } },
  0,
  zero,
);
assert.equal(short.body.length, MIN_LENGTH);

// Coffee: faster, a catch is worth two, and it wears off.
let buzzed = step({ ...long, item: { kind: "coffee", at: [9, 8], ttl: 5 } }, 0, zero);
assert.equal(buzzed.effect?.kind, "coffee");
assert.ok(stepMs(0, buzzed.effect) < stepMs(0));
buzzed = step({ ...buzzed, food: [10, 8] }, 0, zero);
assert.equal(buzzed.score, 2);
assert.equal(buzzed.eaten, 1);
// Effects count down by the step and wear off.
let fading: Snake = { ...first, food: [1, 1], effect: { kind: "coffee", left: 2 } };
fading = step(fading, 0, zero);
assert.equal(fading.effect?.left, 1);
fading = step(fading, 0, zero);
assert.equal(fading.effect, null, "coffee wears off");

// A nap slows the snake down; a new effect replaces the old one.
const napping = step(
  { ...buzzed, item: { kind: "nap", at: [11, 8], ttl: 5 } },
  0,
  zero,
);
assert.equal(napping.effect?.kind, "nap");
assert.ok(stepMs(0, napping.effect) > stepMs(0));

// Without coffee a catch is worth one.
assert.equal(step({ ...first, food: [6, 8] }, 0, zero).score, 1);

// An untaken item goes away; an item turns up on schedule, off the snake and food.
const stale = step(
  { ...first, food: [1, 1], item: { kind: "nap", at: [1, 2], ttl: 1 } },
  0,
  zero,
);
assert.equal(stale.item, null);
const spawned = step({ ...first, food: [1, 1], steps: SPAWN_EVERY - 1 }, 0, zero);
assert.ok(spawned.item);
assert.equal(spawned.item.ttl, ITEM_TTL);
assert.ok(
  ![...spawned.body, [1, 1]].some(
    (c) => c[0] === spawned.item!.at[0] && c[1] === spawned.item!.at[1],
  ),
);

// The bug only turns up once the game is under way.
assert.ok(!itemPool(BUG_FROM - 1).includes("bug"));
assert.ok(itemPool(BUG_FROM).includes("bug"));

// A missing professor comes back on a free cell, off the snake and any item.
const missing = step(
  { ...first, food: null, item: { kind: "nap", at: [1, 1], ttl: 5 } },
  0,
  zero,
);
assert.ok(missing.food);
assert.ok(
  ![...missing.body, [1, 1]].some(
    (c) => c[0] === missing.food![0] && c[1] === missing.food![1],
  ),
);

// Filling the field wins. A path over every inside cell, row by row; the
// snake covers all but the last cell, where the professor stands.
const path: [number, number][] = [];
for (let y = 1; y < SIZE - 1; y++) {
  for (let i = 1; i < SIZE - 1; i++) path.push([y % 2 ? i : SIZE - 1 - i, y]);
}
assert.equal(path.length, FIELD);
const last = path[FIELD - 1];
const nearlyFull: Snake = {
  ...first,
  body: path.slice(0, -1).reverse(),
  dir: 2,
  food: last,
};
assert.equal(nearlyFull.body[0][1], last[1]);
assert.equal(
  nearlyFull.body[0][0] - 1,
  last[0],
  "the head is just east of the last cell",
);
const filled = step(nearlyFull, 2, zero);
assert.equal(filled.alive, true);
assert.equal(filled.won, true);
assert.equal(filled.food, null);
assert.equal(step(filled, 2, zero), filled, "nothing moves once won");

console.log("check:snake ok");
