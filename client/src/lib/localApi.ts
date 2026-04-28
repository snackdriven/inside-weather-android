// Local in-process "API" — same shape as the Express routes in server/routes.ts,
// but runs entirely on-device against Capacitor SQLite. Returns a real Response
// object so the call site (apiRequest, getQueryFn) doesn't have to know.

import * as db from "./localDb";

interface Match {
  pattern: RegExp;
  method: "GET" | "POST" | "PATCH" | "DELETE";
  handler: (
    params: RegExpMatchArray,
    body: any,
    url: URL,
  ) => Promise<{ status: number; body?: unknown }>;
}

const routes: Match[] = [
  // === Mood entries ===
  {
    method: "GET",
    pattern: /^\/api\/moods$/,
    handler: async () => ({ status: 200, body: await db.getAllMoodEntries() }),
  },
  {
    method: "GET",
    pattern: /^\/api\/moods\/range$/,
    handler: async (_, __, url) => {
      const start = url.searchParams.get("start");
      const end = url.searchParams.get("end");
      if (!start || !end) return { status: 400, body: { error: "start and end required" } };
      return { status: 200, body: await db.getMoodEntriesInRange(start, end) };
    },
  },
  {
    method: "GET",
    pattern: /^\/api\/moods\/date\/([^/]+)\/all$/,
    handler: async (m) => ({ status: 200, body: await db.getMoodEntriesByDate(m[1]) }),
  },
  {
    method: "GET",
    pattern: /^\/api\/moods\/date\/([^/]+)$/,
    handler: async (m) => {
      const e = await db.getMoodEntryByDate(m[1]);
      return e
        ? { status: 200, body: e }
        : { status: 404, body: { error: "Not found" } };
    },
  },
  {
    method: "POST",
    pattern: /^\/api\/moods$/,
    handler: async (_, body) => ({
      status: 201,
      body: await db.createMoodEntry(body),
    }),
  },
  {
    method: "PATCH",
    pattern: /^\/api\/moods\/(\d+)$/,
    handler: async (m, body) => {
      const id = parseInt(m[1]);
      const e = await db.updateMoodEntry(id, body);
      return e
        ? { status: 200, body: e }
        : { status: 404, body: { error: "Not found" } };
    },
  },
  {
    method: "DELETE",
    pattern: /^\/api\/moods\/(\d+)$/,
    handler: async (m) => {
      await db.deleteMoodEntry(parseInt(m[1]));
      return { status: 204 };
    },
  },

  // === Habits ===
  {
    method: "GET",
    pattern: /^\/api\/habits$/,
    handler: async () => ({ status: 200, body: await db.getAllHabits() }),
  },
  {
    method: "POST",
    pattern: /^\/api\/habits$/,
    handler: async (_, body) => ({
      status: 201,
      body: await db.createHabit(body),
    }),
  },
  {
    method: "PATCH",
    pattern: /^\/api\/habits\/(\d+)$/,
    handler: async (m, body) => {
      const e = await db.updateHabit(parseInt(m[1]), body);
      return e
        ? { status: 200, body: e }
        : { status: 404, body: { error: "Not found" } };
    },
  },
  {
    method: "DELETE",
    pattern: /^\/api\/habits\/(\d+)$/,
    handler: async (m) => {
      await db.deleteHabit(parseInt(m[1]));
      return { status: 204 };
    },
  },

  // === Tasks ===
  {
    method: "GET",
    pattern: /^\/api\/tasks$/,
    handler: async () => ({ status: 200, body: await db.getAllTasks() }),
  },
  {
    method: "POST",
    pattern: /^\/api\/tasks$/,
    handler: async (_, body) => ({
      status: 201,
      body: await db.createTask(body),
    }),
  },
  {
    method: "PATCH",
    pattern: /^\/api\/tasks\/(\d+)$/,
    handler: async (m, body) => {
      const e = await db.updateTask(parseInt(m[1]), body);
      return e
        ? { status: 200, body: e }
        : { status: 404, body: { error: "Not found" } };
    },
  },
  {
    method: "DELETE",
    pattern: /^\/api\/tasks\/(\d+)$/,
    handler: async (m) => {
      await db.deleteTask(parseInt(m[1]));
      return { status: 204 };
    },
  },
];

/**
 * Handle a request against the on-device DB. Returns a real Response so the
 * caller can `await res.json()` exactly like a normal fetch.
 */
export async function localFetch(
  method: string,
  rawUrl: string,
  body?: unknown,
): Promise<Response> {
  // Normalize. The query-key version uses arrays joined by "/" — strip a
  // trailing slash if any and accept full URLs by extracting pathname.
  const url = new URL(rawUrl, "http://local");
  const path = url.pathname.replace(/\/+$/, "") || "/";

  for (const r of routes) {
    if (r.method !== method) continue;
    const m = path.match(r.pattern);
    if (!m) continue;
    try {
      const result = await r.handler(m, body, url);
      const init: ResponseInit = { status: result.status };
      const payload =
        result.status === 204 || result.body === undefined
          ? null
          : JSON.stringify(result.body);
      return new Response(payload, {
        ...init,
        headers: payload ? { "Content-Type": "application/json" } : undefined,
      });
    } catch (err: any) {
      return new Response(
        JSON.stringify({ error: err?.message ?? "Local DB error" }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }
  }

  return new Response(JSON.stringify({ error: `No local route for ${method} ${path}` }), {
    status: 404,
    headers: { "Content-Type": "application/json" },
  });
}
