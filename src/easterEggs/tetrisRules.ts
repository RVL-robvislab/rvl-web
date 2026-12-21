/*
 * Tetris rules, kept free of React so scripts/check-tetris.ts can test them.
 * The grid is ROWS × COLS; a cell holds a piece kind (0–6) or null.
 * Kinds: I O T S Z J L.
 *
 * The professor (a "walker", after the Professor in Tetris Plus's puzzle mode)
 * lives in the well: one cell, standing on the stack or the floor. He walks,
 * climbs one-cell steps, drops off ledges, runs from where the falling piece
 * will land, and climbs out of pits hand over hand. He never blocks a piece: a
 * piece that locks onto his cell squashes him, and so does sealing him in
 * where no open cell leads up to the top (see `canReachTop`).
 */

export const COLS = 10;
export const ROWS = 20;
export const KINDS = 7;

export type Grid = (number | null)[][];

export interface Piece {
  kind: number;
  rot: number;
  x: number;
  y: number;
}

// Each shape in its spawn rotation, inside an n × n box it rotates within.
const SHAPES: { n: number; cells: [number, number][] }[] = [
  {
    n: 4,
    cells: [
      [0, 1],
      [1, 1],
      [2, 1],
      [3, 1],
    ],
  },
  {
    n: 2,
    cells: [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ],
  },
  {
    n: 3,
    cells: [
      [1, 0],
      [0, 1],
      [1, 1],
      [2, 1],
    ],
  },
  {
    n: 3,
    cells: [
      [1, 0],
      [2, 0],
      [0, 1],
      [1, 1],
    ],
  },
  {
    n: 3,
    cells: [
      [0, 0],
      [1, 0],
      [1, 1],
      [2, 1],
    ],
  },
  {
    n: 3,
    cells: [
      [0, 0],
      [0, 1],
      [1, 1],
      [2, 1],
    ],
  },
  {
    n: 3,
    cells: [
      [2, 0],
      [0, 1],
      [1, 1],
      [2, 1],
    ],
  },
];

/** Offsets tried, in order, when a rotation doesn't fit where it is. */
const KICKS: [number, number][] = [
  [0, 0],
  [-1, 0],
  [1, 0],
  [-2, 0],
  [2, 0],
  [0, -1],
];

export const emptyGrid = (): Grid =>
  Array.from({ length: ROWS }, () => Array<number | null>(COLS).fill(null));

/** The board cells a piece covers. */
export function cellsOf({ kind, rot, x, y }: Piece): [number, number][] {
  const { n, cells } = SHAPES[kind];
  return cells.map(([cx, cy]) => {
    for (let i = 0; i < ((rot % 4) + 4) % 4; i += 1) [cx, cy] = [n - 1 - cy, cx];
    return [x + cx, y + cy];
  });
}

export const spawn = (kind: number): Piece => ({
  kind,
  rot: 0,
  x: Math.floor((COLS - SHAPES[kind].n) / 2),
  y: 0,
});

export const fits = (grid: Grid, piece: Piece) =>
  cellsOf(piece).every(
    ([x, y]) => x >= 0 && x < COLS && y >= 0 && y < ROWS && grid[y][x] === null,
  );

/** The piece rotated a quarter turn (dir 1 = clockwise), kicked to fit, or null. */
export function rotate(grid: Grid, piece: Piece, dir: 1 | -1): Piece | null {
  for (const [dx, dy] of KICKS) {
    const moved = { ...piece, rot: piece.rot + dir, x: piece.x + dx, y: piece.y + dy };
    if (fits(grid, moved)) return moved;
  }
  return null;
}

/** Where the piece lands if dropped straight down. */
export function dropped(grid: Grid, piece: Piece): Piece {
  let at = piece;
  while (fits(grid, { ...at, y: at.y + 1 })) at = { ...at, y: at.y + 1 };
  return at;
}

/** Puts the piece into the grid and clears full rows (`gone`: their indices, top first). */
export function lock(grid: Grid, piece: Piece) {
  const next = grid.map((row) => [...row]);
  for (const [x, y] of cellsOf(piece)) next[y][x] = piece.kind;
  const gone = next.flatMap((row, y) =>
    row.every((cell) => cell !== null) ? [y] : [],
  );
  const kept = next.filter((_, y) => !gone.includes(y));
  return { grid: [...emptyGrid().slice(0, ROWS - kept.length), ...kept], gone };
}

/** A shuffled set of all seven kinds: each comes once per bag. */
export function bag(): number[] {
  const kinds = Array.from({ length: KINDS }, (_, kind) => kind);
  for (let i = kinds.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
  }
  return kinds;
}

/** Points per lines cleared at once (× level), and for squashing the professor. */
export const LINE_POINTS = [0, 100, 300, 500, 800];
export const SQUASH_POINTS = 50;

export const levelOf = (lines: number) => Math.floor(lines / 10) + 1;

/** Milliseconds per row of fall at a level. */
export const gravityOf = (level: number) => Math.max(60, 800 * 0.85 ** (level - 1));

/* ---------- the professor ---------- */

export interface Walker {
  x: number;
  y: number;
  dir: 1 | -1;
  /** Hanging on the wall at x + dir, climbing up it. */
  climbing?: boolean;
}

