import {
  type CSSProperties,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useLocalizedPath } from "../i18n/useLocalizedPath";
import { type Candidate, gatherCandidates } from "./candidates";
import { type BubbleBoard, loadBubbleBoard, saveBubbleScore } from "./bubbleBoard";
import { isAllowedName, rememberName, rememberedName } from "./leaderboard";
import { useModalFocus } from "./useModalFocus";
import styles from "./Bubbles.module.css";

/*
 * A bubble shooter with the lab. The player picks 3–6 current members (photos
 * marked `data-ball` on the page); each becomes a bubble colour. Aim with the
 * mouse (or a finger, or ← →) and shoot from the bottom: three or more of the
 * same member that touch pop, and anything left hanging falls. Every few
 * misses a new row comes down from the top. Every eighth bubble is the
 * professor — a bomb that blows away everything within two rings of where it
 * lands. Clear the board to win; let the bubbles reach the line at the bottom
 * and the game is over. Scores go on their own leaderboard (./bubbleBoard.ts).
 */

const COLS = 8;
const START_ROWS = 5;
/** Misses before a new row drops from the top. */
const DROP_AFTER = 5;
/** Every this many shots, the bubble is the professor (a bomb). */
const BOMB_EVERY = 8;
const BOMB = -1;
const MIN_PICK = 3;
const MAX_PICK = 6;
const POINTS = { pop: 10, drop: 20, blast: 15, clear: 500 };
const COLORS = ["#ef4444", "#3b82f6", "#22c55e", "#eab308", "#a855f7", "#f97316"];

type Phase = "pick" | "play" | "over" | "leave";

interface Cell {
  id: number;
  kind: number;
}

interface Effect {
  id: number;
  x: number;
  y: number;
  kind: number;
  type: "pop" | "fall" | "boom";
}

interface Field {
  w: number;
  h: number;
  r: number;
  rowH: number;
  shooterX: number;
  shooterY: number;
  dangerY: number;
}

function makeField(): Field {
  // Bubble size from the width, but small enough that 20 radii fit the height:
  // the starting rows (~9r), room to play, the red line and the shooter (~3.4r).
  // Otherwise a landscape phone starts with bubbles already past the line.
  const r = Math.min(
    Math.min(520, window.innerWidth - 24) / (COLS * 2),
    (window.innerHeight - 24 - 64) / 20,
  );
  const w = r * COLS * 2;
  const h = Math.min(window.innerHeight - 24 - 64, r * 2 * 14);
  return {
    w,
    h,
    r,
    rowH: Math.sqrt(3) * r,
    shooterX: w / 2,
    shooterY: h - r * 1.6,
    dangerY: h - r * 3.4,
  };
}

let nextId = 1;

