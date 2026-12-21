/*
 * Shared leaderboard for the billiards easter egg (Cloudflare Pages Function).
 *
 *   GET  /api/leaderboard?game=9     → { entries: Entry[] } (best first)
 *   POST /api/leaderboard            ← { name, game, pocketed, shots }
 *
 * Scores live in a Workers KV namespace bound to this Pages project as
 * `LEADERBOARD` (Cloudflare dashboard → the Pages project → Settings →
 * Bindings → KV namespace). Without that binding both calls answer 503 and
 * the site keeps scores in each visitor's own browser instead. Storage and
 * abuse limits: see ../_shared/board.ts.
 *
 * Ranking: more balls pocketed first, then fewer shots, then earlier.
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
  game: number;
  pocketed: number;
  shots: number;
  at: string;
}

const GAMES = [9, 10, 15];

export function rank(a: Entry, b: Entry) {
  return b.pocketed - a.pocketed || a.shots - b.shots || a.at.localeCompare(b.at);
}

const prefix = (game: number) => `billiards:${game}:`;
// Sorts like `rank`: more pocketed (inverted), then fewer shots; time follows.
const rankPart = (entry: Entry) =>
  `${pad(99 - entry.pocketed, 2)}:${pad(entry.shots, 3)}`;

export async function onRequestGet({ request, env }: Context) {
  if (!env.LEADERBOARD) return json({ error: "leaderboard not configured" }, 503);
  const game = Number(new URL(request.url).searchParams.get("game"));
  if (!GAMES.includes(game)) return json({ error: "unknown game" }, 400);
  try {
    await migrateLegacy(env.LEADERBOARD, `board:${game}`, prefix(game), rankPart);
    return json({ entries: await readBoard<Entry>(env.LEADERBOARD, prefix(game)) });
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
  const game = Number(body.game);
  const pocketed = Number(body.pocketed);
  const shots = Number(body.shots);
  if (
    !GAMES.includes(game) ||
    !Number.isInteger(pocketed) ||
    pocketed < 0 ||
    pocketed > game ||
    !Number.isInteger(shots) ||
    shots < 1 ||
    shots > 999
  ) {
    return json({ error: "invalid score" }, 400);
  }
  const entry: Entry = { name, game, pocketed, shots, at: new Date().toISOString() };
  try {
    await migrateLegacy(env.LEADERBOARD, `board:${game}`, prefix(game), rankPart);
    const board = await addToBoard(
      env.LEADERBOARD,
      prefix(game),
      rankPart(entry),
      entry,
      rank,
    );
    return json(board);
  } catch {
    return json({ error: "leaderboard unavailable" }, 503);
  }
}
