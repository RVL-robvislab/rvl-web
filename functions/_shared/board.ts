/*
 * Shared plumbing for the easter-egg leaderboards (Cloudflare Pages Functions).
 *
 * Storage: one Workers KV key per score, never overwritten. The key name sorts
 * in rank order, so the top of a board is just the first keys under its prefix,
 * and the score itself rides along as the key's metadata:
 *
 *   <prefix><rank part>:<time>:<random>   metadata = the entry
 *
 * Because a submission only ever adds a key, a failed read can't erase a board
 * and two submissions at once can't overwrite each other. Keys past the top
 * KEEP are deleted after each submission (deleting is safe to repeat).
 *
 * Removing an offensive entry: delete its key and the board's snapshot (the
 * next page view then rebuilds the board from the remaining keys), e.g.
 *   npx wrangler kv key list --namespace-id <id> --prefix "bubbles:"
 *   npx wrangler kv key delete --namespace-id <id> "<key name>"
 *   npx wrangler kv key delete --namespace-id <id> "snapshot:bubbles:"
 *
 * Abuse limits (no server-side game, so a determined cheat can still post a
 * plausible fake score): JSON from this site only, a per-visitor rate limit,
 * names restricted to letters/digits/space/-/_ with a small word filter, and
 * per-game plausibility checks in each endpoint.
 * ponytail: the rate limit lives in each worker isolate's memory, so it stops
 * floods but not a slow distributed spammer; add a Cloudflare WAF rate-limiting
 * rule on POST /api/* (dashboard → Security → WAF) for a hard edge limit.
 */

export interface KVKey<M> {
  name: string;
  metadata?: M;
}

export interface KV {
  get(key: string): Promise<string | null>;
  put(
    key: string,
    value: string,
    options?: { metadata?: unknown; expirationTtl?: number },
  ): Promise<void>;
  delete(key: string): Promise<void>;
  list<M = unknown>(options: {
    prefix: string;
    limit?: number;
    cursor?: string;
  }): Promise<{ keys: KVKey<M>[]; list_complete: boolean; cursor?: string }>;
}

export interface Context {
  request: Request;
  env: { LEADERBOARD?: KV };
}

export const KEEP = 50;

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });

/** Fixed-width digits, so numbers sort correctly as text. */
export const pad = (value: number, width: number) =>
  String(Math.max(0, Math.floor(value))).padStart(width, "0");

/*
 * Reading a board: a snapshot (one key) is rewritten after every submission, so
 * a page view costs one KV read rather than a list (lists have a much smaller
 * daily quota). The snapshot can briefly miss a score submitted at the same
 * moment as another; the score's own key is kept and shows from the next
 * submission on.
 */
const snapshotKey = (prefix: string) => `snapshot:${prefix}`;

export async function readBoard<E>(kv: KV, prefix: string): Promise<E[]> {
  const snapshot = await kv.get(snapshotKey(prefix));
  if (snapshot !== null) return JSON.parse(snapshot) as E[];
  // First view of a board (or after a deletion): build the snapshot once, so
  // later views of even an empty board don't list again.
  const board = (await listTop<E>(kv, prefix)).map((key) => key.metadata!);
  await kv.put(snapshotKey(prefix), JSON.stringify(board));
  return board;
}

async function listTop<E>(kv: KV, prefix: string) {
  const { keys } = await kv.list<E>({ prefix, limit: KEEP });
  return keys.filter((key) => key.metadata);
}

/**
 * Adds a score and returns the board including it. KV listings can lag a few
 * seconds behind writes, so the new entry is merged in by hand.
 */
export async function addToBoard<E>(
  kv: KV,
  prefix: string,
  rankPart: string,
  entry: E,
  rank: (a: E, b: E) => number,
): Promise<{ entries: E[]; place: number | null }> {
  const at = new Date().toISOString();
  const key = `${prefix}${rankPart}:${at}:${crypto.randomUUID().slice(0, 8)}`;
  await kv.put(key, "", { metadata: entry });

  const others = (await listTop<E>(kv, prefix)).filter((item) => item.name !== key);
  const board = [...others.map((item) => item.metadata!), entry]
    .sort(rank)
    .slice(0, KEEP);
  await kv.put(snapshotKey(prefix), JSON.stringify(board));
  await trim(kv, prefix);
  return { entries: board, place: board.indexOf(entry) + 1 || null };
}