export default function Bubbles({
  leaving,
  onLeft,
  onMenu,
  onExit,
}: {
  leaving: boolean;
  onLeft: () => void;
  onMenu: (x: number, y: number) => void;
  onExit: () => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const localize = useLocalizedPath();
  const [phase, setPhase] = useState<Phase>("pick");
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [player, setPlayer] = useState(rememberedName);
  const [board, setBoard] = useState<BubbleBoard | null>(null);
  const [result, setResult] = useState<{
    won: boolean;
    board: BubbleBoard | null;
  } | null>(null);
  const field = useRef<Field>(makeField());
  const dialog = useRef<HTMLDivElement>(null);
  useModalFocus(dialog);
  const grid = useRef<(Cell | null)[][]>([]);
  const parity = useRef(0);
  const kinds = useRef<Candidate[]>([]);
  const [, redraw] = useState(0);
  const [effects, setEffects] = useState<Effect[]>([]);
  const [score, setScore] = useState(0);
  const tally = useRef({ score: 0, shots: 0, misses: 0 });
  const [loaded, setLoaded] = useState({ now: 0, next: 0 });
  const [angle, setAngle] = useState(Math.PI / 2);
  const flying = useRef<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    kind: number;
  } | null>(null);
  const [inFlight, setInFlight] = useState<number | null>(null);
  const shot = useRef<HTMLDivElement>(null);
  const over = useRef(false);

  const professor = candidates.find((candidate) => candidate.cue);
  const members = candidates.filter((candidate) => !candidate.cue);
  const name = player.trim().slice(0, 20);
  const { r, rowH, w, h, shooterX, shooterY, dangerY } = field.current;

  // Find the photos and lock the page scroll while the game is open.
  useLayoutEffect(() => {
    setCandidates(gatherCandidates());
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = overflow;
    };
  }, []);

  // Leaderboard on the picking screen.
  useEffect(() => {
    if (phase !== "pick") return;
    let current = true;
    loadBubbleBoard().then((loadedBoard) => current && setBoard(loadedBoard));
    return () => {
      current = false;
    };
  }, [phase]);

  // Ending (from the menu, ×, Esc or "quit"): fade out, then tell the owner.
  useEffect(() => {
    if (!leaving) return;
    setPhase("leave");
    const timer = window.setTimeout(onLeft, 300);
    return () => window.clearTimeout(timer);
  }, [leaving, onLeft]);

  /* ---------- the grid ---------- */

  const shifted = (row: number) => (row + parity.current) % 2 === 1;
  const colsIn = (row: number) => (shifted(row) ? COLS - 1 : COLS);
  const pos = (row: number, col: number) => ({
    x: r + col * 2 * r + (shifted(row) ? r : 0),
    y: r + row * rowH,
  });
  const cellAt = (row: number, col: number) => grid.current[row]?.[col] ?? null;

  const neighbours = (row: number, col: number): [number, number][] => {
    const list: [number, number][] = [
      [row, col - 1],
      [row, col + 1],
    ];
    for (const dr of [-1, 1]) {
      const cols = shifted(row) ? [col, col + 1] : [col - 1, col];
      for (const c of cols) list.push([row + dr, c]);
    }
    return list.filter(
      ([nr, nc]) =>
        nr >= 0 && nc >= 0 && nr < grid.current.length + 1 && nc < colsIn(nr),
    );
  };

  const presentKinds = () => {
    const found = new Set<number>();
    for (const row of grid.current)
      for (const cell of row) if (cell) found.add(cell.kind);
    return [...found];
  };

  const randomKind = (from?: number[]) => {
    const pool =
      from && from.length > 0 ? from : kinds.current.map((_, index) => index);
    return pool[Math.floor(Math.random() * pool.length)];
  };

  const newRow = (row: number): (Cell | null)[] =>
    Array.from({ length: COLS }, (_, col) =>
      col < colsIn(row) ? { id: nextId++, kind: randomKind() } : null,
    );

  const ensureRows = (count: number) => {
    while (grid.current.length < count) {
      grid.current.push(Array.from({ length: COLS }, () => null));
    }
  };

  const nextBubble = () => {
    // Shots so far + the one in the gun + this one.
    const upcoming = tally.current.shots + 2;
    return upcoming % BOMB_EVERY === 0 ? BOMB : randomKind(presentKinds());
  };

  /* ---------- starting ---------- */

  const start = () => {
    const picked = chosen
      .map((id) => members.find((member) => member.id === id))
      .filter((member): member is Candidate => Boolean(member));
    if (!professor || picked.length < MIN_PICK || !name) return;
    rememberName(name);
    kinds.current = picked;
    field.current = makeField();
    parity.current = 0;
    grid.current = [];
    for (let row = 0; row < START_ROWS; row += 1) grid.current.push(newRow(row));
    tally.current = { score: 0, shots: 0, misses: 0 };
    setScore(0);
    over.current = false;
    flying.current = null;
    setInFlight(null);
    setEffects([]);
    setResult(null);
    setAngle(Math.PI / 2);
    setLoaded({ now: randomKind(presentKinds()), next: randomKind(presentKinds()) });
    setPhase("play");
    redraw((n) => n + 1);
  };

  /* ---------- after a bubble lands ---------- */

  const addEffects = (list: Omit<Effect, "id">[]) => {
    if (list.length === 0) return;
    const withIds = list.map((effect) => ({ ...effect, id: nextId++ }));
    setEffects((shown) => [...shown, ...withIds]);
    window.setTimeout(() => {
      const ids = new Set(withIds.map((effect) => effect.id));
      setEffects((shown) => shown.filter((effect) => !ids.has(effect.id)));
    }, 900);
  };

  const remove = (cells: [number, number][], type: Effect["type"]) => {
    const gone: Omit<Effect, "id">[] = [];
    for (const [row, col] of cells) {
      const cell = cellAt(row, col);
      if (!cell) continue;
      gone.push({ ...pos(row, col), kind: cell.kind, type });
      grid.current[row][col] = null;
    }
    addEffects(gone);
    return gone.length;
  };

  /** Everything no longer connected to the top row falls. */
  const dropFloating = () => {
    const seen = new Set<string>();
    const queue: [number, number][] = [];
    grid.current[0]?.forEach((cell, col) => {
      if (cell) {
        seen.add(`0,${col}`);
        queue.push([0, col]);
      }
    });
    while (queue.length) {
      const [row, col] = queue.shift()!;
      for (const [nr, nc] of neighbours(row, col)) {
        const key = `${nr},${nc}`;
        if (!seen.has(key) && cellAt(nr, nc)) {
          seen.add(key);
          queue.push([nr, nc]);
        }
      }
    }
    const loose: [number, number][] = [];
    grid.current.forEach((cells, row) =>
      cells.forEach((cell, col) => {
        if (cell && !seen.has(`${row},${col}`)) loose.push([row, col]);
      }),
    );
    return remove(loose, "fall");
  };

  const finish = (won: boolean) => {
    if (over.current) return;
    over.current = true;
    if (won) tally.current.score += POINTS.clear;
    setScore(tally.current.score);
    setResult({ won, board: null });
    setPhase("over");
    saveBubbleScore({ name, score: tally.current.score, cleared: won }).then((saved) =>
      setResult((shown) => shown && { ...shown, board: saved }),
    );
  };

  const land = (x: number, y: number, kind: number) => {
    // Nearest free cell that is on the top row or touches a bubble.
    const guess = Math.max(0, Math.round((y - r) / rowH));
    ensureRows(guess + 2);
    let best: [number, number] | null = null;
    let bestDistance = Infinity;
    for (let row = Math.max(0, guess - 1); row <= guess + 1; row += 1) {
      for (let col = 0; col < colsIn(row); col += 1) {
        if (cellAt(row, col)) continue;
        const attached =
          row === 0 || neighbours(row, col).some(([nr, nc]) => cellAt(nr, nc));
        if (!attached) continue;
        const spot = pos(row, col);
        const distance = Math.hypot(spot.x - x, spot.y - y);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = [row, col];
        }
      }
    }
    if (!best)
      best = [
        guess,
        Math.max(0, Math.min(colsIn(guess) - 1, Math.round((x - r) / (2 * r)))),
      ];
    const [row, col] = best;
    tally.current.shots += 1;
    let gained = 0;

    if (kind === BOMB) {
      // The professor: everything within two rings is blown away.
      const centre = pos(row, col);
      addEffects([{ ...centre, kind: BOMB, type: "boom" }]);
      const hit: [number, number][] = [];
      grid.current.forEach((cells, rr) =>
        cells.forEach((cell, cc) => {
          if (!cell) return;
          const spot = pos(rr, cc);
          if (Math.hypot(spot.x - centre.x, spot.y - centre.y) <= r * 4.2)
            hit.push([rr, cc]);
        }),
      );
      gained += remove(hit, "pop") * POINTS.blast;
      gained += dropFloating() * POINTS.drop;
      tally.current.misses = 0;
    } else {
      grid.current[row][col] = { id: nextId++, kind };
      // Same member, touching: three or more pop.
      const group: [number, number][] = [[row, col]];
      const seen = new Set([`${row},${col}`]);
      for (let i = 0; i < group.length; i += 1) {
        for (const [nr, nc] of neighbours(...group[i])) {
          const key = `${nr},${nc}`;
          if (!seen.has(key) && cellAt(nr, nc)?.kind === kind) {
            seen.add(key);
            group.push([nr, nc]);
          }
        }
      }
      if (group.length >= 3) {
        gained += remove(group, "pop") * POINTS.pop;
        gained += dropFloating() * POINTS.drop;
        tally.current.misses = 0;
      } else {
        tally.current.misses += 1;
      }
    }

    // Too many misses: a new row pushes everything down.
    if (tally.current.misses >= DROP_AFTER && presentKinds().length > 0) {
      tally.current.misses = 0;
      parity.current ^= 1;
      grid.current.unshift(newRow(0));
    }
    // Trim empty rows at the bottom.
    while (grid.current.length && grid.current.at(-1)!.every((cell) => !cell)) {
      grid.current.pop();
    }

    tally.current.score += gained;
    setScore(tally.current.score);
    redraw((n) => n + 1);

    if (presentKinds().length === 0) {
      finish(true);
      return;
    }
    const tooLow = grid.current.some(
      (cells, rr) => cells.some((cell) => cell) && pos(rr, 0).y + r > dangerY,
    );
    if (tooLow) {
      finish(false);
      return;
    }
    setLoaded((gun) => ({ now: gun.next, next: nextBubble() }));
  };

  /* ---------- shooting ---------- */

  const fire = () => {
    if (phase !== "play" || flying.current || over.current) return;
    const speed = r * 32;
    flying.current = {
      x: shooterX,
      y: shooterY,
      vx: Math.cos(angle) * speed,
      vy: -Math.sin(angle) * speed,
      kind: loaded.now,
    };
    setInFlight(loaded.now);
  };

  useEffect(() => {
    if (inFlight === null) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const ball = flying.current;
      if (!ball) return;
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      const steps = 6;
      for (let s = 0; s < steps; s += 1) {
        ball.x += (ball.vx * dt) / steps;
        ball.y += (ball.vy * dt) / steps;
        if (ball.x < r) {
          ball.x = r;
          ball.vx = Math.abs(ball.vx);
        } else if (ball.x > w - r) {
          ball.x = w - r;
          ball.vx = -Math.abs(ball.vx);
        }
        let hit = ball.y <= r;
        if (!hit) {
          grid.current.forEach((cells, row) =>
            cells.forEach((cell, col) => {
              if (!cell || hit) return;
              const spot = pos(row, col);
              if (Math.hypot(spot.x - ball.x, spot.y - ball.y) < r * 1.7) hit = true;
            }),
          );
        }
        if (hit) {
          flying.current = null;
          setInFlight(null);
          land(ball.x, Math.max(r, ball.y), ball.kind);
          return;
        }
      }
      if (shot.current) {
        shot.current.style.transform = `translate(${ball.x - r}px, ${ball.y - r}px)`;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // The loop reads the grid through refs; it only restarts per shot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inFlight]);

  const aimAt = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left - shooterX;
    const y = shooterY - (event.clientY - box.top);
    if (y < 4) return;
    setAngle(Math.max(0.12 * Math.PI, Math.min(0.88 * Math.PI, Math.atan2(y, x))));
  };

  // Keyboard: ← → aim, space / ↑ / Enter shoots, Esc ends.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement | null)?.closest("input")) return;
      if (event.key === "Escape") onExit();
      if (phase !== "play") return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        const step = (event.key === "ArrowLeft" ? 1 : -1) * (Math.PI / 60);
        setAngle((a) => Math.max(0.12 * Math.PI, Math.min(0.88 * Math.PI, a + step)));
      } else if (
        event.key === " " ||
        event.key === "ArrowUp" ||
        event.key === "Enter"
      ) {
        event.preventDefault();
        fire();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const quitHome = () => {
    onExit();
    navigate(localize("/"));
    window.scrollTo(0, 0);
  };

  /* ---------- drawing ---------- */

  const photoOf = (kind: number) =>
    kind === BOMB ? professor?.src : kinds.current[kind]?.src;
  const ring = (kind: number) =>
    kind === BOMB ? "#ffd34d" : COLORS[kind % COLORS.length];

  const bubbleStyle = (x: number, y: number, kind: number): CSSProperties => ({
    width: r * 2,
    height: r * 2,
    transform: `translate(${x - r}px, ${y - r}px)`,
    ["--ring" as string]: ring(kind),
  });

  // Aiming guide, with one bounce off a side wall.
  const guide = (() => {
    const points = [[shooterX, shooterY]];
    let x = shooterX;
    let y = shooterY;
    let dx = Math.cos(angle);
    const dy = -Math.sin(angle);
    let left = r * 9;
    for (let bounce = 0; bounce < 2 && left > 0; bounce += 1) {
      const wallX = dx > 0 ? w - r : r;
      const toWall = dx === 0 ? Infinity : (wallX - x) / dx;
      const run = Math.min(left, toWall, (y - r) / -dy);
      x += dx * run;
      y += dy * run;
      left -= run;
      points.push([x, y]);
      if (run === toWall) dx = -dx;
      else break;
    }
    return points.map((point) => point.join(",")).join(" ");
  })();

  const bombIn = BOMB_EVERY - ((tally.current.shots + 1) % BOMB_EVERY);

  return createPortal(
    <div
      ref={dialog}
      className={`${styles.overlay} ${phase === "leave" ? styles.fading : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={t("play.bubbles")}
      onContextMenu={(event) => {
        event.preventDefault();
        onMenu(event.clientX, event.clientY);
      }}
    >
      {phase === "pick" || (phase === "leave" && grid.current.length === 0) ? (
        <div className={styles.picker}>
          <button
            type="button"
            className={styles.close}
            aria-label={t("bubbles.exit")}
            onClick={onExit}
          >
            ×
          </button>
          <p className={styles.heading}>🫧 {t("bubbles.pickHeading")}</p>
          <label className={styles.nameField}>
            <span>{t("play.playerName")}</span>
            <input
              value={player}
              maxLength={20}
              placeholder={t("play.namePlaceholder")}
              autoComplete="nickname"
              onChange={(event) => setPlayer(event.target.value)}
              aria-invalid={!isAllowedName(player)}
              aria-describedby={isAllowedName(player) ? undefined : "rvl-name-rule"}
            />
          </label>
          {!isAllowedName(player) && (
            <p id="rvl-name-rule" className={styles.nameRule} role="status">
              {t("play.nameRule")}
            </p>
          )}
          <p className={styles.rule}>
            {t("bubbles.pickRule", { min: MIN_PICK, max: MAX_PICK })}
            <strong>
              {t("bubbles.picked", { picked: chosen.length, max: MAX_PICK })}
            </strong>
          </p>
          <div className={styles.pickBody}>
            <ul className={styles.roster}>
              {professor && (
                <li>
                  <span className={`${styles.pick} ${styles.pickBomb}`}>
                    <img src={professor.src} alt="" />
                    <span className={styles.pickName}>{professor.name}</span>
                    <span className={styles.pickTag}>💥 {t("bubbles.bomb")}</span>
                  </span>
                </li>
              )}
              {members.map((member) => {
                const order = chosen.indexOf(member.id);
                return (
                  <li key={member.id}>
                    <button
                      type="button"
                      className={`${styles.pick} ${order >= 0 ? styles.picked : ""}`}
                      style={
                        order >= 0 ? { ["--ring" as string]: COLORS[order] } : undefined
                      }
                      aria-pressed={order >= 0}
                      disabled={order < 0 && chosen.length >= MAX_PICK}
                      onClick={() =>
                        setChosen((picked) =>
                          picked.includes(member.id)
                            ? picked.filter((id) => id !== member.id)
                            : picked.length < MAX_PICK
                              ? [...picked, member.id]
                              : picked,
                        )
                      }
                    >
                      <img src={member.src} alt="" />
                      <span className={styles.pickName}>{member.name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <Ranking board={board} />
          </div>
          <p className={styles.help}>{t("bubbles.help", { every: BOMB_EVERY })}</p>
          <div className={styles.actions}>
            <button
              type="button"
              onClick={() =>
                setChosen(
                  [...members]
                    .map((member) => ({ member, key: Math.random() }))
                    .sort((a, b) => a.key - b.key)
                    .slice(0, 5)
                    .map(({ member }) => member.id),
                )
              }
            >
              🎲 {t("play.random")}
            </button>
            <button
              type="button"
              onClick={() => setChosen([])}
              disabled={!chosen.length}
            >
              {t("play.clear")}
            </button>
            <button
              type="button"
              className={styles.startButton}
              disabled={chosen.length < MIN_PICK || !professor || !name}
              title={name ? undefined : t("play.needName")}
              onClick={start}
            >
              {t("bubbles.start")}
            </button>
          </div>
        </div>
      ) : (
        <div className={styles.machine} style={{ width: w }}>
          <header className={styles.top}>
            <p className={styles.heading}>🫧 {name}</p>
            <p className={styles.score}>
              <span>{t("bubbles.score")}</span>
              <strong>{score}</strong>
            </p>
            <button type="button" className={styles.quit} onClick={quitHome}>
              ⏹ {t("play.quitHome")}
            </button>
            <button
              type="button"
              className={styles.closeSmall}
              aria-label={t("bubbles.exit")}
              onClick={onExit}
            >
              ×
            </button>
          </header>
          <div
            className={styles.field}
            style={{ width: w, height: h }}
            onPointerMove={(event) => {
              if (event.pointerType === "mouse" || event.buttons) aimAt(event);
            }}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              aimAt(event);
              if (event.pointerType === "mouse") fire();
            }}
            onPointerUp={(event) => {
              if (event.pointerType !== "mouse") fire();
            }}
          >
            <span className={styles.danger} style={{ top: dangerY }} />
            {grid.current.map((cells, row) =>
              cells.map((cell, col) => {
                if (!cell) return null;
                const spot = pos(row, col);
                return (
                  <div
                    key={cell.id}
                    className={styles.bubble}
                    style={bubbleStyle(spot.x, spot.y, cell.kind)}
                  >
                    <img src={photoOf(cell.kind)} alt="" draggable={false} />
                  </div>
                );
              }),
            )}
            {effects.map((effect) =>
              effect.type === "boom" ? (
                <span
                  key={effect.id}
                  className={styles.boom}
                  style={{
                    width: r * 9,
                    height: r * 9,
                    transform: `translate(${effect.x - r * 4.5}px, ${effect.y - r * 4.5}px)`,
                  }}
                />
              ) : (
                <div
                  key={effect.id}
                  className={`${styles.bubble} ${effect.type === "pop" ? styles.popping : styles.falling}`}
                  style={bubbleStyle(effect.x, effect.y, effect.kind)}
                >
                  <img src={photoOf(effect.kind)} alt="" draggable={false} />
                </div>
              ),
            )}
            {phase === "play" && (
              <svg className={styles.guide} width={w} height={h} aria-hidden="true">
                <polyline points={guide} />
              </svg>
            )}
            {inFlight !== null && (
              <div
                ref={shot}
                className={`${styles.bubble} ${styles.flying} ${inFlight === BOMB ? styles.bomb : ""}`}
                style={bubbleStyle(shooterX, shooterY, inFlight)}
              >
                <img src={photoOf(inFlight)} alt="" draggable={false} />
              </div>
            )}
            {inFlight === null && phase === "play" && (
              <div
                className={`${styles.bubble} ${loaded.now === BOMB ? styles.bomb : ""}`}
                style={bubbleStyle(shooterX, shooterY, loaded.now)}
              >
                <img src={photoOf(loaded.now)} alt="" draggable={false} />
              </div>
            )}
            <div className={styles.next} style={{ top: shooterY - r * 0.7 }}>
              <span>{t("bubbles.next")}</span>
              <div
                className={`${styles.bubble} ${styles.mini} ${loaded.next === BOMB ? styles.bomb : ""}`}
                style={{
                  width: r * 1.3,
                  height: r * 1.3,
                  ["--ring" as string]: ring(loaded.next),
                }}
              >
                <img src={photoOf(loaded.next)} alt="" draggable={false} />
              </div>
            </div>
            {/* Right of the shooter, growing upward when it wraps on narrow screens. */}
            <p
              className={styles.status}
              style={{ bottom: h - shooterY - r * 0.9, maxWidth: w / 2 - r * 1.4 - 12 }}
            >
              {t("bubbles.dropIn", { count: DROP_AFTER - tally.current.misses })}
              <br />
              {t("bubbles.bombIn", { count: bombIn })}
            </p>

            {result && phase === "over" && (
              <div
                className={styles.result}
                role="alertdialog"
                onPointerDown={(event) => event.stopPropagation()}
                onPointerUp={(event) => event.stopPropagation()}
              >
                <p className={styles.resultHeading}>
                  {t(result.won ? "bubbles.won" : "bubbles.lost")}
                </p>
                <p className={styles.resultLine}>
                  {t("bubbles.resultLine", { name, score, shots: tally.current.shots })}
                </p>
                <p className={styles.place}>
                  {result.board
                    ? result.board.place
                      ? t("play.place", { place: result.board.place })
                      : t("play.offBoard")
                    : t("play.saving")}
                </p>
                <Ranking board={result.board} highlight={result.board?.place ?? null} />
                <div className={styles.actions}>
                  <button type="button" onClick={quitHome}>
                    {t("play.home")}
                  </button>
                  <button type="button" onClick={() => setPhase("pick")}>
                    {t("bubbles.repick")}
                  </button>
                  <button type="button" className={styles.startButton} onClick={start}>
                    {t("play.again")}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}

/** Top ten; `highlight` marks a place (1-based). */
function Ranking({
  board,
  highlight = null,
}: {
  board: BubbleBoard | null;
  highlight?: number | null;
}) {
  const { t } = useTranslation();
  return (
    <section className={styles.ranking} aria-label={t("play.leaderboard")}>
      <p className={styles.rankingHeading}>🏆 {t("play.leaderboard")}</p>
      {!board ? (
        <p className={styles.rankingNote}>{t("play.loading")}</p>
      ) : board.entries.length === 0 ? (
        <p className={styles.rankingNote}>{t("play.noScores")}</p>
      ) : (
        <ol>
          {board.entries.slice(0, 10).map((entry, index) => (
            <li
              key={`${entry.at}-${entry.name}`}
              className={highlight === index + 1 ? styles.mine : ""}
            >
              <span className={styles.rankPlace}>{index + 1}</span>
              <span className={styles.rankName}>
                {entry.name}
                {entry.cleared && " 🎉"}
              </span>
              <span>{entry.score}</span>
            </li>
          ))}
        </ol>
      )}
      {board && (
        <p className={styles.rankingNote}>
          {t(board.shared ? "bubbles.sharedBoard" : "bubbles.localBoard")}
        </p>
      )}
    </section>
  );
}
