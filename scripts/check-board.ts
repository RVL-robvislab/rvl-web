/*
 * Self-check for the leaderboard Functions (functions/api/*.ts) against an
 * in-memory KV: ranking order, no lost scores, legacy migration, and the abuse
 * limits. Run: bun run check:board
 */
import assert from "node:assert/strict";
import type { KV } from "../functions/_shared/board";
import * as billiards from "../functions/api/leaderboard";
import * as bubbles from "../functions/api/bubbles";
import * as tetris from "../functions/api/tetris";

class MemoryKV implements KV {
  data = new Map<string, { value: string; metadata?: unknown }>();
  failReads = false;
  async get(key: string) {
    if (this.failReads) throw new Error("KV read failed");
    return this.data.get(key)?.value ?? null;
  }
  async put(key: string, value: string, options?: { metadata?: unknown }) {
    this.data.set(key, { value, metadata: options?.metadata });
  }
  async delete(key: string) {
    this.data.delete(key);
  }
  async list<M>({
    prefix,
    limit = 1000,
    cursor,
  }: {
    prefix: string;
    limit?: number;
    cursor?: string;
  }) {
    if (this.failReads) throw new Error("KV list failed");
    const names = [...this.data.keys()]
      .filter((name) => name.startsWith(prefix))
      .sort();
    const start = cursor ? Number(cursor) : 0;
    const page = names.slice(start, start + limit);
    const done = start + limit >= names.length;
    return {
      keys: page.map((name) => ({
        name,
        metadata: this.data.get(name)!.metadata as M,
      })),
      list_complete: done,
      cursor: done ? undefined : String(start + limit),
    };
  }
}

