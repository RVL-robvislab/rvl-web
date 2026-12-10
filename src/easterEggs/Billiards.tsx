import {
  type CSSProperties,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useLocalizedPath } from "../i18n/useLocalizedPath";
import SantaHat from "./SantaHat";
import { isChristmasSeason } from "./season";
import {
  type Board,
  loadBoard,
  rememberName,
  rememberedName,
  saveScore,
} from "./leaderboard";
import styles from "./Billiards.module.css";

/*
 * Billiards with the lab. First the player picks the balls: the professor
 * (`data-ball="cue"`) is always the cue ball, and members (`data-ball`
 * photos on the page) fill a regulation rack — 9-ball (9 balls, diamond),
 * 10-ball (10, triangle) or 8-ball (15, triangle). Then the table is the
 * window: drag back from the professor and let go to shoot; the score panel
 * in the top-right shows how hard you are pulling. A member who drops into one
 * of the six pockets scores a point and stays out of the game. The game ends
 * when the table is cleared (win) or the professor drops in (lose); either way
 * the score goes on the leaderboard (see ./leaderboard.ts) under the name the
 * player typed, and they can rack the same balls again. "Quit" ends the game at
 * any time and goes to the home page.
 *
 * The real photos are hidden while the game runs and copies roll around
 * instead. When the game ends (or is reset) the copies roll back to where the
 * photos are and the photos reappear, so the page looks exactly as before.
 */

type Phase = "pick" | "enter" | "play" | "leave";
type BallState = "play" | "sinking" | "appearing" | "gone";

interface Candidate {
  id: string;
  cue: boolean;
  name: string;
  src: string;
  photo: HTMLImageElement;
}

interface Ball extends Candidate {
  /** 1–15 for object balls, 0 for the cue ball. */
  number: number;
  r: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  homeX: number;
  homeY: number;
  state: BallState;
  /** Seconds into sinking / appearing. */
  t: number;
  pocketX: number;
  pocketY: number;
}

interface Table {
  left: number;
  top: number;
  right: number;
  bottom: number;
  pockets: { x: number; y: number }[];
  pocketR: number;
}

const RAIL = 16; // wooden rail width, px
const MORPH_MS = 550;
const SINK_S = 0.35;
const APPEAR_S = 0.3;
const MAX_DRAG = 220;
const MAX_SHOT = 1700; // px/s
const RESTITUTION = 0.95;
const CUSHION = 0.82;

function makeTable(): Table {
  const left = RAIL;
  const top = RAIL;
  const right = window.innerWidth - RAIL;
  const bottom = window.innerHeight - RAIL;
  const base = ballRadius();
  const inset = 6;
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;
  const wide = right - left >= bottom - top;
  return {
    left,
    top,
    right,
    bottom,
    pocketR: base * 1.6,
    pockets: [
      { x: left + inset, y: top + inset },
      { x: right - inset, y: top + inset },
      { x: left + inset, y: bottom - inset },
      { x: right - inset, y: bottom - inset },
      // The two middle pockets sit on the long sides.
      wide ? { x: cx, y: top + inset - 4 } : { x: left + inset - 4, y: cy },
      wide ? { x: cx, y: bottom - inset + 4 } : { x: right - inset + 4, y: cy },
    ],
  };
}

function ballRadius() {
  return Math.max(
    18,
    Math.min(34, Math.min(window.innerWidth, window.innerHeight) / 22),
  );
}

/** Regulation games: how many object balls, and how they are racked. */
export const GAMES = {
  9: { rows: [1, 2, 3, 2, 1], special: { 1: 0, 9: 4 } },
  10: { rows: [1, 2, 3, 4], special: { 1: 0, 10: 4 } },
  15: { rows: [1, 2, 3, 4, 5], special: { 1: 0, 8: 4 } },
} as const satisfies Record<
  number,
  { rows: readonly number[]; special: Record<number, number> }
>;
export type GameSize = keyof typeof GAMES;

/** Pool-ball colours; 9–15 are the striped versions of 1–7. */
const BALL_COLORS = [
  "#f5c400",
  "#1f4fd1",
  "#d62828",
  "#5b2a86",
  "#f07f13",
  "#1b8a3a",
  "#7a1f1f",
  "#111111",
];

