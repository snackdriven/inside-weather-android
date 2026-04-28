import { QueryClient, QueryFunction } from "@tanstack/react-query";
import { localFetch } from "./localApi";
import { isNative } from "./localDb";

const API_BASE = "__PORT_5000__".startsWith("__") ? "" : "__PORT_5000__";

// On native, all "/api/..." traffic dispatches to the on-device SQLite layer
// instead of going over HTTP. This lets every existing useQuery/useMutation
// keep its existing key + URL — no refactor needed at the call site.
const useLocal = () => isNative();

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  if (useLocal() && url.startsWith("/api/")) {
    const res = await localFetch(method, url, data);
    await throwIfResNotOk(res);
    return res;
  }

  const res = await fetch(`${API_BASE}${url}`, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
  });

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    // Reconstruct the path. queryKey is always an array, first element is the
    // "/api/..." path. Anything after gets joined as path segments — that's the
    // existing convention used by all the pages (e.g. ["/api/moods/range", start, end]).
    const [base, ...rest] = queryKey as [string, ...unknown[]];
    let url = String(base);

    // Range queries pass start/end as separate key parts and the URL itself
    // already contains a query string. Detect that.
    if (rest.length > 0 && !url.includes("?")) {
      // Existing pages append /segment for hierarchical keys (e.g. moods/date-all + date).
      // But callers like calendar.tsx pass query-string URLs directly as base.
      // For pages that pass extra parts as path segments, append them.
      url = url + "/" + rest.map((p) => String(p)).join("/");
    }

    if (useLocal() && url.startsWith("/api/")) {
      const res = await localFetch("GET", url);
      if (unauthorizedBehavior === "returnNull" && res.status === 401) return null;
      await throwIfResNotOk(res);
      return await res.json();
    }

    const res = await fetch(`${API_BASE}${url}`);
    if (unauthorizedBehavior === "returnNull" && res.status === 401) return null;
    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
