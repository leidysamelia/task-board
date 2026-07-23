"use client";

let refreshInFlight: Promise<boolean> | null = null;

function tryRefresh(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = fetch("/api/auth/refresh", { method: "POST" })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

/**
 * fetch() wrapper for same-origin API calls: on a 401 (expired/invalid
 * access token) it attempts one refresh and retries the request once. If
 * the refresh also fails, it sends the browser to /login instead of letting
 * the caller render with stale/empty data.
 */
export async function apiFetch(
  input: string,
  init?: RequestInit
): Promise<Response> {
  const res = await fetch(input, init);
  if (res.status !== 401) return res;

  const refreshed = await tryRefresh();
  if (!refreshed) {
    window.location.href = "/login";
    return res;
  }

  return fetch(input, init);
}
