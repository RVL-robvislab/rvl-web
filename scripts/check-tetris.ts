/*
 * Self-check for the Tetris rules (src/easterEggs/tetrisRules.ts).
 * Run: bun run check:tetris
 */
import assert from "node:assert/strict";
import {
  COLS,
  ROWS,
  afterClear,
  bag,
  canReachTop,
  cellsOf,
  covers,
  dropped,
  emptyGrid,
  fits,
  lock,
  respawn,
  rotate,
  settle,
  spawn,
  step,
  type Walker,
  walk,
} from "../src/easterEggs/tetrisRules";

const sorted = (cells: [number, number][]) => cells.map(String).sort();

// Four quarter turns come back to the start, for every kind.
for (let kind = 0; kind < 7; kind++) {
  const piece = spawn(kind);
  assert.deepEqual(
    sorted(cellsOf({ ...piece, rot: 4 })),
    sorted(cellsOf(piece)),
    `kind ${kind}`,
  );
  assert.equal(cellsOf(piece).length, 4);
}

// A vertical I against the right wall kicks back in when turned flat.
{
  const grid = emptyGrid();
  const upright = { kind: 0, rot: 1, x: COLS - 3, y: 5 };
  assert.ok(fits(grid, upright));
  assert.ok(cellsOf(upright).every(([x]) => x === COLS - 1));
  const flat = rotate(grid, upright, 1);
  assert.ok(flat && fits(grid, flat), "kicked off the wall");
}

// A dropped piece rests on the floor; a full row clears and the rest moves down.
{
  const grid = emptyGrid();
  for (let x = 0; x < COLS - 1; x++) grid[ROWS - 1][x] = 2;
  grid[ROWS - 2][0] = 3;
  const bar = dropped(grid, { kind: 0, rot: 1, x: COLS - 3, y: 0 });
  assert.equal(Math.max(...cellsOf(bar).map(([, y]) => y)), ROWS - 1);
  const result = lock(grid, bar);
  assert.deepEqual(result.gone, [ROWS - 1]);
  assert.equal(result.grid.length, ROWS);
  assert.equal(result.grid[ROWS - 1][0], 3, "row above fell into place");
}

// The professor walks, climbs one-cell steps, turns at taller ones, drops off ledges.
{
  const floor = ROWS - 1;
  const grid = emptyGrid();
  grid[floor][3] = 0; // a one-cell step
  grid[floor][5] = 0; // a two-cell wall
  grid[floor - 1][5] = 0;
  const start = { x: 2, y: floor, dir: 1 as const };
  const up = step(grid, start)!;
  assert.deepEqual([up.x, up.y], [3, floor - 1], "climbs the step");
  const across = step(grid, up)!;
  assert.deepEqual([across.x, across.y], [4, floor], "drops off the other side");
  assert.equal(step(grid, across), null, "the wall is too tall");
  const turned = walk(grid, across, spawn(1));
  assert.deepEqual([turned.x, turned.dir], [4, -1], "turns around instead");
  assert.equal(step(grid, { x: 0, y: floor, dir: -1 }), null, "the well's side");
  // No headroom: a block over his head stops the climb.
  const low = emptyGrid();
  low[floor][1] = 0;
  low[floor - 1][0] = 0;
  assert.equal(step(low, { x: 0, y: floor, dir: 1 }), null);
  assert.deepEqual(
    settle(emptyGrid(), { x: 7, y: 0, dir: 1 }).y,
    floor,
    "falls to the floor",
  );
}