const SITE = "https://rvl.example";
let ip = 0;
const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(`${SITE}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: SITE,
      "cf-connecting-ip": `10.0.0.${++ip}`,
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const get = (path: string) => new Request(`${SITE}${path}`);
const read = async (response: Response) => ({
  status: response.status,
  body: await response.json(),
});

// Billiards: ranking by pocketed desc, shots asc; scores never overwrite each other.
{
  const kv = new MemoryKV();
  const env = { LEADERBOARD: kv };
  const scores = [
    { name: "Amy", pocketed: 5, shots: 20 },
    { name: "Bo", pocketed: 9, shots: 30 },
    { name: "Cy", pocketed: 9, shots: 12 },
    { name: "Di", pocketed: 0, shots: 3 },
  ];
  // All at once, as overlapping visitors would.
  const results = await Promise.all(
    scores.map((s) =>
      billiards.onRequestPost({
        request: post("/api/leaderboard", { ...s, game: 9 }),
        env,
      }),
    ),
  );
  assert.deepEqual(
    results.map((r) => r.status),
    [200, 200, 200, 200],
  );
  const keys = [...kv.data.keys()].filter((k) => k.startsWith("billiards:9:"));
  assert.equal(keys.length, 4, "every concurrent score keeps its own key");

  const last = await read(
    await billiards.onRequestPost({
      request: post("/api/leaderboard", {
        name: "Ed",
        game: 9,
        pocketed: 9,
        shots: 15,
      }),
      env,
    }),
  );
  assert.deepEqual(
    last.body.entries.map((e: { name: string }) => e.name),
    ["Cy", "Ed", "Bo", "Amy", "Di"],
  );
  assert.equal(last.body.place, 2);

  const board = await read(
    await billiards.onRequestGet({ request: get("/api/leaderboard?game=9"), env }),
  );
  assert.deepEqual(
    board.body.entries.map((e: { name: string }) => e.name),
    ["Cy", "Ed", "Bo", "Amy", "Di"],
  );

  // A failed read answers 503 and writes nothing: the board survives.
  const before = new Map(kv.data);
  kv.failReads = true;
  const failed = await billiards.onRequestPost({
    request: post("/api/leaderboard", { name: "Fay", game: 9, pocketed: 1, shots: 1 }),
    env,
  });
  assert.equal(failed.status, 503);
  assert.equal(
    (await billiards.onRequestGet({ request: get("/api/leaderboard?game=9"), env }))
      .status,
    503,
  );
  kv.failReads = false;
  for (const [key, value] of before)
    assert.deepEqual(kv.data.get(key), value, "existing scores untouched");
}

// Legacy boards (one JSON array) move to per-entry keys without loss, once.
{
  const kv = new MemoryKV();
  const env = { LEADERBOARD: kv };
  const old = [
    { name: "Old1", score: 300, cleared: false, at: "2026-12-01T00:00:00.000Z" },
    { name: "Old2", score: 900, cleared: true, at: "2026-12-02T00:00:00.000Z" },
  ];
  await kv.put("board:bubbles", JSON.stringify(old));
  await Promise.all([bubbles.onRequestGet({ env }), bubbles.onRequestGet({ env })]);
  assert.equal(kv.data.has("board:bubbles"), false);
  assert.equal(
    [...kv.data.keys()].filter((k) => k.startsWith("bubbles:")).length,
    2,
    "no duplicates",
  );
  const board = await read(await bubbles.onRequestGet({ env }));
  assert.deepEqual(
    board.body.entries.map((e: { name: string }) => e.name),
    ["Old2", "Old1"],
  );
}

// Page views read the snapshot: only the first view of a board lists keys.
{
  const kv = new MemoryKV();
  let lists = 0;
  const list = kv.list.bind(kv);
  kv.list = (options) => (lists++, list(options));
  const env = { LEADERBOARD: kv };
  for (let i = 0; i < 5; i++) await bubbles.onRequestGet({ env });
  assert.equal(lists, 1, "an empty board lists once, then reads its snapshot");
}

// Only the top 50 keys are kept.
{
  const kv = new MemoryKV();
  const env = { LEADERBOARD: kv };
  for (let i = 1; i <= 55; i++) {
    await bubbles.onRequestPost({
      request: post("/api/bubbles", { name: `P${i}`, score: i * 5 }),
      env,
    });
  }
  const keys = [...kv.data.keys()].filter((k) => k.startsWith("bubbles:"));
  assert.equal(keys.length, 50);
  const board = await read(await bubbles.onRequestGet({ env }));
  assert.equal(board.body.entries[0].name, "P55");
  assert.equal(board.body.entries.at(-1).name, "P6");
}

// Requests that must be refused.
{
  const kv = new MemoryKV();
  const env = { LEADERBOARD: kv };
  const status = async (request: Request) =>
    (await bubbles.onRequestPost({ request, env })).status;
  assert.equal(await status(post("/api/bubbles", "null")), 400, "JSON null");
  assert.equal(await status(post("/api/bubbles", "[]")), 400, "JSON array");
  assert.equal(await status(post("/api/bubbles", "{")), 400, "bad JSON");
  assert.equal(
    await status(post("/api/bubbles", { name: "A", score: 7 })),
    400,
    "not a multiple of 5",
  );
  assert.equal(
    await status(post("/api/bubbles", { name: "A", score: 5_000_000 })),
    400,
    "too high",
  );
  assert.equal(
    await status(
      post(
        "/api/bubbles",
        { name: "A", score: 10 },
        { origin: "https://evil.example" },
      ),
    ),
    403,
  );
  assert.equal(
    await status(
      post("/api/bubbles", { name: "A", score: 10 }, { "content-type": "text/plain" }),
    ),
    415,
  );
  for (const name of [
    "",
    "   ",
    "x".repeat(21),
    "http://spam.example",
    "<b>hi</b>",
    "a\u202Eb",
    "FuCk you",
    "f_u_c_k",
    "幹你娘",
    "ｆｕｃｋ",
  ]) {
    assert.equal(
      await status(post("/api/bubbles", { name, score: 10 })),
      400,
      `name ${JSON.stringify(name)}`,
    );
  }
  for (const name of ["林惠勇", "Huei-Yung Lin", "Essex_99", "Grape", "Dickson"]) {
    assert.equal(
      await status(post("/api/bubbles", { name, score: 10 })),
      200,
      `name ${JSON.stringify(name)}`,
    );
  }
  // Rate limit: 20 a minute per visitor.
  const flood = [];
  for (let i = 0; i < 22; i++) {
    flood.push(
      await status(
        post(
          "/api/bubbles",
          { name: "Flood", score: 10 },
          { "cf-connecting-ip": "10.9.9.9" },
        ),
      ),
    );
  }
  assert.deepEqual(flood.slice(0, 20), Array(20).fill(200));
  assert.deepEqual(flood.slice(20), [429, 429]);
  assert.equal(
    (
      await bubbles.onRequestPost({
        request: post("/api/bubbles", { name: "A", score: 10 }),
        env: {},
      })
    ).status,
    503,
  );
}

// Tetris: ranked by score, and refuses impossible scores or line counts.
{
  const kv = new MemoryKV();
  const env = { LEADERBOARD: kv };
  const send = (body: unknown) =>
    tetris.onRequestPost({ request: post("/api/tetris", body), env });
  assert.equal((await send({ name: "Low", score: 100, lines: 1 })).status, 200);
  assert.equal((await send({ name: "High", score: 2400, lines: 12 })).status, 200);
  assert.equal((await send({ name: "A", score: 101, lines: 1 })).status, 400);
  assert.equal((await send({ name: "A", score: 100, lines: -1 })).status, 400);
  assert.equal((await send({ name: "A", score: 100 })).status, 400, "no lines");
  const board = await read(await tetris.onRequestGet({ env }));
  assert.deepEqual(
    board.body.entries.map((entry: { name: string }) => entry.name),
    ["High", "Low"],
  );
}

console.log("Leaderboard checks passed");