const open = (grid: Grid, x: number, y: number) =>
  x >= 0 && x < COLS && y >= 0 && y < ROWS && grid[y][x] === null;

/** Falls until he stands on something (letting go of any wall). */
export function settle(grid: Grid, walker: Walker): Walker {
  let { y } = walker;
  while (open(grid, walker.x, y + 1)) y += 1;
  return { x: walker.x, y, dir: walker.dir };
}

/**
 * One step sideways: walk (dropping off a ledge if there is one), or climb a
 * one-cell step if there is headroom. Null when a wall or a taller step is in the way.
 */
export function step(grid: Grid, walker: Walker, dir = walker.dir): Walker | null {
  const x = walker.x + dir;
  if (open(grid, x, walker.y)) return settle(grid, { x, y: walker.y, dir });
  if (open(grid, x, walker.y - 1) && open(grid, walker.x, walker.y - 1)) {
    return { x, y: walker.y - 1, dir };
  }
  return null;
}

/** Whether the piece, where it is, covers his cell. */
export const covers = (piece: Piece, walker: Walker) =>
  cellsOf(piece).some(([x, y]) => x === walker.x && y === walker.y);

/**
 * How many rows of wall stand beside him toward `dir` (from his row up), or
 * null if he can't climb it: the well's side, a wall up to the top, or
 * something over his head on the way up.
 */
export function wallHeight(grid: Grid, walker: Walker, dir: 1 | -1): number | null {
  const x = walker.x + dir;
  if (x < 0 || x >= COLS) return null;
  let rows = 0;
  while (walker.y - rows >= 0 && grid[walker.y - rows][x] !== null) {
    rows += 1;
    if (!open(grid, walker.x, walker.y - rows)) return null;
  }
  return rows > 0 && walker.y - rows >= 0 ? rows : null;
}

/**
 * His next move. Normally a step ahead, turning at walls. When `landing` (where
 * the falling piece will lock) covers him, he runs the way that reaches a
 * column it doesn't touch soonest. Walled in on both sides, he climbs out over
 * the lower wall, a row per move, then steps onto its top; if the wall goes
 * from under his hands, he drops. With nothing to climb, he stays put.
 */
export function walk(grid: Grid, walker: Walker, landing: Piece): Walker {
  if (walker.climbing) {
    const over = step(grid, walker);
    if (over) return over;
    if (wallHeight(grid, walker, walker.dir) !== null) {
      return { ...walker, y: walker.y - 1 };
    }
    return settle(grid, walker);
  }
  const fleeing = covers(landing, walker);
  let ways: (1 | -1)[] = [walker.dir, -walker.dir as 1 | -1];
  if (fleeing) {
    const hit = new Set(cellsOf(landing).map(([x]) => x));
    const distance = (dir: 1 | -1) => {
      for (let x = walker.x + dir, d = 1; x >= 0 && x < COLS; x += dir, d += 1) {
        if (!hit.has(x)) return d;
      }
      return Infinity;
    };
    ways = distance(-1) < distance(1) ? [-1, 1] : [1, -1];
  }
  for (const dir of ways) {
    const moved = step(grid, walker, dir);
    // Strolling into a wall he just turns round; running, he goes.
    if (moved) return fleeing || dir === walker.dir ? moved : { ...walker, dir };
  }
  const walls = ways
    .map((dir) => ({ dir, rows: wallHeight(grid, walker, dir) }))
    .filter((wall): wall is { dir: 1 | -1; rows: number } => wall.rows !== null)
    .sort((a, b) => a.rows - b.rows);
  if (walls.length) {
    return { x: walker.x, y: walker.y - 1, dir: walls[0].dir, climbing: true };
  }
  return walker;
}

/** Whether open cells (side to side, up and down) lead from him to the top row. */
export function canReachTop(grid: Grid, walker: Walker): boolean {
  const seen = new Set([`${walker.x},${walker.y}`]);
  const queue: [number, number][] = [[walker.x, walker.y]];
  while (queue.length) {
    const [x, y] = queue.shift()!;
    if (y === 0) return true;
    for (const [nx, ny] of [
      [x - 1, y],
      [x + 1, y],
      [x, y - 1],
      [x, y + 1],
    ]) {
      if (open(grid, nx, ny) && !seen.has(`${nx},${ny}`)) {
        seen.add(`${nx},${ny}`);
        queue.push([nx, ny]);
      }
    }
  }
  return false;
}

/** After rows clear, he moves down with whatever he stands on, then falls if need be. */
export function afterClear(grid: Grid, walker: Walker, gone: number[]): Walker {
  const below = gone.filter((y) => y > walker.y).length;
  return settle(grid, { ...walker, y: walker.y + below });
}

/** Where he drops in after being squashed: a random open column, or null if none. */
export function respawn(grid: Grid, landing: Piece | null, random = Math.random) {
  const hit = new Set(landing ? cellsOf(landing).map(([x]) => x) : []);
  const columns = Array.from({ length: COLS }, (_, x) => x).filter((x) =>
    open(grid, x, 0),
  );
  const safe = columns.filter((x) => !hit.has(x));
  const pool = safe.length ? safe : columns;
  if (!pool.length) return null;
  const x = pool[Math.floor(random() * pool.length)];
  return settle(grid, { x, y: 0, dir: random() < 0.5 ? -1 : 1 });
}