function ballColor(number: number) {
  return BALL_COLORS[number === 8 ? 7 : number > 8 ? number - 9 : number - 1];
}

/** Every member photo laid out on the page, and the professor's. */
function gatherCandidates(): Candidate[] {
  return [...document.querySelectorAll<HTMLImageElement>("img[data-ball]")]
    .filter((photo) => photo.getClientRects().length > 0)
    .map((photo) => ({
      id: photo.dataset.ballId ?? photo.src,
      cue: photo.dataset.ball === "cue",
      name: photo.dataset.name ?? "",
      src: photo.currentSrc || photo.src,
      photo,
    }));
}

/*
 * Rack the chosen members (in the order they were picked → ball numbers) at
 * the foot of the table, the professor on the head spot. Each ball's rack
 * spot is its "home", where it returns after a pocket. On a tall screen the
 * table is turned: the rack points down the screen.
 */
function rackBalls(cue: Candidate, chosen: Candidate[], size: GameSize, table: Table) {
  // A full 15-ball rack is wide: slightly smaller balls keep it clear of the score.
  const r = ballRadius() * (size === 15 ? 0.85 : 1);
  const width = table.right - table.left;
  const height = table.bottom - table.top;
  const wide = width >= height;
  const d = r * 2 + 1;
  const { rows, special } = GAMES[size];
  // Slots in rack order: row by row from the apex.
  const slots: { x: number; y: number }[] = [];
  const foot = wide
    ? { x: table.left + width * 0.62, y: table.top + height / 2 }
    : { x: table.left + width / 2, y: table.top + height * 0.6 };
  rows.forEach((count, row) => {
    for (let j = 0; j < count; j += 1) {
      const along = row * d * 0.866;
      const across = (j - (count - 1) / 2) * d;
      slots.push(
        wide
          ? { x: foot.x + along, y: foot.y + across }
          : { x: foot.x + across, y: foot.y + along },
      );
    }
  });
  // Ball numbers to slots: the game's key balls on their usual spots, the rest in order.
  const slotOf = new Map<number, number>();
  for (const [number, slot] of Object.entries(special))
    slotOf.set(Number(number), slot);
  const free = slots
    .map((_, index) => index)
    .filter((index) => ![...slotOf.values()].includes(index));
  for (let number = 1; number <= size; number += 1) {
    if (!slotOf.has(number)) slotOf.set(number, free.shift() ?? 0);
  }
  const head = wide
    ? { x: table.left + width * 0.25, y: table.top + height / 2 }
    : { x: table.left + width / 2, y: table.top + height * 0.3 };
  const make = (
    candidate: Candidate,
    number: number,
    at: { x: number; y: number },
  ): Ball => ({
    ...candidate,
    number,
    r: number === 0 ? r * 1.2 : r,
    x: at.x,
    y: at.y,
    vx: 0,
    vy: 0,
    homeX: at.x,
    homeY: at.y,
    state: "play",
    t: 0,
    pocketX: 0,
    pocketY: 0,
  });
  return [
    make(cue, 0, head),
    ...chosen.map((candidate, index) =>
      make(candidate, index + 1, slots[slotOf.get(index + 1) ?? index]),
    ),
  ];
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export default function Billiards({
  leaving,
  onLeft,
  onMenu,
  onExit,
}: {
  /** Set by the owner to end the game; balls roll home, then `onLeft` runs. */
  leaving: boolean;
  onLeft: () => void;
  /** Right-click on the table: open the professor's menu at that spot. */
  onMenu: (x: number, y: number) => void;
  /** The × button or Esc. */
  onExit: () => void;
}) {
  const { t } = useTranslation();
  const table = useRef<Table>(makeTable());
  const balls = useRef<Ball[]>([]);
  const nodes = useRef(new Map<string, HTMLDivElement>());
  const [list, setList] = useState<Ball[]>([]);
  const [phase, setPhase] = useState<Phase>("pick");
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [size, setSize] = useState<GameSize>(9);
  const [chosen, setChosen] = useState<string[]>([]);
  const [, redraw] = useState(0);
  const [score, setScore] = useState({ points: 0, shots: 0 });
  /** Same numbers, readable from inside the animation loop. */
  const tally = useRef({ points: 0, shots: 0 });
  const [player, setPlayer] = useState(rememberedName);
  /** How the game ended, and where the score landed. */
  const [result, setResult] = useState<{ won: boolean; board: Board | null } | null>(
    null,
  );
  const over = useRef(false);
  const [board, setBoard] = useState<Board | null>(null);
  const [santa] = useState(isChristmasSeason);
  /** How far the score panel has been dragged from its corner (remembered). */
  const [panelShift, setPanelShift] = useState(readPanelShift);
  const panelDrag = useRef<{
    pointer: number;
    startX: number;
    startY: number;
    shift: { x: number; y: number };
    box: DOMRect;
  } | null>(null);
  const navigate = useNavigate();
  const localize = useLocalizedPath();
  const [news, setNews] = useState<{ text: string; key: number } | null>(null);
  const [aim, setAim] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    power: number;
  } | null>(null);
  const aiming = useRef(false);
  /** Strength of the last shot, shown after letting go. */
  const [lastPower, setLastPower] = useState(0);

  // Find the photos and lock the page scroll; the photos stay put until the game starts.
  useLayoutEffect(() => {
    setCandidates(gatherCandidates());
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      for (const ball of balls.current) ball.photo.style.visibility = "";
      root.style.overflow = overflow;
    };
  }, []);

  const professor = candidates.find((candidate) => candidate.cue);
  const members = candidates.filter((candidate) => !candidate.cue);

  const toggle = (id: string) =>
    setChosen((picked) =>
      picked.includes(id)
        ? picked.filter((other) => other !== id)
        : picked.length < size
          ? [...picked, id]
          : picked,
    );

  const pickRandom = () =>
    setChosen(
      [...members]
        .map((member) => ({ member, key: Math.random() }))
        .sort((a, b) => a.key - b.key)
        .slice(0, size)
        .map(({ member }) => member.id),
    );

  // The leaderboard for the game type being picked.
  useEffect(() => {
    if (phase !== "pick") return;
    let current = true;
    setBoard(null);
    loadBoard(size).then((loaded) => current && setBoard(loaded));
    return () => {
      current = false;
    };
  }, [phase, size]);

  const name = player.trim().slice(0, 20);

  const start = () => {
    if (!professor || chosen.length !== size || !name) return;
    rememberName(name);
    resetScore();
    const picked = chosen
      .map((id) => members.find((member) => member.id === id))
      .filter((member): member is Candidate => Boolean(member));
    const racked = rackBalls(professor, picked, size, table.current);
    balls.current = racked;
    for (const ball of racked) ball.photo.style.visibility = "hidden";
    setList(racked);
    setPhase("enter");
  };

  // Draw every ball where the simulation says it is.
  const paint = useCallback(() => {
    for (const ball of balls.current) {
      const node = nodes.current.get(ball.id);
      if (!node) continue;
      let scale = 1;
      let x = ball.x;
      let y = ball.y;
      if (ball.state === "sinking") {
        const k = Math.min(1, ball.t / SINK_S);
        scale = 1 - k;
        x = ball.x + (ball.pocketX - ball.x) * k;
        y = ball.y + (ball.pocketY - ball.y) * k;
      } else if (ball.state === "gone") {
        scale = 0;
      } else if (ball.state === "appearing") {
        const k = Math.min(1, ball.t / APPEAR_S);
        scale = k < 0.7 ? (k / 0.7) * 1.15 : 1.15 - ((k - 0.7) / 0.3) * 0.15;
      }
      node.style.width = `${ball.r * 2}px`;
      node.style.height = `${ball.r * 2}px`;
      node.style.transform = `translate(${x - ball.r}px, ${y - ball.r}px) scale(${scale})`;
    }
  }, []);

  // Photos → balls: start each copy over its photo, then glide to the table.
  useLayoutEffect(() => {
    if (phase !== "enter" || list.length === 0) return;
    for (const ball of list) {
      const node = nodes.current.get(ball.id);
      if (!node) continue;
      const box = ball.photo.getBoundingClientRect();
      node.style.width = `${box.width}px`;
      node.style.height = `${box.height}px`;
      node.style.transform = `translate(${box.left}px, ${box.top}px)`;
    }
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        for (const node of nodes.current.values()) node.classList.add(styles.morphing);
        paint();
      });
    });
    const timer = window.setTimeout(() => {
      for (const node of nodes.current.values()) node.classList.remove(styles.morphing);
      setPhase("play");
    }, MORPH_MS + 40);
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
      window.clearTimeout(timer);
    };
  }, [phase, list, paint]);

  // Balls → photos when the game ends.
  useEffect(() => {
    if (!leaving) return;
    if (phase === "pick") {
      setPhase("leave");
      const timer = window.setTimeout(onLeft, 300);
      return () => window.clearTimeout(timer);
    }
    setPhase("leave");
    setAim(null);
    aiming.current = false;
    for (const ball of balls.current) {
      const node = nodes.current.get(ball.id);
      if (!node) continue;
      const box = ball.photo.getBoundingClientRect();
      node.classList.add(styles.morphing);
      node.style.width = `${box.width}px`;
      node.style.height = `${box.height}px`;
      node.style.transform = `translate(${box.left}px, ${box.top}px)`;
    }
    const timer = window.setTimeout(onLeft, MORPH_MS + 40);
    return () => window.clearTimeout(timer);
    // Only when `leaving` turns on; the phase at that moment decides how.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving, onLeft]);

  // The physics loop.
  useEffect(() => {
    if (phase !== "play") return;
    let frame = 0;
    let last = performance.now();

    const pocketed = (ball: Ball) => {
      if (over.current) return;
      if (ball.cue) {
        // The professor in a pocket: game lost.
        setNews({ text: t("play.scratch"), key: performance.now() });
        finishRef.current(false);
        return;
      }
      tally.current.points += 1;
      setScore({ ...tally.current });
      setNews({
        text: t("play.pocketed", { name: ball.name }),
        key: performance.now(),
      });
      // Still on the table: not pocketed, and not dropping in right now.
      const left = balls.current.filter(
        (other) =>
          !other.cue && (other.state === "play" || other.state === "appearing"),
      );
      if (left.length === 0) finishRef.current(true);
    };

    const step = (dt: number) => {
      const tb = table.current;
      const all = balls.current;
      for (const ball of all) {
        if (ball.state === "gone") continue;
        if (ball.state === "sinking") {
          ball.t += dt;
          if (ball.t >= SINK_S) {
            // A pocketed ball is out for the rest of the game.
            ball.state = "gone";
            ball.x = ball.pocketX;
            ball.y = ball.pocketY;
          }
          continue;
        }
        if (ball.state === "appearing") {
          ball.t += dt;
          if (ball.t >= APPEAR_S) ball.state = "play";
        }
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        // Cloth friction: a little proportional drag plus a steady slowdown.
        const speed = Math.hypot(ball.vx, ball.vy);
        if (speed > 0) {
          const next = Math.max(0, speed * Math.exp(-0.8 * dt) - 60 * dt);
          const k = next < 4 ? 0 : next / speed;
          ball.vx *= k;
          ball.vy *= k;
        }
        // Pockets.
        if (ball.state === "play") {
          const pocket = tb.pockets.find(
            (p) => Math.hypot(p.x - ball.x, p.y - ball.y) < tb.pocketR,
          );
          if (pocket) {
            ball.state = "sinking";
            ball.t = 0;
            ball.pocketX = pocket.x;
            ball.pocketY = pocket.y;
            ball.vx = 0;
            ball.vy = 0;
            pocketed(ball);
            continue;
          }
        }
        // Cushions.
        if (ball.x - ball.r < tb.left) {
          ball.x = tb.left + ball.r;
          ball.vx = Math.abs(ball.vx) * CUSHION;
        } else if (ball.x + ball.r > tb.right) {
          ball.x = tb.right - ball.r;
          ball.vx = -Math.abs(ball.vx) * CUSHION;
        }
        if (ball.y - ball.r < tb.top) {
          ball.y = tb.top + ball.r;
          ball.vy = Math.abs(ball.vy) * CUSHION;
        } else if (ball.y + ball.r > tb.bottom) {
          ball.y = tb.bottom - ball.r;
          ball.vy = -Math.abs(ball.vy) * CUSHION;
        }
      }
      // Ball against ball.
      for (let i = 0; i < all.length; i += 1) {
        const a = all[i];
        if (a.state === "sinking" || a.state === "gone") continue;
        for (let j = i + 1; j < all.length; j += 1) {
          const b = all[j];
          if (b.state === "sinking" || b.state === "gone") continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.01;
          const overlap = a.r + b.r - dist;
          if (overlap <= 0) continue;
          const nx = dx / dist;
          const ny = dy / dist;
          const ma = a.r * a.r;
          const mb = b.r * b.r;
          // Push apart in proportion to mass.
          a.x -= nx * overlap * (mb / (ma + mb));
          a.y -= ny * overlap * (mb / (ma + mb));
          b.x += nx * overlap * (ma / (ma + mb));
          b.y += ny * overlap * (ma / (ma + mb));
          const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (closing >= 0) continue;
          const impulse = (-(1 + RESTITUTION) * closing) / (1 / ma + 1 / mb);
          a.vx -= (impulse / ma) * nx;
          a.vy -= (impulse / ma) * ny;
          b.vx += (impulse / mb) * nx;
          b.vy += (impulse / mb) * ny;
        }
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const steps = 4;
      for (let s = 0; s < steps; s += 1) step(dt / steps);
      paint();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [phase, paint, t]);

  // Esc ends the game; resizing rebuilds the table around the balls.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onExit();
    };
    const onResize = () => {
      table.current = makeTable();
      const tb = table.current;
      const [cueBall, ...rest] = balls.current;
      if (cueBall) {
        // New rack spots for the new table size; balls in play stay where they are.
        const spots = rackBalls(cueBall, rest, rest.length as GameSize, tb);
        balls.current.forEach((ball, index) => {
          ball.homeX = spots[index].homeX;
          ball.homeY = spots[index].homeY;
          ball.x = clamp(ball.x, tb.left + ball.r, tb.right - ball.r);
          ball.y = clamp(ball.y, tb.top + ball.r, tb.bottom - ball.r);
        });
      }
      redraw((n) => n + 1);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [onExit]);

  function resetScore() {
    tally.current = { points: 0, shots: 0 };
    setScore({ points: 0, shots: 0 });
    over.current = false;
    setResult(null);
    setNews(null);
    setLastPower(0);
  }

  // Game over: show the result and put the score on the leaderboard.
  const finish = (won: boolean) => {
    if (over.current) return;
    over.current = true;
    aiming.current = false;
    setAim(null);
    setResult({ won, board: null });
    saveScore({
      name,
      game: size,
      pocketed: tally.current.points,
      shots: Math.max(1, tally.current.shots),
    }).then((saved) => setResult((shown) => shown && { ...shown, board: saved }));
  };
  const finishRef = useRef(finish);
  useLayoutEffect(() => {
    finishRef.current = finish;
  });

  // Back to picking balls: the copies go, the photos come back.
  const repick = () => {
    for (const ball of balls.current) ball.photo.style.visibility = "";
    balls.current = [];
    nodes.current.clear();
    setList([]);
    resetScore();
    setPhase("pick");
  };

  // Stop at any time and go to the home page.
  const quitHome = () => {
    onExit();
    navigate(localize("/"));
    window.scrollTo(0, 0);
  };

  // Same balls, same rack, fresh score.
  const rerack = () => {
    for (const ball of balls.current) {
      ball.state = "appearing";
      ball.t = 0;
      ball.x = ball.homeX;
      ball.y = ball.homeY;
      ball.vx = 0;
      ball.vy = 0;
    }
    resetScore();
  };

  const cue = () => balls.current.find((ball) => ball.cue);

  const updateAim = (x: number, y: number) => {
    const ball = cue();
    if (!ball) return;
    const dx = ball.x - x;
    const dy = ball.y - y;
    const length = Math.min(Math.hypot(dx, dy), MAX_DRAG);
    const angle = Math.atan2(dy, dx);
    const reach = ball.r + 30 + length * 1.4;
    setAim({
      x1: ball.x + Math.cos(angle) * ball.r,
      y1: ball.y + Math.sin(angle) * ball.r,
      x2: ball.x + Math.cos(angle) * reach,
      y2: ball.y + Math.sin(angle) * reach,
      power: length / MAX_DRAG,
    });
  };

  const tb = table.current;

  return createPortal(
    <div
      className={`${styles.table} ${phase === "leave" ? styles.fading : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={t("play.billiards")}
      onContextMenu={(event) => {
        event.preventDefault();
        onMenu(event.clientX, event.clientY);
      }}
      onPointerDown={(event) => {
        if (phase !== "play" || event.button !== 0 || over.current) return;
        const ball = cue();
        if (!ball || ball.state === "sinking") return;
        const near =
          Math.hypot(event.clientX - ball.x, event.clientY - ball.y) < ball.r * 1.4;
        if (!near || Math.hypot(ball.vx, ball.vy) > 30) return;
        aiming.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        updateAim(event.clientX, event.clientY);
      }}
      onPointerMove={(event) => {
        if (aiming.current) updateAim(event.clientX, event.clientY);
      }}
      onPointerUp={(event) => {
        if (!aiming.current) return;
        aiming.current = false;
        const ball = cue();
        setAim(null);
        if (!ball) return;
        const dx = ball.x - event.clientX;
        const dy = ball.y - event.clientY;
        const length = Math.min(Math.hypot(dx, dy), MAX_DRAG);
        if (length < 12) return;
        setLastPower(length / MAX_DRAG);
        const speed = (length / MAX_DRAG) * MAX_SHOT;
        const angle = Math.atan2(dy, dx);
        ball.vx = Math.cos(angle) * speed;
        ball.vy = Math.sin(angle) * speed;
        tally.current.shots += 1;
        setScore({ ...tally.current });
      }}
      onPointerCancel={() => {
        aiming.current = false;
        setAim(null);
      }}
    >
      <div className={styles.felt} aria-hidden="true">
        {tb.pockets.map((pocket, index) => (
          <span
            key={index}
            className={styles.pocket}
            style={{
              left: pocket.x - tb.pocketR,
              top: pocket.y - tb.pocketR,
              width: tb.pocketR * 2,
              height: tb.pocketR * 2,
            }}
          />
        ))}
      </div>

      {aim && (
        <svg className={styles.aim} aria-hidden="true">
          <line
            x1={aim.x1}
            y1={aim.y1}
            x2={aim.x2}
            y2={aim.y2}
            strokeDasharray="10 8"
            style={{ opacity: 0.45 + aim.power * 0.55 }}
          />
        </svg>
      )}

      {list.map((ball) => (
        <div
          key={ball.id}
          ref={(node) => {
            if (node) nodes.current.set(ball.id, node);
            else nodes.current.delete(ball.id);
          }}
          className={`${styles.ball} ${ball.cue ? styles.cue : ""}`}
        >
          <img src={ball.src} alt="" draggable={false} />
          {ball.cue && santa && <SantaHat />}
          {ball.number > 0 && (
            <span
              className={`${styles.number} ${ball.number > 8 ? styles.stripe : ""}`}
              style={{ "--ball": ballColor(ball.number) } as CSSProperties}
            >
              {ball.number}
            </span>
          )}
        </div>
      ))}

      {phase === "pick" || (phase === "leave" && list.length === 0) ? (
        <div
          className={styles.picker}
          onPointerDown={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            className={styles.close}
            aria-label={t("play.exit")}
            onClick={onExit}
          >
            ×
          </button>
          <p className={styles.boardHeading}>🎱 {t("play.pickHeading")}</p>
          <label className={styles.nameField}>
            <span>{t("play.playerName")}</span>
            <input
              value={player}
              maxLength={20}
              placeholder={t("play.namePlaceholder")}
              autoComplete="nickname"
              onChange={(event) => setPlayer(event.target.value)}
              onKeyDown={(event) => event.stopPropagation()}
            />
          </label>
          <div
            className={styles.games}
            role="radiogroup"
            aria-label={t("play.gameLabel")}
          >
            {(Object.keys(GAMES).map(Number) as GameSize[]).map((game) => (
              <button
                key={game}
                type="button"
                role="radio"
                aria-checked={size === game}
                disabled={members.length < game}
                className={size === game ? styles.gameOn : ""}
                onClick={() => {
                  setSize(game);
                  setChosen((picked) => picked.slice(0, game));
                }}
              >
                {t(`play.game${game}`)}
                <small>{t("play.ballCount", { count: game })}</small>
              </button>
            ))}
          </div>
          <p className={styles.pickNote}>
            {t("play.pickRule", { count: size })}
            <strong className={styles.counter}>
              {t("play.picked", { picked: chosen.length, total: size })}
            </strong>
          </p>
          <div className={styles.pickBody}>
            <ul className={styles.roster}>
              {professor && (
                <li>
                  <span className={`${styles.pick} ${styles.pickCue}`}>
                    <img src={professor.src} alt="" />
                    <span className={styles.pickName}>{professor.name}</span>
                    <span className={styles.pickTag}>{t("play.cueBall")}</span>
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
                      aria-pressed={order >= 0}
                      disabled={order < 0 && chosen.length >= size}
                      onClick={() => toggle(member.id)}
                    >
                      <img src={member.src} alt="" />
                      <span className={styles.pickName}>{member.name}</span>
                      {order >= 0 && (
                        <span
                          className={`${styles.number} ${order + 1 > 8 ? styles.stripe : ""}`}
                          style={{ "--ball": ballColor(order + 1) } as CSSProperties}
                        >
                          {order + 1}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
            <Ranking board={board} game={size} />
          </div>
          <p className={styles.help}>{t("play.billiardsHelp")}</p>
          <div className={styles.pickActions}>
            <button type="button" onClick={pickRandom}>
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
              disabled={chosen.length !== size || !professor || !name}
              title={name ? undefined : t("play.needName")}
              onClick={start}
            >
              {t("play.start")}
            </button>
          </div>
        </div>
      ) : (
        <div
          className={styles.board}
          style={{ transform: `translate(${panelShift.x}px, ${panelShift.y}px)` }}
          role="status"
          title={t("play.dragPanel")}
          // Drag the panel anywhere (except by its buttons) so it doesn't hide balls.
          onPointerDown={(event) => {
            event.stopPropagation();
            if (event.button !== 0 || (event.target as HTMLElement).closest("button"))
              return;
            event.currentTarget.setPointerCapture(event.pointerId);
            event.currentTarget.classList.add(styles.dragging);
            panelDrag.current = {
              pointer: event.pointerId,
              startX: event.clientX,
              startY: event.clientY,
              shift: panelShift,
              box: event.currentTarget.getBoundingClientRect(),
            };
          }}
          onPointerMove={(event) => {
            const drag = panelDrag.current;
            if (!drag || drag.pointer !== event.pointerId) return;
            // Keep the whole panel on screen.
            const dx = clamp(
              event.clientX - drag.startX,
              -drag.box.left,
              window.innerWidth - drag.box.right,
            );
            const dy = clamp(
              event.clientY - drag.startY,
              -drag.box.top,
              window.innerHeight - drag.box.bottom,
            );
            setPanelShift({ x: drag.shift.x + dx, y: drag.shift.y + dy });
          }}
          onPointerUp={(event) => {
            if (!panelDrag.current) return;
            panelDrag.current = null;
            event.currentTarget.classList.remove(styles.dragging);
            savePanelShift(panelShift);
          }}
          onPointerCancel={(event) => {
            panelDrag.current = null;
            event.currentTarget.classList.remove(styles.dragging);
          }}
          // Double-click puts it back in the corner.
          onDoubleClick={(event) => {
            if ((event.target as HTMLElement).closest("button")) return;
            setPanelShift({ x: 0, y: 0 });
            savePanelShift({ x: 0, y: 0 });
          }}
        >
          <p className={styles.boardHeading}>
            <span>🎱 {name}</span>
            <span className={styles.grip} aria-hidden="true">
              ⠿
            </span>
          </p>
          <dl>
            <div>
              <dt>{t("play.points")}</dt>
              <dd>{score.points}</dd>
            </div>
            <div>
              <dt>{t("play.remaining")}</dt>
              <dd>{size - score.points}</dd>
            </div>
            <div>
              <dt>{t("play.shots")}</dt>
              <dd>{score.shots}</dd>
            </div>
          </dl>
          <div className={styles.power}>
            <span>{t("play.power")}</span>
            <span className={styles.meter}>
              <span
                className={`${styles.fill} ${aim ? styles.live : ""}`}
                style={{ width: `${Math.round((aim?.power ?? lastPower) * 100)}%` }}
              />
            </span>
            <strong>{Math.round((aim?.power ?? lastPower) * 100)}%</strong>
          </div>
          {news && (
            <p key={news.key} className={styles.news}>
              {news.text}
            </p>
          )}
          <button type="button" className={styles.quit} onClick={quitHome}>
            ⏹ {t("play.quitHome")}
          </button>
          <button
            type="button"
            className={styles.close}
            aria-label={t("play.exit")}
            onClick={onExit}
          >
            ×
          </button>
        </div>
      )}

      {result && phase === "play" && (
        <div
          className={`${styles.picker} ${styles.result}`}
          onPointerDown={(event) => event.stopPropagation()}
          role="alertdialog"
          aria-label={t(result.won ? "play.won" : "play.lost")}
        >
          <p className={styles.resultHeading}>
            {t(result.won ? "play.won" : "play.lost")}
          </p>
          <p className={styles.resultLine}>
            {t("play.resultLine", {
              name,
              points: score.points,
              total: size,
              shots: score.shots,
            })}
          </p>
          <p className={styles.counter}>
            {result.board
              ? result.board.place
                ? t("play.place", { place: result.board.place })
                : t("play.offBoard")
              : t("play.saving")}
          </p>
          <Ranking
            board={result.board}
            game={size}
            highlight={result.board?.place ?? null}
          />
          <div className={styles.pickActions}>
            <button type="button" onClick={quitHome}>
              {t("play.home")}
            </button>
            <button type="button" onClick={repick}>
              {t("play.repick")}
            </button>
            <button type="button" className={styles.startButton} onClick={rerack}>
              {t("play.again")}
            </button>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}

const PANEL_KEY = "rvl-billiards-panel";

/** Where the score panel was last dragged to, if it still fits this window. */
function readPanelShift(): { x: number; y: number } {
  try {
    const saved = JSON.parse(localStorage.getItem(PANEL_KEY) ?? "null");
    if (
      saved &&
      Number.isFinite(saved.x) &&
      Number.isFinite(saved.y) &&
      Math.abs(saved.x) < window.innerWidth - 240 &&
      Math.abs(saved.y) < window.innerHeight - 260
    ) {
      return { x: saved.x, y: saved.y };
    }
  } catch {
    // Nothing saved.
  }
  return { x: 0, y: 0 };
}

function savePanelShift(shift: { x: number; y: number }) {
  try {
    localStorage.setItem(PANEL_KEY, JSON.stringify(shift));
  } catch {
    // Not remembered.
  }
}

/** Top ten for one game type; `highlight` marks a place (1-based). */
function Ranking({
  board,
  game,
  highlight = null,
}: {
  board: Board | null;
  game: number;
  highlight?: number | null;
}) {
  const { t } = useTranslation();
  return (
    <section className={styles.ranking} aria-label={t("play.leaderboard")}>
      <p className={styles.rankingHeading}>
        🏆 {t("play.leaderboard")} · {t(`play.game${game}`)}
      </p>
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
              <span>
                {t("play.rankBalls", { points: entry.pocketed, total: entry.game })}
              </span>
              <span className={styles.rankShots}>
                {t("play.rankShots", { shots: entry.shots })}
              </span>
            </li>
          ))}
        </ol>
      )}
      {board && (
        <p className={styles.rankingNote}>
          {t(board.shared ? "play.sharedBoard" : "play.localBoard")}
        </p>
      )}
    </section>
  );
}
