/*
 * Shared leaderboard for the bubble-shooter easter egg (Cloudflare Pages Function).
 *
 *   GET  /api/bubbles     → { entries: Entry[] } (best first)
 *   POST /api/bubbles     ← { name, score, cleared }
 *
 * Uses the same Workers KV binding as the billiards board (`LEADERBOARD`), under
 * its own key. Without the binding both calls answer 503 and the site keeps
 * scores in each visitor's own browser instead.
 *
 * Ranking: higher score first, then earlier.
 */

interface KV {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

interface Context {
  request: Request;
  env: { LEADERBOARD?: KV };
}

export interface Entry {
  name: string;
  score: number;
  cleared: boolean;
  at: string;
}

const KEY = "board:bubbles";
const KEEP = 50;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });

export function rank(a: Entry, b: Entry) {
  return b.score - a.score || a.at.localeCompare(b.at);
}

async function read(kv: KV): Promise<Entry[]> {
  try {
    const stored = JSON.parse((await kv.get(KEY)) ?? "[]");
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

export async function onRequestGet({ env }: Context) {
  if (!env.LEADERBOARD) return json({ error: "leaderboard not configured" }, 503);
  return json({ entries: await read(env.LEADERBOARD) });
}

export async function onRequestPost({ request, env }: Context) {
  if (!env.LEADERBOARD) return json({ error: "leaderboard not configured" }, 503);
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return json({ error: "bad json" }, 400);
  }
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 20) : "";
  const score = Number(body.score);
  if (!name || !Number.isInteger(score) || score < 0 || score > 1_000_000) {
    return json({ error: "invalid score" }, 400);
  }
  const entry: Entry = {
    name,
    score,
    cleared: body.cleared === true,
    at: new Date().toISOString(),
  };
  const board = [...(await read(env.LEADERBOARD)), entry].sort(rank).slice(0, KEEP);
  await env.LEADERBOARD.put(KEY, JSON.stringify(board));
  return json({ entries: board, place: board.indexOf(entry) + 1 || null });
}
