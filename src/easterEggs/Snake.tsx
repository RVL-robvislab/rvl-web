import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useLocalizedPath } from "../i18n/useLocalizedPath";
import { gatherCandidates } from "./candidates";
import {
  type Cell,
  type Dir,
  type Effect,
  type ItemKind,
  LASTS,
  SIZE,
  type Snake as SnakeState,
  isWall,
  start,
  step,
  stepMs,
  turn,
} from "./snakeRules";
import { useModalFocus } from "./useModalFocus";
import styles from "./Snake.module.css";

/*
 * First-person snake. The camera is the snake's head; it crawls on its own and
 * only turns left or right. Every segment of its body is a wall, so the longer
 * it grows the more of a maze it builds around itself. What it chases is the
 * professor (his photo on the page, see ./candidates.ts); each catch gets one of
 * his stock lines back; a crash gets a line from the student instead. Items
 * turn up now and then (see ./snakeRules.ts): a deadline extension, coffee, a
 * nap and, later on, a bug that swaps left and right.
 *
 * The 3D view is a grid ray caster in the style of early-90s shooters: one ray
 * per screen column, walked cell by cell (DDA) until it hits a wall; nearer
 * walls are drawn taller. The floor is cast per row as a checkerboard. Drawn at
 * 320 × 180 and scaled up with crisp pixels. Rules live in ./snakeRules.ts.
 */

const W = 320;
const H = 180;
const FOV = 0.8;
/** Milliseconds for the camera to ease most of the way through a turn. */
const TURN_MS = 140;
const BEST_KEY = "rvl-snake-best";
/** Up to this many turns can be pressed ahead; one is taken per step. */
const QUEUE = 2;

type Phase = "intro" | "play" | "over" | "leave";

function readBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

