import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import styles from "./Billiards.module.css";

/*
 * Billiards with the lab. Every current member's photo on the page (marked
 * `data-ball`) becomes a ball on a table the size of the window; the
 * professor's photo (`data-ball="cue"`) is the cue ball. Drag back from the
 * professor and let go to shoot. A member who drops into one of the six
 * pockets scores a point and pops back up where they started; so does the
 * professor, but that counts as a foul.
 *
 * The real photos are hidden while the game runs and copies roll around
 * instead. When the game ends (or is reset) the copies roll back to where the
 * photos are and the photos reappear, so the page looks exactly as before.
 */

type Phase = "enter" | "play" | "leave";
type BallState = "play" | "sinking" | "appearing";

interface Ball {
  id: string;
  cue: boolean;
  name: string;
  src: string;
  photo: HTMLImageElement;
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

/** Current members' photos that are actually laid out on the page. */
function gatherBalls(table: Table): Ball[] {
  const base = ballRadius();
  const photos = [
    ...document.querySelectorAll<HTMLImageElement>("img[data-ball]"),
  ].filter((photo) => photo.getClientRects().length > 0);
  const balls = photos.map((photo): Ball => {
    const cue = photo.dataset.ball === "cue";
    const box = photo.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    return {
      id: photo.dataset.ballId ?? photo.src,
      cue,
      name: photo.dataset.name ?? "",
      src: photo.currentSrc || photo.src,
      photo,
      r: cue ? base * 1.2 : base,
      x,
      y,
      vx: 0,
      vy: 0,
      homeX: x,
      homeY: y,
      state: "play",
      t: 0,
      pocketX: 0,
      pocketY: 0,
    };
  });
  placeHomes(balls, table);
  for (const ball of balls) {
    ball.x = ball.homeX;
    ball.y = ball.homeY;
  }
  return balls;
}

/*
 * Each ball's starting spot ("home", where it returns after a pocket): the
 * photos' arrangement on the page, shrunk if needed to fit the table away
 * from the rails and pockets, then nudged apart so no two balls overlap.
 */
function placeHomes(balls: Ball[], table: Table) {
  if (balls.length === 0) return;
  const big = Math.max(...balls.map((ball) => ball.r));
  const margin = table.pocketR + big + 4;
  const safe = {
    left: table.left + margin,
    top: table.top + margin,
    right: table.right - margin,
    bottom: table.bottom - margin,
  };
  const xs = balls.map((ball) => ball.homeX);
  const ys = balls.map((ball) => ball.homeY);
  const box = {
    left: Math.min(...xs),
    top: Math.min(...ys),
    right: Math.max(...xs),
    bottom: Math.max(...ys),
  };
  const scale = Math.min(
    1,
    (safe.right - safe.left) / Math.max(1, box.right - box.left),
    (safe.bottom - safe.top) / Math.max(1, box.bottom - box.top),
  );
  // Keep the layout where it is if it fits; otherwise centre it on the table.
  const fits =
    scale === 1 &&
    box.left >= safe.left &&
    box.right <= safe.right &&
    box.top >= safe.top &&
    box.bottom <= safe.bottom;
  const midX = (box.left + box.right) / 2;
  const midY = (box.top + box.bottom) / 2;
  const toX = fits ? midX : (safe.left + safe.right) / 2;
  const toY = fits ? midY : (safe.top + safe.bottom) / 2;
  for (const ball of balls) {
    ball.homeX = toX + (ball.homeX - midX) * scale;
    ball.homeY = toY + (ball.homeY - midY) * scale;
  }
  // Spread out any balls that now overlap.
  for (let round = 0; round < 80; round += 1) {
    let moved = false;
    for (let i = 0; i < balls.length; i += 1) {
      for (let j = i + 1; j < balls.length; j += 1) {
        const a = balls[i];
        const b = balls[j];
        let dx = b.homeX - a.homeX;
        let dy = b.homeY - a.homeY;
        let dist = Math.hypot(dx, dy);
        if (dist < 0.01) {
          dx = Math.cos(i + j);
          dy = Math.sin(i + j);
          dist = 1;
        }
        const gap = a.r + b.r + 6 - dist;
        if (gap <= 0) continue;
        moved = true;
        a.homeX -= (dx / dist) * (gap / 2);
        a.homeY -= (dy / dist) * (gap / 2);
        b.homeX += (dx / dist) * (gap / 2);
        b.homeY += (dy / dist) * (gap / 2);
      }
    }
    for (const ball of balls) {
      ball.homeX = clamp(ball.homeX, safe.left, safe.right);
      ball.homeY = clamp(ball.homeY, safe.top, safe.bottom);
    }
    if (!moved) break;
  }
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
  const [phase, setPhase] = useState<Phase>("enter");
  const [score, setScore] = useState({ points: 0, shots: 0, fouls: 0 });
  const [news, setNews] = useState<{ text: string; key: number } | null>(null);
  const [aim, setAim] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    power: number;
  } | null>(null);
  const aiming = useRef(false);

