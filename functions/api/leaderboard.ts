/*
 * Shared leaderboard for the billiards easter egg (Cloudflare Pages Function).
 *
 *   GET  /api/leaderboard?game=9     → { entries: Entry[] } (best first)
 *   POST /api/leaderboard            ← { name, game, pocketed, shots }
 *
 * Scores live in a Workers KV namespace bound to this Pages project as
 * `LEADERBOARD` (Cloudflare dashboard → the Pages project → Settings →
 * Bindings → KV namespace). Without that binding both calls answer 503 and
 * the site keeps scores in each visitor's own browser instead.
 *
 * Ranking: more balls pocketed first, then fewer shots, then earlier.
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
  game: number;
  pocketed: number;
  shots: number;
  at: string;
}

const GAMES = [9, 10, 15];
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
  return b.pocketed - a.pocketed || a.shots - b.shots || a.at.localeCompare(b.at);
}

async function read(kv: KV, game: number): Promise<Entry[]> {
  try {
    const stored = JSON.parse((await kv.get(`board:${game}`)) ?? "[]");
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

export async function onRequestGet({ request, env }: Context) {
  if (!env.LEADERBOARD) return json({ error: "leaderboard not configured" }, 503);
  const game = Number(new URL(request.url).searchParams.get("game"));
  if (!GAMES.includes(game)) return json({ error: "unknown game" }, 400);
  return json({ entries: await read(env.LEADERBOARD, game) });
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
  const game = Number(body.game);
  const pocketed = Number(body.pocketed);
  const shots = Number(body.shots);
  if (
    !name ||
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
  const board = [...(await read(env.LEADERBOARD, game)), entry]
    .sort(rank)
    .slice(0, KEEP);
  await env.LEADERBOARD.put(`board:${game}`, JSON.stringify(board));
  return json({ entries: board, place: board.indexOf(entry) + 1 || null });
}
