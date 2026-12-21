/*
 * Billiards leaderboard. Scores go to the shared board (/api/leaderboard, a
 * Cloudflare Pages Function in functions/api/) when it is set up; otherwise —
 * in local dev, or before the KV binding exists — they stay in this browser.
 * Every score is also kept locally, so nothing is lost if the network fails.
 *
 * Ranking: more balls pocketed first, then fewer shots, then earlier.
 */

export interface Entry {
  name: string;
  game: number;
  pocketed: number;
  shots: number;
  at: string;
}

export interface Board {
  entries: Entry[];
  /** True when this is the shared board everyone sees. */
  shared: boolean;
  /** Where the score just saved landed (1 = top), if it made the list. */
  place?: number | null;
}

const LOCAL_KEY = "rvl-billiards-board";
const NAME_KEY = "rvl-billiards-name";
const KEEP = 50;

export function rank(a: Entry, b: Entry) {
  return b.pocketed - a.pocketed || a.shots - b.shots || a.at.localeCompare(b.at);
}

function readLocal(): Record<string, Entry[]> {
  try {
    const stored = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "{}");
    return stored && typeof stored === "object" ? stored : {};
  } catch {
    return {};
  }
}

function localBoard(game: number): Entry[] {
  const list = readLocal()[game];
  return Array.isArray(list) ? [...list].sort(rank) : [];
}

function saveLocal(entry: Entry): { entries: Entry[]; place: number | null } {
  const all = readLocal();
  const entries = [...localBoard(entry.game), entry].sort(rank).slice(0, KEEP);
  all[entry.game] = entries;
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(all));
  } catch {
    // Storage full or blocked: the board just isn't remembered.
  }
  return { entries, place: entries.indexOf(entry) + 1 || null };
}

async function api(init?: RequestInit, game?: number): Promise<Board | null> {
  try {
    const url = game ? `/api/leaderboard?game=${game}` : "/api/leaderboard";
    const response = await fetch(url, {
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

export async function loadBoard(game: number): Promise<Board> {
  return (await api(undefined, game)) ?? { entries: localBoard(game), shared: false };
}

export async function saveScore(score: Omit<Entry, "at">): Promise<Board> {
  const entry: Entry = { ...score, at: new Date().toISOString() };
  const local = saveLocal(entry);
  const shared = await api({ method: "POST", body: JSON.stringify(score) });
  return shared ?? { ...local, shared: false };
}

/**
 * The characters the shared boards accept (same rule as functions/_shared/board.ts):
 * letters in any script, digits, spaces, "-" and "_".
 */
export function isAllowedName(name: string) {
  return /^[\p{L}\p{M}\p{N} _-]*$/u.test(name.normalize("NFKC"));
}

export function rememberedName() {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

export function rememberName(name: string) {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    // Not remembered; they type it again next time.
  }
}
