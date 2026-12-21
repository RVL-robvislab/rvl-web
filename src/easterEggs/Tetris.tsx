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
import { type TetrisBoard, loadTetrisBoard, saveTetrisScore } from "./scoreBoard";
import { isAllowedName, rememberName, rememberedName } from "./leaderboard";
import {
  COLS,
  KINDS,
  LINE_POINTS,
  type Grid,
  type Piece,
  ROWS,
  SQUASH_POINTS,
  type Walker,
  afterClear,
  bag,
  canReachTop,
  cellsOf,
  covers,
  dropped,
  emptyGrid,
  fits,
  gravityOf,
  levelOf,
  lock,
  respawn,
  rotate,
  spawn,
  walk,
} from "./tetrisRules";
import Professor, { type Mood } from "./Professor";
import { useModalFocus } from "./useModalFocus";
import styles from "./Tetris.module.css";

/*
 * Tetris with the lab. The player picks 1–7 current members (photos marked
 * `data-ball` on the page); each of the seven shapes wears one of their faces.
 * The professor walks about in the well (./Professor.tsx, rules in
 * ./tetrisRules.ts): he runs from where the piece will land, and a piece that
 * locks on him squashes him for bonus points (so does sealing him in); he
 * then drops back in, dizzy. Walled into a pit, he climbs out.
 * Feedback is all motion, no captions. Classic controls (← → move, ↑ / X / Z turn,
 * ↓ soft drop, space hard drop, C hold, P pause); on a touch screen, buttons
 * under the well. Rules live in ./tetrisRules.ts; scores go on their own
 * leaderboard (./scoreBoard.ts).
 */

const MAX_PICK = KINDS;
const NEXT_SHOWN = 3;
/** Milliseconds per professor step: strolling, hurrying away, running for it. */
const STROLL_MS = 620;
const HURRY_MS = 330;
const RUN_MS = 190;
/** Milliseconds per row climbing out of a pit: slower, so he is a target; quicker in a panic. */
const CLIMB_MS = 420;
const SCRAMBLE_MS = 270;
/** He runs (rather than hurries) once the piece is this many rows from landing on him. */
const CLOSE_ROWS = 5;
/** How long he stays flat, the freeze on impact, how long he sees stars. */
const SQUASH_MS = 900;
const HIT_STOP_MS = 130;
const DIZZY_MS = 1500;
const LAND_MS = 240;
const fallMs = (rows: number) => Math.round(80 + 70 * Math.sqrt(rows));
const EASE_IN = "cubic-bezier(0.5, 0, 1, 1)";
const EASE_HOP = "cubic-bezier(0.2, 0.9, 0.3, 1)";
/** How long a piece may rest on the stack before it locks, and how many moves reset that. */
const LOCK_MS = 500;
const LOCK_RESETS = 15;
/** Held touch buttons: wait before repeating, then a move every so often. */
const REPEAT_AFTER_MS = 170;
const MOVE_REPEAT_MS = 50;
const DROP_REPEAT_MS = 35;
// I O T S Z J L
const COLORS = [
  "#06b6d4",
  "#eab308",
  "#a855f7",
  "#22c55e",
  "#ef4444",
  "#3b82f6",
  "#f97316",
];

type Phase = "pick" | "play" | "over" | "leave";

interface Prof {
  w: Walker;
  /** Squashed under a piece, waiting to drop back in. */
  down: boolean;
  /** Frames left before a drop-in starts falling (so it starts from above the well). */
  dropIn: number;
  /** Rows: where he is drawn (above the well while he drops in). */
  viewY: number;
  xMs: number;
  yMs: number;
  yEase: string;
  /** What he does between moves. */
  act: Mood;
  /** Moods that play out in order and override `act` until they end. */
  fx: { mood: Mood; until: number }[];
  next: number;
  stride: number;
}