/** A photo cut into a round token with a ring, ready to draw as a sprite. */
function token(photo: HTMLImageElement | null): HTMLCanvasElement {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!;
  g.beginPath();
  g.arc(size / 2, size / 2, size / 2 - 3, 0, Math.PI * 2);
  g.save();
  g.clip();
  if (photo?.complete && photo.naturalWidth) {
    const side = Math.min(photo.naturalWidth, photo.naturalHeight);
    g.drawImage(
      photo,
      (photo.naturalWidth - side) / 2,
      (photo.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      size,
      size,
    );
  } else {
    g.fillStyle = "#ff6a45";
    g.fillRect(0, 0, size, size);
  }
  g.restore();
  g.lineWidth = 5;
  g.strokeStyle = "#ffd86b";
  g.stroke();
  return canvas;
}

/** An item: its emoji on a coloured disc, ready to draw as a sprite. */
function emojiToken(emoji: string, colour: string): HTMLCanvasElement {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!;
  g.beginPath();
  g.arc(size / 2, size / 2, size / 2 - 3, 0, Math.PI * 2);
  g.fillStyle = colour;
  g.fill();
  g.lineWidth = 4;
  g.strokeStyle = "#ffffff";
  g.stroke();
  g.font = "36px sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(emoji, size / 2, size / 2 + 2);
  return canvas;
}

const ITEM_LOOK: Record<ItemKind, { emoji: string; colour: string }> = {
  deadline: { emoji: "📅", colour: "#0f9d8f" },
  coffee: { emoji: "☕", colour: "#d9822b" },
  nap: { emoji: "😴", colour: "#7a4cff" },
  bug: { emoji: "🐛", colour: "#d62839" },
};

export default function Snake({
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
  const dialog = useRef<HTMLDivElement>(null);
  useModalFocus(dialog);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<Phase>("intro");
  const [eaten, setEaten] = useState(0);
  const [score, setScore] = useState(0);
  /** The last game ended with the field full, not a crash. */
  const [won, setWon] = useState(false);
  /** The timed effect in play, for the badge over the view. */
  const [effect, setEffect] = useState<Effect | null>(null);
  /** While the bug is on, left and right are swapped. */
  const swapped = useRef(false);
  const [best, setBest] = useState(readBest);
  const [newRecord, setNewRecord] = useState(false);
  /** Turns pressed but not yet taken. */
  const queue = useRef<(-1 | 1)[]>([]);
  // The professor's photo as the target (a plain token if it isn't on the page).
  const [target] = useState(() =>
    token(gatherCandidates().find((candidate) => candidate.cue)?.photo ?? null),
  );
  const [items] = useState(
    () =>
      Object.fromEntries(
        Object.entries(ITEM_LOOK).map(([kind, look]) => [
          kind,
          emojiToken(look.emoji, look.colour),
        ]),
      ) as Record<ItemKind, HTMLCanvasElement>,
  );
  /** What was just said, keyed so each line plays its pop-in afresh. */
  const [quip, setQuip] = useState<{ text: string; key: number } | null>(null);
  const say = (list: string, key: number) => {
    const lines = t(`snake.${list}`, { returnObjects: true }) as string[];
    setQuip({ text: lines[Math.floor(Math.random() * lines.length)], key });
  };

  // Lock the page scroll while open.
  useEffect(() => {
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = overflow;
    };
  }, []);

  useEffect(() => {
    if (!leaving) return;
    setPhase("leave");
    const timer = window.setTimeout(onLeft, 300);
    return () => window.clearTimeout(timer);
  }, [leaving, onLeft]);

  const press = (by: -1 | 1) => {
    if (phase !== "play" || queue.current.length >= QUEUE) return;
    queue.current.push(swapped.current ? (-by as -1 | 1) : by);
  };

  // ← → (or A D) turn, Esc ends, Enter / space starts.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onExit();
      else if (event.key === "ArrowLeft" || event.key === "a") press(-1);
      else if (event.key === "ArrowRight" || event.key === "d") press(1);
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // The game: rules on a fixed step, drawn every frame in between.
  useEffect(() => {
    if (phase !== "play") return;
    const g = canvas.current?.getContext("2d");
    if (!g) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const image = g.createImageData(W, H);
    const pixels = new Uint32Array(image.data.buffer);
    const depth = new Float32Array(W);
    const solid = new Uint8Array(SIZE * SIZE);

    let snake: SnakeState = start(Math.random);
    queue.current = [];
    swapped.current = false;
    let from = snake.body[1];
    let since = 0;
    /** Quarter turns taken, plus those pressed ahead: where the camera faces. */
    let turns = 0;
    let yaw = 0;
    let last = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const dt = Math.min(now - last, 100);
      last = now;
      since += dt;
      const ms = stepMs(snake.eaten, snake.effect);
      if (since >= ms) {
        since -= ms;
        const by = queue.current.shift();
        const dir: Dir = by ? turn(snake.dir, by) : snake.dir;
        if (by) turns += by;
        from = snake.body[0];
        const before = snake;
        snake = step(snake, dir, Math.random);
        setEaten(snake.eaten);
        setScore(snake.score);
        setEffect(snake.effect);
        swapped.current = snake.effect?.kind === "bug";
        if (!snake.alive || snake.won) {
          draw(1);
          say(snake.won ? "wonQuips" : "overQuips", now);
          setWon(snake.won);
          end(snake.score);
          return;
        }
        const [hx, hy] = snake.body[0];
        if (before.item && before.item.at[0] === hx && before.item.at[1] === hy) {
          say(`pickup.${before.item.kind}`, now);
        } else if (snake.eaten > before.eaten) say("quips", now);
      }
      // Ease the camera toward every turn pressed so far, taken or not.
      const aim =
        (turns + queue.current.reduce((sum, by) => sum + by, 0)) * (Math.PI / 2);
      yaw = reduced ? aim : yaw + (aim - yaw) * (1 - Math.exp(-dt / (TURN_MS / 3)));
      draw(Math.min(since / ms, 1));
      frame = requestAnimationFrame(tick);
    };

    /** Draw the view `t` of the way from the last cell to the head. */
    const draw = (t: number) => {
      const [hx, hy] = snake.body[0];
      const px = from[0] + (hx - from[0]) * t + 0.5;
      const py = from[1] + (hy - from[1]) * t + 0.5;
      const dirX = Math.cos(yaw);
      const dirY = Math.sin(yaw);
      const planeX = -dirY * FOV;
      const planeY = dirX * FOV;

      // Walls are 1, body 2. The head and neck hold the camera: leave them open.
      solid.fill(0);
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) if (isWall([x, y])) solid[y * SIZE + x] = 1;
      }
      for (const [x, y] of snake.body.slice(2)) solid[y * SIZE + x] = 2;

      // Ceiling: a dark band, lighter toward the horizon.
      for (let y = 0; y < H / 2; y++) {
        const shade = 18 + (y / (H / 2)) * 22;
        pixels.fill(rgb(shade * 0.4, shade * 0.55, shade * 1.3), y * W, (y + 1) * W);
      }
      // Floor: a checkerboard cast row by row, fading with distance.
      for (let y = H / 2; y < H; y++) {
        const dist = H / 2 / (y + 0.5 - H / 2);
        let fx = px + dist * (dirX - planeX);
        let fy = py + dist * (dirY - planeY);
        const sx = (dist * 2 * planeX) / W;
        const sy = (dist * 2 * planeY) / W;
        const fog = 1 / (1 + dist * 0.28);
        for (let x = 0; x < W; x++) {
          const light = (Math.floor(fx) + Math.floor(fy)) & 1 ? 70 : 48;
          pixels[y * W + x] = rgb(light * 0.55 * fog, light * 0.7 * fog, light * fog);
          fx += sx;
          fy += sy;
        }
      }
      // Walls: one ray per column, stepped cell by cell.
      for (let x = 0; x < W; x++) {
        const cam = (2 * x) / W - 1;
        const rx = dirX + planeX * cam;
        const ry = dirY + planeY * cam;
        let mx = Math.floor(px);
        let my = Math.floor(py);
        const ddx = Math.abs(1 / rx);
        const ddy = Math.abs(1 / ry);
        const stepX = rx < 0 ? -1 : 1;
        const stepY = ry < 0 ? -1 : 1;
        let sideX = (rx < 0 ? px - mx : mx + 1 - px) * ddx;
        let sideY = (ry < 0 ? py - my : my + 1 - py) * ddy;
        let side = 0;
        let hit = 0;
        while (!hit) {
          if (sideX < sideY) {
            sideX += ddx;
            mx += stepX;
            side = 0;
          } else {
            sideY += ddy;
            my += stepY;
            side = 1;
          }
          hit =
            mx < 0 || my < 0 || mx >= SIZE || my >= SIZE ? 1 : solid[my * SIZE + mx];
        }
        const dist = Math.max(side ? sideY - ddy : sideX - ddx, 1e-4);
        depth[x] = dist;
        // Where along the wall face the ray landed, for the seams between blocks.
        const along = side ? px + dist * rx : py + dist * ry;
        const u = along - Math.floor(along);
        const tall = Math.floor(H / dist);
        const top = Math.max(0, (H - tall) >> 1);
        const bottom = Math.min(H, (H + tall) >> 1);
        const fog = (side ? 0.72 : 1) / (1 + dist * 0.22);
        const seam = u < 0.05 || u > 0.95 ? 0.55 : 1;
        // The lab's walls in blue; the snake's own body in green.
        const [r, gr, b] = hit === 2 ? [70, 210, 130] : [70, 110, 230];
        for (let y = top; y < bottom; y++) {
          // A darker band at the top and bottom of each block.
          const v = (y - (H - tall) / 2) / tall;
          const edge = v < 0.04 || v > 0.96 ? 0.6 : 1;
          const k = fog * seam * edge;
          pixels[y * W + x] = rgb(r * k, gr * k, b * k);
        }
      }
      g.putImageData(image, 0, 0);

      // The professor and any item: tokens standing in their cells, farthest
      // first, each hidden behind nearer walls.
      const inv = 1 / (planeX * dirY - dirX * planeY);
      const sprites: { at: Cell; sprite: HTMLCanvasElement; scale: number }[] = [];
      if (snake.food) sprites.push({ at: snake.food, sprite: target, scale: 0.7 });
      if (snake.item) {
        sprites.push({ at: snake.item.at, sprite: items[snake.item.kind], scale: 0.5 });
      }
      const away = ([x, y]: Cell) => (x + 0.5 - px) ** 2 + (y + 0.5 - py) ** 2;
      sprites.sort((a, b) => away(b.at) - away(a.at));
      for (const { at, sprite, scale } of sprites) {
        const ox = at[0] + 0.5 - px;
        const oy = at[1] + 0.5 - py;
        const across = inv * (dirY * ox - dirX * oy);
        const ahead = inv * (-planeY * ox + planeX * oy);
        if (ahead <= 0.1) continue;
        const centre = (W / 2) * (1 + across / ahead);
        const size = Math.floor((H / ahead) * scale);
        // Standing on the floor of its cell.
        const top = Math.floor(H / 2 + (H / ahead) * 0.5 - size);
        const left = Math.floor(centre - size / 2);
        for (let x = Math.max(0, left); x < Math.min(W, left + size); x++) {
          if (depth[x] < ahead) continue;
          const sx = ((x - left) / size) * sprite.width;
          g.drawImage(
            sprite,
            sx,
            0,
            sprite.width / size,
            sprite.height,
            x,
            top,
            1,
            size,
          );
        }
      }

      // A map of the field in the corner: walls, body, head, food.
      const cell = 3;
      const ox = W - SIZE * cell - 4;
      const oy = 4;
      g.fillStyle = "rgb(4 16 42 / 0.75)";
      g.fillRect(ox - 1, oy - 1, SIZE * cell + 2, SIZE * cell + 2);
      g.fillStyle = "#4664c8";
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          if (isWall([x, y])) g.fillRect(ox + x * cell, oy + y * cell, cell, cell);
        }
      }
      g.fillStyle = "#46d282";
      for (const [x, y] of snake.body.slice(1)) {
        g.fillRect(ox + x * cell, oy + y * cell, cell, cell);
      }
      g.fillStyle = "#ffffff";
      g.fillRect(ox + hx * cell, oy + hy * cell, cell, cell);
      if (snake.food) {
        g.fillStyle = "#ffd86b";
        g.fillRect(ox + snake.food[0] * cell, oy + snake.food[1] * cell, cell, cell);
      }
      if (snake.item) {
        g.fillStyle = ITEM_LOOK[snake.item.kind].colour;
        g.fillRect(
          ox + snake.item.at[0] * cell,
          oy + snake.item.at[1] * cell,
          cell,
          cell,
        );
      }
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // `end` and `say` only call state setters and read `best` / `t` at the time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, target, items]);

  const end = (score: number) => {
    setPhase("over");
    if (score > best) {
      setBest(score);
      setNewRecord(true);
      try {
        localStorage.setItem(BEST_KEY, String(score));
      } catch {
        // Not remembered.
      }
    }
  };

  const play = () => {
    setEaten(0);
    setScore(0);
    setWon(false);
    setEffect(null);
    setQuip(null);
    setNewRecord(false);
    setPhase("play");
  };

  const quitHome = () => {
    onExit();
    navigate(localize("/"));
    window.scrollTo(0, 0);
  };

  return createPortal(
    <div
      ref={dialog}
      className={`${styles.overlay} ${phase === "leave" ? styles.fading : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={t("play.snake")}
      onContextMenu={(event) => {
        event.preventDefault();
        onMenu(event.clientX, event.clientY);
      }}
    >
      <div className={styles.panel}>
        <header className={styles.top}>
          <p className={styles.heading}>🐍 {t("play.snake")}</p>
          <p className={styles.stat}>
            <span>{t("snake.score")}</span>
            <strong>{score}</strong>
          </p>
          <p className={styles.stat}>
            <span>{t("snake.best")}</span>
            <strong>{best}</strong>
          </p>
          <button type="button" className={styles.quit} onClick={quitHome}>
            ⏹ {t("play.quitHome")}
          </button>
          <button
            type="button"
            className={styles.close}
            aria-label={t("snake.exit")}
            onClick={onExit}
          >
            ×
          </button>
        </header>

        <div className={styles.view}>
          <canvas
            ref={canvas}
            className={`${styles.canvas} ${effect && phase === "play" ? styles[effect.kind] : ""}`}
            width={W}
            height={H}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              const box = event.currentTarget.getBoundingClientRect();
              press(event.clientX < box.left + box.width / 2 ? -1 : 1);
            }}
          />
          {effect && phase === "play" && (
            // What is on, and how long it has left.
            <p className={styles.effect} role="status">
              <span>{ITEM_LOOK[effect.kind].emoji}</span>
              {effect.kind === "bug" && <span>⇄</span>}
              <i
                style={{
                  width: `calc((100% - 20px) * ${effect.left / LASTS[effect.kind]})`,
                  background: ITEM_LOOK[effect.kind].colour,
                }}
              />
            </p>
          )}
          {quip && phase === "play" && (
            <p key={quip.key} className={styles.quip} role="status">
              {quip.text}
            </p>
          )}
          {phase !== "play" && phase !== "leave" && (
            <div className={styles.cover}>
              {phase === "over" && (
                <>
                  <p className={won ? styles.won : styles.over}>
                    {won ? t("snake.won") : t("snake.over")}
                  </p>
                  {quip && <p className={styles.said}>{quip.text}</p>}
                  <p>{t("snake.result", { count: eaten, score })}</p>
                  {newRecord && <p className={styles.record}>{t("snake.record")}</p>}
                </>
              )}
              {phase === "intro" && (
                // The two halves of the view turn the snake: shown, not explained.
                <div className={styles.keys} role="img" aria-label={t("snake.help")}>
                  <span>
                    <b>↰</b>
                    <kbd>←</kbd>
                  </span>
                  <span>
                    <b>↱</b>
                    <kbd>→</kbd>
                  </span>
                </div>
              )}
              <div className={styles.actions}>
                {phase === "over" && (
                  <button type="button" onClick={quitHome}>
                    {t("play.home")}
                  </button>
                )}
                <button type="button" className={styles.start} onClick={play}>
                  {phase === "over" ? t("play.again") : t("snake.start")}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className={styles.pad} role="group" aria-label={t("snake.controls")}>
          <button
            type="button"
            disabled={phase !== "play"}
            onPointerDown={(event) => {
              event.preventDefault();
              press(-1);
            }}
            onClick={(event) => {
              // Keyboard activation (Enter / space) arrives as a click with no pointer.
              if (event.detail === 0) press(-1);
            }}
          >
            ↰ {t("snake.left")}
          </button>
          <button
            type="button"
            disabled={phase !== "play"}
            onPointerDown={(event) => {
              event.preventDefault();
              press(1);
            }}
            onClick={(event) => {
              if (event.detail === 0) press(1);
            }}
          >
            {t("snake.right")} ↱
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** A pixel in the ImageData's byte order (little-endian ABGR). */
function rgb(r: number, g: number, b: number) {
  return (
    (255 << 24) | (Math.min(255, b) << 16) | (Math.min(255, g) << 8) | Math.min(255, r)
  );
}