  // Gather the photos once, hide them, and lock the page scroll.
  useLayoutEffect(() => {
    const found = gatherBalls(table.current);
    balls.current = found;
    setList(found);
    for (const ball of found) ball.photo.style.visibility = "hidden";
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      for (const ball of found) ball.photo.style.visibility = "";
      root.style.overflow = overflow;
    };
  }, []);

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
  }, [leaving, onLeft]);

  // The physics loop.
  useEffect(() => {
    if (phase !== "play") return;
    let frame = 0;
    let last = performance.now();

    const pocketed = (ball: Ball) => {
      if (ball.cue) {
        setScore((s) => ({ ...s, fouls: s.fouls + 1 }));
        setNews({ text: t("play.scratch"), key: performance.now() });
      } else {
        setScore((s) => ({ ...s, points: s.points + 1 }));
        setNews({
          text: t("play.pocketed", { name: ball.name }),
          key: performance.now(),
        });
      }
    };

    const step = (dt: number) => {
      const tb = table.current;
      const all = balls.current;
      for (const ball of all) {
        if (ball.state === "sinking") {
          ball.t += dt;
          if (ball.t >= SINK_S) {
            // Back where they started.
            ball.state = "appearing";
            ball.t = 0;
            ball.x = ball.homeX;
            ball.y = ball.homeY;
            ball.vx = 0;
            ball.vy = 0;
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
        if (a.state === "sinking") continue;
        for (let j = i + 1; j < all.length; j += 1) {
          const b = all[j];
          if (b.state === "sinking") continue;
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
      for (const ball of balls.current) {
        ball.x = clamp(ball.x, tb.left + ball.r, tb.right - ball.r);
        ball.y = clamp(ball.y, tb.top + ball.r, tb.bottom - ball.r);
        const box = ball.photo.getBoundingClientRect();
        ball.homeX = box.left + box.width / 2;
        ball.homeY = box.top + box.height / 2;
      }
      placeHomes(balls.current, tb);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [onExit]);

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
        if (phase !== "play" || event.button !== 0) return;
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
        const speed = (length / MAX_DRAG) * MAX_SHOT;
        const angle = Math.atan2(dy, dx);
        ball.vx = Math.cos(angle) * speed;
        ball.vy = Math.sin(angle) * speed;
        setScore((s) => ({ ...s, shots: s.shots + 1 }));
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
        </div>
      ))}

      <div
        className={styles.board}
        onPointerDown={(event) => event.stopPropagation()}
        role="status"
      >
        <p className={styles.boardHeading}>🎱 {t("play.billiards")}</p>
        <dl>
          <div>
            <dt>{t("play.points")}</dt>
            <dd>{score.points}</dd>
          </div>
          <div>
            <dt>{t("play.shots")}</dt>
            <dd>{score.shots}</dd>
          </div>
          <div>
            <dt>{t("play.fouls")}</dt>
            <dd>{score.fouls}</dd>
          </div>
        </dl>
        {news && (
          <p key={news.key} className={styles.news}>
            {news.text}
          </p>
        )}
        <p className={styles.help}>{t("play.billiardsHelp")}</p>
        <button
          type="button"
          className={styles.close}
          aria-label={t("play.exit")}
          onClick={onExit}
        >
          ×
        </button>
      </div>
    </div>,
    document.body,
  );
}