// He runs from where the piece will land, toward the nearer safe side.
{
  const grid = emptyGrid();
  const floor = ROWS - 1;
  // An O landing on columns 6–7; he stands under column 7.
  const landing = dropped(grid, { ...spawn(1), x: 6 });
  const walker = { x: 7, y: floor, dir: -1 as const };
  assert.ok(covers(landing, walker));
  const fled = walk(grid, walker, landing);
  assert.equal(fled.x, 8, "column 8 is one step away, column 5 two");
  assert.ok(!covers(landing, fled));
  // Walls on both sides: no running sideways, so he starts climbing.
  const pit = emptyGrid();
  for (const y of [floor, floor - 1]) {
    pit[y][1] = 0;
    pit[y][3] = 0;
  }
  const stuck = { x: 2, y: floor, dir: 1 as const };
  const bar = dropped(pit, { kind: 0, rot: 1, x: 0, y: 0 });
  const out = walk(pit, stuck, bar);
  assert.ok(out.climbing && out.y === floor - 1, "can't run sideways: climbs");
}

// A piece that locks on his cell squashes him; rows clearing under him lower him.
{
  const grid = emptyGrid();
  const floor = ROWS - 1;
  const walker = { x: 4, y: floor - 1, dir: 1 as const };
  for (let x = 0; x < COLS; x++) grid[floor][x] = 2;
  grid[floor][9] = null;
  grid[floor - 1][0] = 3;
  const bar = dropped(grid, { kind: 0, rot: 1, x: 7, y: 0 }); // fills the gap at 9
  assert.ok(!covers(bar, walker));
  const result = lock(grid, bar);
  assert.deepEqual(result.gone, [floor]);
  assert.equal(
    afterClear(result.grid, walker, result.gone).y,
    floor,
    "moved down a row",
  );
  const flat = dropped(grid, { ...spawn(1), x: 3 });
  assert.ok(covers(flat, walker), "an O on his column lands on him");
}

// Walled into a pit, he climbs out over the lower wall and steps onto it.
{
  const floor = ROWS - 1;
  const grid = emptyGrid();
  for (let y = floor - 2; y <= floor; y++) grid[y][3] = 0; // three high
  for (let y = floor - 1; y <= floor; y++) grid[y][5] = 0; // two high
  let walker: Walker = { x: 4, y: floor, dir: -1 };
  const none = spawn(1); // spawned at the top: covers nobody
  walker = walk(grid, walker, none);
  assert.ok(walker.climbing && walker.dir === 1, "climbs the lower wall");
  for (let i = 0; i < 5 && walker.climbing; i++) walker = walk(grid, walker, none);
  assert.deepEqual([walker.x, walker.y, !!walker.climbing], [5, floor - 2, false]);
  // Something over his head: no way up.
  const capped = grid.map((row) => [...row]);
  capped[floor - 2][4] = 1;
  const stuck: Walker = { x: 4, y: floor, dir: 1 };
  assert.deepEqual(walk(capped, stuck, none), stuck);
  // The wall clears from under his hands: he drops.
  const hanging: Walker = { x: 4, y: floor - 1, dir: 1, climbing: true };
  assert.deepEqual(walk(emptyGrid(), hanging, none), { x: 5, y: floor, dir: 1 });
}

// Sealed in (no open cell leads up), as opposed to just under an overhang.
{
  const floor = ROWS - 1;
  const grid = emptyGrid();
  grid[floor][2] = 0;
  grid[floor - 1][2] = 0;
  grid[floor - 1][3] = 0; // a roof over him, open to the right
  const walker: Walker = { x: 3, y: floor, dir: 1 };
  assert.ok(canReachTop(grid, walker), "open to the right of the roof");
  grid[floor][4] = 0;
  assert.ok(!canReachTop(grid, walker), "roofed over");
}

// He drops back in on an open column the next piece won't land on.
{
  const grid = emptyGrid();
  const landing = dropped(grid, { kind: 0, rot: 0, x: 0, y: 0 }); // columns 0–3
  for (let i = 0; i < 20; i++) {
    const back = respawn(grid, landing)!;
    assert.ok(back.x >= 4 && back.y === ROWS - 1);
  }
  const full = emptyGrid();
  full[0] = Array(COLS).fill(1);
  assert.equal(respawn(full, null), null);
}

// A bag holds each kind once.
assert.deepEqual([...bag()].sort(), [0, 1, 2, 3, 4, 5, 6]);

console.log("Tetris checks passed");
