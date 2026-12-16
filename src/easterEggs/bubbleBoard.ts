/*
 * Bubble-shooter leaderboard. Scores go to the shared board (/api/bubbles, a
 * Cloudflare Pages Function in functions/api/) when it is set up; otherwise —
 * in local dev, or before the KV binding exists — they stay in this browser.
 * Every score is also kept locally. Ranking: higher score first, then earlier.
 */

export interface BubbleEntry {
  name: string;
  score: number;
  cleared: boolean;
  at: string;
}

export interface BubbleBoard {
  entries: BubbleEntry[];
  /** True when this is the shared board everyone sees. */
  shared: boolean;
  /** Where the score just saved landed (1 = top), if it made the list. */
  place?: number | null;
}

const LOCAL_KEY = "rvl-bubbles-board";
const KEEP = 50;

const rank = (a: BubbleEntry, b: BubbleEntry) =>
  b.score - a.score || a.at.localeCompare(b.at);

function readLocal(): BubbleEntry[] {
  try {
    const stored = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "[]");
    return Array.isArray(stored) ? [...stored].sort(rank) : [];
  } catch {
    return [];
  }
}

function saveLocal(entry: BubbleEntry) {
  const entries = [...readLocal(), entry].sort(rank).slice(0, KEEP);
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(entries));
  } catch {
    // Storage full or blocked: the board just isn't remembered.
  }
  return { entries, place: entries.indexOf(entry) + 1 || null };
}

async function api(init?: RequestInit): Promise<BubbleBoard | null> {
  try {
    const response = await fetch("/api/bubbles", {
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

export async function loadBubbleBoard(): Promise<BubbleBoard> {
  return (await api()) ?? { entries: readLocal(), shared: false };
}

export async function saveBubbleScore(score: {
  name: string;
  score: number;
  cleared: boolean;
}): Promise<BubbleBoard> {
  const entry: BubbleEntry = { ...score, at: new Date().toISOString() };
  const local = saveLocal(entry);
  const shared = await api({ method: "POST", body: JSON.stringify(score) });
  return shared ?? { ...local, shared: false };
}