/** Deletes everything past the top `KEEP` keys of a board. */
async function trim(kv: KV, prefix: string) {
  const first = await kv.list({ prefix, limit: KEEP });
  let cursor = first.list_complete ? undefined : first.cursor;
  while (cursor) {
    const page = await kv.list({ prefix, cursor });
    await Promise.all(page.keys.map((key) => kv.delete(key.name)));
    cursor = page.list_complete ? undefined : page.cursor;
  }
}

/**
 * One-time move of a board stored the old way (one JSON array under one key)
 * into per-entry keys. Keys are derived from each entry, so running it twice
 * at once writes the same keys rather than duplicates.
 */
export async function migrateLegacy<E extends { at: string; name: string }>(
  kv: KV,
  legacyKey: string,
  prefix: string,
  rankPartOf: (entry: E) => string,
) {
  const stored = await kv.get(legacyKey);
  if (stored === null) return;
  let entries: E[];
  try {
    const parsed: unknown = JSON.parse(stored);
    entries = Array.isArray(parsed) ? parsed : [];
  } catch {
    return; // Unreadable: leave it in place rather than lose it.
  }
  await Promise.all(
    entries.map((entry) =>
      kv.put(`${prefix}${rankPartOf(entry)}:${entry.at}:${hash(entry.name)}`, "", {
        metadata: entry,
      }),
    ),
  );
  await kv.delete(snapshotKey(prefix));
  await kv.delete(legacyKey);
}

function hash(text: string) {
  let h = 0;
  for (const char of text) h = (Math.imul(h, 31) + char.codePointAt(0)!) | 0;
  return (h >>> 0).toString(16).padStart(8, "0");
}

/* ---------- request checks ---------- */

/**
 * The JSON object body of a POST from this site, or a Response explaining why
 * not. Requiring application/json makes a cross-site browser request need a
 * CORS preflight, which this API never grants.
 */
export async function readBody(
  request: Request,
): Promise<Record<string, unknown> | Response> {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return json({ error: "cross-site request" }, 403);
  }
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return json({ error: "expected application/json" }, 415);
  }
  if (isRateLimited(request)) return json({ error: "too many scores" }, 429);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "bad json" }, 400);
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return json({ error: "expected an object" }, 400);
  }
  return body as Record<string, unknown>;
}

const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 20; // generous: a whole lab can share one IP
const recent = new Map<string, number[]>();

function isRateLimited(request: Request) {
  const visitor = request.headers.get("cf-connecting-ip") ?? "unknown";
  const now = Date.now();
  const times = (recent.get(visitor) ?? []).filter((time) => now - time < WINDOW_MS);
  if (recent.size > 10_000) recent.clear(); // keep the isolate's memory bounded
  times.push(now);
  recent.set(visitor, times);
  return times.length > MAX_PER_WINDOW;
}

/*
 * Player names are shown publicly on the lab's site. Letters (any script),
 * digits, spaces, "-" and "_" only, so no links, markup or invisible tricks;
 * then a small filter for the most obvious abuse. Not exhaustive: an entry
 * that slips through is removed by deleting its key (see the top of the file).
 */
// Only words that don't hide inside real names (no "sex": Essex; no "rape": Grape).
const BLOCKED = [
  "fuck",
  "shit",
  "bitch",
  "cunt",
  "pussy",
  "nigger",
  "nigga",
  "faggot",
  "hitler",
  "porn",
  "幹你",
  "幹妳",
  "操你",
  "肏",
  "屌",
  "雞巴",
  "機掰",
  "雞掰",
  "靠北",
  "靠杯",
  "婊",
  "賤人",
  "白痴",
  "白癡",
  "智障",
  "腦殘",
  "去死",
  "垃圾",
  "傻逼",
  "傻屄",
  "妈的",
  "媽的",
];

export function cleanName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.normalize("NFKC").replace(/\s+/g, " ").trim();
  if (!name || [...name].length > 20) return null;
  if (!/^[\p{L}\p{M}\p{N} _-]+$/u.test(name)) return null;
  const folded = name.toLowerCase().replace(/[\s_-]+/g, "");
  if (BLOCKED.some((word) => folded.includes(word))) return null;
  return name;
}