/**
 * Flying pieces of a cleared row, a flash along it, dust from a squash, the
 * squash bonus going off (burst and "+50" where he was), or one of the stars
 * that fly from there to the score (`coin`: x, y and dx, dy in pixels of the
 * game box, `spin` its place in the volley).
 */
interface Effect {
  id: number;
  type: "shard" | "row" | "dust" | "bonus" | "coin";
  x: number;
  y: number;
  kind?: number;
  dx?: number;
  dy?: number;
  spin?: number;
}

const moodOf = (prof: Prof) => prof.fx[0]?.mood ?? prof.act;

let nextId = 1;

function cellSize() {
  // Leave room for the top bar, the side panel and (on touch screens) the buttons.
  const touch = window.matchMedia("(pointer: coarse)").matches;
  return Math.floor(
    Math.min(
      30,
      (window.innerWidth - 24 - 96) / COLS,
      (window.innerHeight - 24 - 64 - 16 - (touch ? 72 : 0)) / ROWS,
    ),
  );
}

export default function Tetris({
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
  const [board, setBoard] = useState<TetrisBoard | null>(null);
  const [saved, setSaved] = useState<TetrisBoard | null>(null);
  const [paused, setPaused] = useState(false);
  const [effects, setEffects] = useState<Effect[]>([]);
  const [shake, setShake] = useState<"a" | "b" | null>(null);
  const [, redraw] = useState(0);
  const dialog = useRef<HTMLDivElement>(null);
  useModalFocus(dialog);
  const cell = useRef(cellSize());
  const machine = useRef<HTMLDivElement>(null);
  const wellBox = useRef<HTMLDivElement>(null);
  const scoreBox = useRef<HTMLElement>(null);
  const faces = useRef<Candidate[]>([]);
  const game = useRef({
    grid: emptyGrid() as Grid,
    piece: spawn(0) as Piece,
    queue: [] as number[],
    hold: null as number | null,
    canHold: true,
    score: 0,
    lines: 0,
    pieces: 0,
    lastFall: 0,
    landedAt: null as number | null,
    resets: 0,
    hitStop: 0,
    /** What the last points were for: a squash makes the score jump bigger. */
    lastGain: "lines" as "lines" | "squash",
    prof: null as Prof | null,
  });

  const professor = candidates.find((candidate) => candidate.cue);
  const members = candidates.filter((candidate) => !candidate.cue);
  const name = player.trim().slice(0, 20);
  const g = game.current;
  const level = levelOf(g.lines);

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
    loadTetrisBoard().then((loaded) => current && setBoard(loaded));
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

  /* ---------- pieces ---------- */

  const take = () => {
    g.pieces += 1;
    if (g.queue.length <= NEXT_SHOWN) g.queue.push(...bag());
    return g.queue.shift()!;
  };

  const addEffects = (list: Omit<Effect, "id">[]) => {
    const withIds = list.map((effect) => ({ ...effect, id: nextId++ }));
    setEffects((shown) => [...shown, ...withIds]);
    window.setTimeout(() => {
      const ids = new Set(withIds.map((effect) => effect.id));
      setEffects((shown) => shown.filter((effect) => !ids.has(effect.id)));
    }, 1200);
  };

  const shakeWell = () => setShake((was) => (was === "a" ? "b" : "a"));

  const finish = () => {
    setPhase("over");
    setSaved(null);
    saveTetrisScore({ name, score: g.score, lines: g.lines }).then(setSaved);
  };

  /** Brings in the next piece; the game ends when it has no room. */
  const enter = (kind: number) => {
    g.piece = spawn(kind);
    g.lastFall = performance.now();
    g.landedAt = null;
    g.resets = 0;
    if (!fits(g.grid, g.piece)) finish();
  };

  const upcoming = () => g.queue.slice(0, NEXT_SHOWN);

  /* ---------- the professor ---------- */

  /** Moves him to `moved`: a stroll, a hop up a step, a row up a wall, or a fall (with a landing). */
  const place = (moved: Walker, pace: number, mood: Mood) => {
    const prof = g.prof!;
    const now = performance.now();
    const rows = moved.y - prof.w.y;
    const act = moved.climbing ? "climb" : mood;
    const stepMs = moved.climbing ? (mood === "panic" ? SCRAMBLE_MS : CLIMB_MS) : pace;
    prof.xMs = moved.x !== prof.w.x ? stepMs : 0;
    if (rows > 0) {
      const ms = fallMs(rows);
      prof.yMs = ms;
      prof.yEase = EASE_IN;
      prof.fx = [
        { mood: "fall", until: now + ms },
        { mood: "land", until: now + ms + LAND_MS },
      ];
      prof.next = now + ms + LAND_MS;
    } else {
      prof.yMs = rows < 0 ? stepMs : 0;
      prof.yEase = moved.climbing ? "linear" : EASE_HOP;
      prof.next = now + stepMs;
    }
    prof.w = moved;
    prof.viewY = moved.y;
    prof.act = act;
    prof.stride = stepMs || STROLL_MS;
  };

  /** One frame of the professor's life; true when he needs redrawing. */
  const live = (now: number) => {
    const prof = g.prof;
    if (!prof) return false;
    const was = `${moodOf(prof)} ${prof.viewY} ${prof.w.x}`;
    while (prof.fx.length && now >= prof.fx[0].until) prof.fx.shift();
    if (prof.dropIn > 0) {
      prof.dropIn -= 1;
      if (prof.dropIn === 0) {
        // From above the well down to where he lands.
        const ms = fallMs(prof.w.y - prof.viewY);
        prof.yMs = ms;
        prof.yEase = EASE_IN;
        prof.viewY = prof.w.y;
        prof.fx = [
          { mood: "fall", until: now + ms },
          { mood: "land", until: now + ms + LAND_MS },
          { mood: "dizzy", until: now + ms + LAND_MS + DIZZY_MS },
        ];
        prof.next = now + ms + LAND_MS + DIZZY_MS;
      }
    } else if (prof.down) {
      if (!prof.fx.length) {
        const back = respawn(g.grid, dropped(g.grid, g.piece));
        if (back) {
          Object.assign(prof, {
            w: back,
            down: false,
            dropIn: 2,
            viewY: -3,
            xMs: 0,
            yMs: 0,
            act: "idle",
          });
        } else {
          prof.fx = [{ mood: "squash", until: now + 600 }]; // No room: try again soon.
        }
      }
    } else if (!prof.fx.length && now >= prof.next) {
      const landing = dropped(g.grid, g.piece);
      if (covers(landing, prof.w)) {
        const close = landing.y - g.piece.y <= CLOSE_ROWS;
        place(
          walk(g.grid, prof.w, landing),
          close ? RUN_MS : HURRY_MS,
          close ? "panic" : "worry",
        );
      } else if (!prof.w.climbing && prof.act !== "idle" && Math.random() < 0.18) {
        // Now and then he stops to look around.
        prof.act = "idle";
        prof.xMs = 0;
        prof.yMs = 0;
        prof.next = now + 1200 + Math.random() * 1600;
      } else {
        place(walk(g.grid, prof.w, landing), STROLL_MS, "walk");
      }
    }
    return was !== `${moodOf(prof)} ${prof.viewY} ${prof.w.x}`;
  };

  /** Stars from his cell to the score, in the game box's pixels. */
  const coins = (at: Walker): Omit<Effect, "id">[] => {
    const box = machine.current?.getBoundingClientRect();
    const well = wellBox.current?.getBoundingClientRect();
    const score = scoreBox.current?.getBoundingClientRect();
    if (!box || !well || !score) return [];
    const size = cell.current;
    const x = well.left - box.left + (at.x + 0.5) * size;
    const y = well.top - box.top + (at.y + 0.5) * size;
    const toX = score.left - box.left + score.width / 2;
    const toY = score.top - box.top + score.height / 2;
    return Array.from({ length: 5 }, (_, index) => ({
      type: "coin" as const,
      x,
      y,
      dx: toX - x,
      dy: toY - y,
      spin: index,
    }));
  };

  const settle = () => {
    const now = performance.now();
    const prof = g.prof;
    const squashed = prof !== null && !prof.down && covers(g.piece, prof.w);
    // The rows as they were, piece included, for the cleared rows' flying faces.
    const stamped = g.grid.map((row) => [...row]);
    for (const [x, y] of cellsOf(g.piece)) stamped[y][x] = g.piece.kind;
    const result = lock(g.grid, g.piece);
    g.grid = result.grid;
    const cleared = result.gone.length;
    const before = levelOf(g.lines);
    g.lines += cleared;
    g.score += LINE_POINTS[cleared] * before;
    if (cleared) g.lastGain = "lines";

    if (cleared) {
      const size = cell.current;
      addEffects(
        result.gone.flatMap((y) => [
          { type: "row" as const, x: 0, y },
          ...stamped[y].map((kind, x) => ({
            type: "shard" as const,
            x,
            y,
            kind: kind ?? 0,
            dx: (x - (COLS - 1) / 2) * size * (0.5 + Math.random() * 0.8),
            dy: -size * (1.5 + Math.random() * 2.5),
            spin: (Math.random() - 0.5) * 720,
          })),
        ]),
      );
      if (cleared === 4) shakeWell();
    }

    if (prof && !prof.down && !squashed && cleared) {
      const moved = afterClear(g.grid, prof.w, result.gone);
      if (moved.y !== prof.w.y)
        place(moved, 0, prof.act === "climb" ? "idle" : prof.act);
    }
    // Sealed in with no way up counts as squashed: he'd be out of the game otherwise.
    const buried =
      prof !== null && !prof.down && !squashed && !canReachTop(g.grid, prof.w);
    if (prof && (squashed || buried)) {
      if (squashed) {
        // Flat under the piece; he moves down with it if rows below clear.
        const below = result.gone.filter((y) => y > prof.w.y).length;
        prof.w = { ...prof.w, y: prof.w.y + below };
      }
      Object.assign(prof, {
        down: true,
        viewY: prof.w.y,
        xMs: 0,
        yMs: 0,
        fx: [{ mood: "squash", until: now + SQUASH_MS }],
      });
      g.score += SQUASH_POINTS;
      g.lastGain = "squash";
      g.hitStop = now + HIT_STOP_MS;
      shakeWell();
      addEffects([
        { type: "dust", x: prof.w.x, y: prof.w.y },
        { type: "bonus", x: prof.w.x, y: prof.w.y },
        ...coins(prof.w),
      ]);
    }
    g.canHold = true;
    enter(take());
    redraw((n) => n + 1);
  };

  /* ---------- starting ---------- */

  const start = () => {
    const picked = chosen
      .map((id) => members.find((member) => member.id === id))
      .filter((member): member is Candidate => Boolean(member));
    if (!professor || picked.length === 0 || !name) return;
    rememberName(name);
    faces.current = picked;
    cell.current = cellSize();
    const now = performance.now();
    Object.assign(g, {
      grid: emptyGrid(),
      queue: [],
      hold: null,
      canHold: true,
      score: 0,
      lines: 0,
      pieces: 0,
      hitStop: 0,
    });
    g.queue = bag();
    enter(take());
    // He starts strolling on the floor, off to one side of the first piece.
    const walker = respawn(g.grid, dropped(g.grid, g.piece))!;
    g.prof = {
      w: walker,
      down: false,
      dropIn: 0,
      viewY: walker.y,
      xMs: 0,
      yMs: 0,
      yEase: EASE_HOP,
      act: "idle",
      fx: [],
      next: now + 800,
      stride: STROLL_MS,
    };
    setSaved(null);
    setPaused(false);
    setEffects([]);
    setPhase("play");
    redraw((n) => n + 1);
  };

  /* ---------- moving ---------- */

  const playing = phase === "play" && !paused;

  /** Tries a move; a piece resting on the stack gets a little more time per move. */
  const tryMove = (next: Piece | null) => {
    if (!next || !fits(g.grid, next)) return false;
    g.piece = next;
    if (g.landedAt !== null && g.resets < LOCK_RESETS) {
      g.landedAt = performance.now();
      g.resets += 1;
    }
    redraw((n) => n + 1);
    return true;
  };

  const act = (action: "left" | "right" | "cw" | "ccw" | "down" | "drop" | "hold") => {
    if (!playing) return;
    const p = g.piece;
    if (action === "left") tryMove({ ...p, x: p.x - 1 });
    else if (action === "right") tryMove({ ...p, x: p.x + 1 });
    else if (action === "cw" || action === "ccw")
      tryMove(rotate(g.grid, p, action === "cw" ? 1 : -1));
    else if (action === "down") {
      if (tryMove({ ...p, y: p.y + 1 })) g.lastFall = performance.now();
    } else if (action === "drop") {
      g.piece = dropped(g.grid, p);
      settle();
    } else if (action === "hold" && g.canHold) {
      const held = g.hold;
      g.hold = p.kind;
      g.canHold = false;
      enter(held ?? take());
      redraw((n) => n + 1);
    }
  };

  // Gravity, and locking a piece that has rested long enough.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    g.lastFall = performance.now();
    if (g.landedAt !== null) g.landedAt = performance.now();
    const tick = (now: number) => {
      if (live(now)) redraw((n) => n + 1);
      const below = { ...g.piece, y: g.piece.y + 1 };
      if (now < g.hitStop) {
        // The freeze on impact: the next piece waits too.
        g.lastFall = now;
        if (g.landedAt !== null) g.landedAt = now;
      } else if (fits(g.grid, below)) {
        g.landedAt = null;
        if (now - g.lastFall >= gravityOf(levelOf(g.lines))) {
          g.piece = below;
          g.lastFall = now;
          redraw((n) => n + 1);
        }
      } else {
        g.landedAt ??= now;
        if (now - g.landedAt >= LOCK_MS) settle();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // The loop reads the game through refs; it only restarts on play/pause.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  // Keyboard. Esc ends; P pauses.
  useEffect(() => {
    const keys: Record<string, Parameters<typeof act>[0]> = {
      ArrowLeft: "left",
      ArrowRight: "right",
      ArrowDown: "down",
      ArrowUp: "cw",
      x: "cw",
      z: "ccw",
      " ": "drop",
      c: "hold",
      Shift: "hold",
    };
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement | null)?.closest("input")) return;
      if (event.key === "Escape") onExit();
      if (phase !== "play") return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if (key === "p") {
        setPaused((on) => !on);
        return;
      }
      const action = keys[key];
      if (!action) return;
      event.preventDefault();
      act(action);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Touch buttons, the main controls on a phone. Held, ◀ ▶ ▼ repeat (after a
  // short wait, like a game pad). Each finger repeats on its own, so holding ▶
  // while tapping ⟳ keeps moving. The button keeps the finger even if it slides
  // off, and a long press is never taken as a right-click.
  const held = useRef(new Map<number, number>());
  useEffect(() => {
    const timers = held.current;
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, []);
  const release = (event: React.PointerEvent<HTMLButtonElement>) => {
    window.clearTimeout(held.current.get(event.pointerId));
    held.current.delete(event.pointerId);
    delete event.currentTarget.dataset.down;
  };
  const press = (action: Parameters<typeof act>[0], repeatMs?: number) => ({
    onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.dataset.down = "";
      act(action);
      if (repeatMs === undefined) return;
      const { pointerId } = event;
      const again = (delay: number) => {
        held.current.set(
          pointerId,
          window.setTimeout(() => {
            act(action);
            again(repeatMs);
          }, delay),
        );
      };
      again(REPEAT_AFTER_MS);
    },
    onPointerUp: release,
    onPointerCancel: release,
    onLostPointerCapture: release,
    onContextMenu: (event: React.MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
    },
  });

  const quitHome = () => {
    onExit();
    navigate(localize("/"));
    window.scrollTo(0, 0);
  };

  /* ---------- drawing ---------- */

  const size = cell.current;
  const photoOf = (kind: number) =>
    faces.current[kind % Math.max(1, faces.current.length)]?.src;

  // What each square shows: the stack, the ghost (where a drop lands), the piece.
  const shown: { kind: number; ghost?: boolean; live?: boolean }[][] = g.grid.map(
    (row) => row.map((kind) => (kind === null ? { kind: NaN } : { kind })),
  );
  if (phase === "play" || phase === "over") {
    for (const [x, y] of cellsOf(dropped(g.grid, g.piece)))
      shown[y][x] = { kind: g.piece.kind, ghost: true };
    for (const [x, y] of cellsOf(g.piece))
      if (y >= 0) shown[y][x] = { kind: g.piece.kind, live: true };
  }

  const square = (kind: number, ghost = false, px = size, live = false) =>
    Number.isNaN(kind) ? (
      <span className={styles.empty} />
    ) : (
      <span
        className={`${styles.block} ${ghost ? styles.ghost : ""} ${live ? styles.live : ""}`}
        style={
          {
            width: px,
            height: px,
            ["--ring" as string]: COLORS[kind],
          } as CSSProperties
        }
      >
        {!ghost && <img src={photoOf(kind)} alt="" draggable={false} />}
      </span>
    );

  const mini = (kind: number | null, key?: number, dim = false) => {
    const px = Math.round(size * 0.55);
    // Shapes sit at the top of their box (the I is in its second row): lift them.
    const raw = kind === null ? [] : cellsOf({ ...spawn(kind), x: 0, y: 0 });
    const top = Math.min(...raw.map(([, y]) => y));
    const cells = raw.map(([x, y]) => [x, y - top]);
    return (
      <div
        key={key}
        className={`${styles.mini} ${dim ? styles.used : ""}`}
        style={{
          width: px * 4,
          height: px * (1 + Math.max(0, ...cells.map(([, y]) => y))),
        }}
      >
        {kind !== null &&
          cells.map(([x, y]) => (
            <span
              key={`${x},${y}`}
              style={{ position: "absolute", left: x * px, top: y * px }}
            >
              {square(kind, false, px)}
            </span>
          ))}
      </div>
    );
  };

  const prof = g.prof;

  return createPortal(
    <div
      ref={dialog}
      className={`${styles.overlay} ${phase === "leave" ? styles.fading : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={t("play.tetris")}
      onContextMenu={(event) => {
        event.preventDefault();
        onMenu(event.clientX, event.clientY);
      }}
    >
      {phase === "pick" || (phase === "leave" && faces.current.length === 0) ? (
        <div className={styles.picker}>
          <button
            type="button"
            className={styles.close}
            aria-label={t("tetris.exit")}
            onClick={onExit}
          >
            ×
          </button>
          <p className={styles.heading}>🧱 {t("tetris.pickHeading")}</p>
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
            {t("tetris.pickRule", { max: MAX_PICK })}
            <strong>
              {t("tetris.picked", { picked: chosen.length, max: MAX_PICK })}
            </strong>
          </p>
          <div className={styles.pickBody}>
            <ul className={styles.roster}>
              {professor && (
                <li>
                  <span className={`${styles.pick} ${styles.pickProf}`}>
                    <img src={professor.src} alt="" />
                    <span className={styles.pickName}>{professor.name}</span>
                    <span className={styles.pickTag}>🚶 {t("tetris.walker")}</span>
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
          <p className={styles.help}>{t("tetris.help")}</p>
          <div className={styles.actions}>
            <button
              type="button"
              onClick={() =>
                setChosen(
                  [...members]
                    .map((member) => ({ member, key: Math.random() }))
                    .sort((a, b) => a.key - b.key)
                    .slice(0, MAX_PICK)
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
              disabled={chosen.length === 0 || !professor || !name}
              title={name ? undefined : t("play.needName")}
              onClick={start}
            >
              {t("tetris.start")}
            </button>
          </div>
        </div>
      ) : (
        <div ref={machine} className={styles.machine}>
          <header className={styles.top}>
            <p className={styles.heading}>🧱 {name}</p>
            <p className={styles.score}>
              <span>{t("tetris.score")}</span>
              <strong
                ref={scoreBox}
                key={g.score}
                className={
                  !g.score
                    ? undefined
                    : g.lastGain === "squash"
                      ? styles.jackpot
                      : styles.pulse
                }
              >
                {g.score}
              </strong>
            </p>
            <button type="button" className={styles.quit} onClick={quitHome}>
              ⏹ {t("play.quitHome")}
            </button>
            <button
              type="button"
              className={styles.closeSmall}
              aria-label={t("tetris.exit")}
              onClick={onExit}
            >
              ×
            </button>
          </header>
          <div className={styles.play}>
            <div
              ref={wellBox}
              className={`${styles.well} ${shake ? styles[`shake${shake.toUpperCase()}`] : ""}`}
              style={{ gridTemplateColumns: `repeat(${COLS}, ${size}px)` }}
            >
              {shown.flatMap((row, y) =>
                row.map((at, x) => (
                  <span key={`${x},${y}`} style={{ width: size, height: size }}>
                    {square(at.kind, at.ghost, size, at.live)}
                  </span>
                )),
              )}
              {prof && professor && (
                <div className={styles.walkers}>
                  <div className={moodOf(prof) === "squash" ? styles.over : undefined}>
                    <Professor
                      photo={professor.src}
                      unit={size}
                      x={prof.w.x * size}
                      y={prof.viewY * size}
                      xMs={prof.xMs}
                      yMs={prof.yMs}
                      yEase={prof.yEase}
                      dir={prof.w.dir}
                      mood={moodOf(prof)}
                      stride={prof.stride}
                      paused={paused || phase !== "play"}
                    />
                  </div>
                </div>
              )}
              {effects.map((effect) =>
                effect.type === "row" ? (
                  <span
                    key={effect.id}
                    className={styles.rowFlash}
                    style={{ top: effect.y * size, height: size }}
                  />
                ) : effect.type === "bonus" ? (
                  <span
                    key={effect.id}
                    className={styles.bonus}
                    style={{
                      left: (effect.x + 0.5) * size,
                      top: (effect.y + 0.5) * size,
                      ["--u" as string]: `${size}px`,
                    }}
                    aria-hidden="true"
                  >
                    <span className={styles.ring} />
                    {Array.from({ length: 8 }, (_, ray) => (
                      <span
                        key={ray}
                        className={styles.ray}
                        style={{ rotate: `${ray * 45 + 22.5}deg` }}
                      />
                    ))}
                    <b className={styles.points}>+{SQUASH_POINTS}</b>
                  </span>
                ) : effect.type === "coin" ? null : effect.type === "dust" ? (
                  <span
                    key={effect.id}
                    className={styles.dust}
                    style={{
                      left: effect.x * size,
                      top: effect.y * size,
                      width: size,
                      height: size,
                    }}
                  >
                    <i />
                    <i />
                  </span>
                ) : (
                  <span
                    key={effect.id}
                    className={styles.shard}
                    style={
                      {
                        left: effect.x * size,
                        top: effect.y * size,
                        "--dx": `${effect.dx}px`,
                        "--dy": `${effect.dy}px`,
                        "--fall": `${size * 9}px`,
                        "--spin": `${effect.spin}deg`,
                      } as CSSProperties
                    }
                  >
                    {square(effect.kind!)}
                  </span>
                ),
              )}
              {paused && phase === "play" && (
                <p className={styles.pausedNote}>{t("tetris.paused")}</p>
              )}
            </div>
            <aside className={styles.side}>
              <p className={styles.label}>{t("tetris.hold")}</p>
              {mini(g.hold, undefined, !g.canHold)}
              <p className={styles.label}>{t("tetris.next")}</p>
              {upcoming().map((kind, index) => mini(kind, index))}
              <dl className={styles.stats}>
                <dt>{t("tetris.level")}</dt>
                <dd key={level} className={level > 1 ? styles.pulse : undefined}>
                  {level}
                </dd>
                <dt>{t("tetris.lines")}</dt>
                <dd>{g.lines}</dd>
              </dl>
              <button
                type="button"
                className={styles.pause}
                disabled={phase !== "play"}
                onClick={() => setPaused((on) => !on)}
              >
                {paused ? `▶ ${t("tetris.resume")}` : `⏸ ${t("tetris.pause")}`}
              </button>
            </aside>

            {phase === "over" && (
              <div className={styles.result} role="alertdialog">
                <p className={styles.resultHeading}>{t("tetris.lost")}</p>
                <p className={styles.resultLine}>
                  {t("tetris.resultLine", { name, score: g.score, lines: g.lines })}
                </p>
                <p className={styles.place}>
                  {saved
                    ? saved.place
                      ? t("play.place", { place: saved.place })
                      : t("play.offBoard")
                    : t("play.saving")}
                </p>
                <Ranking board={saved} highlight={saved?.place ?? null} />
                <div className={styles.actions}>
                  <button type="button" onClick={quitHome}>
                    {t("play.home")}
                  </button>
                  <button type="button" onClick={() => setPhase("pick")}>
                    {t("tetris.repick")}
                  </button>
                  <button type="button" className={styles.startButton} onClick={start}>
                    {t("play.again")}
                  </button>
                </div>
              </div>
            )}
          </div>
          {effects
            .filter((effect) => effect.type === "coin")
            .map((effect) => (
              <span
                key={effect.id}
                className={styles.coin}
                style={
                  {
                    left: effect.x,
                    top: effect.y,
                    "--dx": `${effect.dx}px`,
                    "--dy": `${effect.dy}px`,
                    "--spread": `${(effect.spin! - 2) * size * 0.9}px`,
                    "--u": `${size}px`,
                    animationDelay: `${effect.spin! * 60}ms`,
                  } as CSSProperties
                }
                aria-hidden="true"
              >
                <i />
              </span>
            ))}
          <div className={styles.pad} role="group" aria-label={t("tetris.controls")}>
            {/* Left thumb moves, right thumb turns, drops and holds. */}
            <div className={styles.padSide}>
              <button
                type="button"
                aria-label={t("tetris.left")}
                {...press("left", MOVE_REPEAT_MS)}
              >
                ◀
              </button>
              <button
                type="button"
                aria-label={t("tetris.down")}
                {...press("down", DROP_REPEAT_MS)}
              >
                ▼
              </button>
              <button
                type="button"
                aria-label={t("tetris.right")}
                {...press("right", MOVE_REPEAT_MS)}
              >
                ▶
              </button>
            </div>
            <div className={styles.padSide}>
              <button type="button" aria-label={t("tetris.hold")} {...press("hold")}>
                ⇄
              </button>
              <button type="button" aria-label={t("tetris.drop")} {...press("drop")}>
                ⤓
              </button>
              <button
                type="button"
                className={styles.turn}
                aria-label={t("tetris.turn")}
                {...press("cw")}
              >
                ⟳
              </button>
            </div>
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
  board: TetrisBoard | null;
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
              <span className={styles.rankName}>{entry.name}</span>
              <span className={styles.rankLines}>
                {t("tetris.linesShort", { count: entry.lines })}
              </span>
              <span>{entry.score}</span>
            </li>
          ))}
        </ol>
      )}
      {board && (
        <p className={styles.rankingNote}>
          {t(board.shared ? "tetris.sharedBoard" : "tetris.localBoard")}
        </p>
      )}
    </section>
  );
}
