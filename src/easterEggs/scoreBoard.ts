/*
 * Leaderboards for the bubble shooter and Tetris. Scores go to the shared board
 * (/api/bubbles, /api/tetris: Cloudflare Pages Functions in functions/api/) when
 * it is set up; otherwise (in local dev, or before the KV binding exists) they
 * stay in this browser. Every score is also kept locally.
 * Ranking: higher score first, then earlier.
 */

interface Scored {
  name: string;
  score: number;
  at: string;
}

export interface BubbleEntry extends Scored {
  cleared: boolean;
}

export interface TetrisEntry extends Scored {
  lines: number;
}

export interface ScoreBoard<E> {
  entries: E[];
  /** True when this is the shared board everyone sees. */
  shared: boolean;
  /** Where the score just saved landed (1 = top), if it made the list. */
  place?: number | null;
}

export type BubbleBoard = ScoreBoard<BubbleEntry>;
export type TetrisBoard = ScoreBoard<TetrisEntry>;

const KEEP = 50;

const rank = (a: Scored, b: Scored) => b.score - a.score || a.at.localeCompare(b.at);

function scoreBoard<E extends Scored>(path: string, localKey: string) {
  function readLocal(): E[] {
    try {
      const stored = JSON.parse(localStorage.getItem(localKey) ?? "[]");
      return Array.isArray(stored) ? [...stored].sort(rank) : [];
    } catch {
      return [];
    }
  }

  function saveLocal(entry: E) {
    const entries = [...readLocal(), entry].sort(rank).slice(0, KEEP);
    try {
      localStorage.setItem(localKey, JSON.stringify(entries));
    } catch {
      // Storage full or blocked: the board just isn't remembered.
    }
    return { entries, place: entries.indexOf(entry) + 1 || null };
  }

  async function api(init?: RequestInit): Promise<ScoreBoard<E> | null> {
    try {
      const response = await fetch(path, {
        ...init,
        headers: { "content-type": "application/json" },
      });
      // Without the function (local dev) the site answers with its HTML page.
      if (!response.ok || !response.headers.get("content-type")?.includes("json")) {
        return null;
      }
      const body = await response.json();
      if (!Array.isArray(body.entries)) return null;
      return { entries: body.entries, shared: true, place: body.place ?? null };
    } catch {
      return null;
    }
  }

  return {
    load: async (): Promise<ScoreBoard<E>> =>
      (await api()) ?? { entries: readLocal(), shared: false },
    save: async (score: Omit<E, "at">): Promise<ScoreBoard<E>> => {
      const entry = { ...score, at: new Date().toISOString() } as E;
      const local = saveLocal(entry);
      const shared = await api({ method: "POST", body: JSON.stringify(score) });
      return shared ?? { ...local, shared: false };
    },
  };
}

export const { load: loadBubbleBoard, save: saveBubbleScore } = scoreBoard<BubbleEntry>(
  "/api/bubbles",
  "rvl-bubbles-board",
);

export const { load: loadTetrisBoard, save: saveTetrisScore } = scoreBoard<TetrisEntry>(
  "/api/tetris",
  "rvl-tetris-board",
);
