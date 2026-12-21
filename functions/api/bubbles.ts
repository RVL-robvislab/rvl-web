/*
 * Shared leaderboard for the bubble-shooter easter egg (Cloudflare Pages Function).
 *
 *   GET  /api/bubbles     → { entries: Entry[] } (best first)
 *   POST /api/bubbles     ← { name, score, cleared }
 *
 * Uses the same Workers KV binding as the billiards board (`LEADERBOARD`), under
 * its own prefix. Without the binding both calls answer 503 and the site keeps
 * scores in each visitor's own browser instead. Storage and abuse limits: see
 * ../_shared/board.ts.
 *
 * Ranking: higher score first, then earlier.
 */
import {
  type Context,
  addToBoard,
  cleanName,
  json,
  migrateLegacy,
  pad,
  readBody,
  readBoard,
} from "../_shared/board";

export interface Entry {
  name: string;
  score: number;
  cleared: boolean;
  at: string;
}

const PREFIX = "bubbles:";
const LEGACY_KEY = "board:bubbles";
const MAX_SCORE = 1_000_000;

export function rank(a: Entry, b: Entry) {
  return b.score - a.score || a.at.localeCompare(b.at);
}

// Sorts like `rank`: higher score first (inverted); time follows.
const rankPart = (entry: Entry) => pad(MAX_SCORE - entry.score, 7);

export async function onRequestGet({ env }: Context) {
  if (!env.LEADERBOARD) return json({ error: "leaderboard not configured" }, 503);
  try {
    await migrateLegacy(env.LEADERBOARD, LEGACY_KEY, PREFIX, rankPart);
    return json({ entries: await readBoard<Entry>(env.LEADERBOARD, PREFIX) });
  } catch {
    return json({ error: "leaderboard unavailable" }, 503);
  }
}

export async function onRequestPost({ request, env }: Context) {
  if (!env.LEADERBOARD) return json({ error: "leaderboard not configured" }, 503);
  const body = await readBody(request);
  if (body instanceof Response) return body;

  const name = cleanName(body.name);
  if (!name) return json({ error: "invalid name" }, 400);
  const score = Number(body.score);
  // Every way to score in the game is worth a multiple of 5 points.
  if (!Number.isInteger(score) || score < 0 || score > MAX_SCORE || score % 5 !== 0) {
    return json({ error: "invalid score" }, 400);
  }
  const entry: Entry = {
    name,
    score,
    cleared: body.cleared === true,
    at: new Date().toISOString(),
  };
  try {
    await migrateLegacy(env.LEADERBOARD, LEGACY_KEY, PREFIX, rankPart);
    return json(
      await addToBoard(env.LEADERBOARD, PREFIX, rankPart(entry), entry, rank),
    );
  } catch {
    return json({ error: "leaderboard unavailable" }, 503);
  }
}
