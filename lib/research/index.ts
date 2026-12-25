/**
 * Web research layer.
 *
 * Two modes, chosen automatically by whether a provider key exists in the
 * server environment (never in code, never in the frontend):
 *
 * 1. Keyless mode (default, zero cost): Wikipedia REST search/summary APIs.
 *    Real, public data — no account, no key, free.
 * 2. Free-tier key mode: if SEARCH_API_KEY (e.g. Tavily/Exa/Brave free tier)
 *    is set server-side, that provider is used instead.
 */

export type ResearchSource = { title: string; url: string; snippet: string };

export type ResearchResult = {
  query: string;
  mode: "keyless-wikipedia" | "free-tier-provider" | "unavailable";
  sources: ResearchSource[];
  note: string;
};

const TIMEOUT_MS = 8000;

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: { "User-Agent": "NYVIE-AI/0.2 (research demo)" },
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

type WikiSearchResponse = { query?: { search?: { title: string; snippet: string }[] } };

async function wikipediaSearch(query: string): Promise<ResearchSource[]> {
  const url =
    "https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srlimit=4&srsearch=" +
    encodeURIComponent(query);
  const data = await fetchJson(url) as WikiSearchResponse;
  const hits = data.query?.search ?? [];
  return hits.map(hit => ({
    title: hit.title,
    url: `https://en.wikipedia.org/wiki/${encodeURIComponent(hit.title.replace(/ /g, "_"))}`,
    snippet: hit.snippet.replace(/<[^>]+>/g, "")
  }));
}

type TavilyResponse = { results?: { title: string; url: string; content: string }[] };

async function freeTierSearch(query: string, apiKey: string): Promise<ResearchSource[]> {
  const upstream = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${apiKey}` },
    body: JSON.stringify({ query, max_results: 4 }),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (!upstream.ok) throw new Error(`HTTP ${upstream.status}`);
  const data = await upstream.json() as TavilyResponse;
  return (data.results ?? []).map(r => ({ title: r.title, url: r.url, snippet: r.content }));
}

export async function research(query: string): Promise<ResearchResult> {
  const trimmed = query.trim().slice(0, 300);
  if (!trimmed) {
    return { query, mode: "unavailable", sources: [], note: "Empty search query." };
  }

  // Free-tier provider first (only if a key was configured server-side).
  const providerKey = process.env.SEARCH_API_KEY;
  if (providerKey) {
    try {
      const sources = await freeTierSearch(trimmed, providerKey);
      if (sources.length > 0) {
        return { query: trimmed, mode: "free-tier-provider", sources, note: "Live results via configured free-tier search provider." };
      }
    } catch {
      // fall through to keyless search
    }
  }

  try {
    const sources = await wikipediaSearch(trimmed);
    return {
      query: trimmed,
      mode: "keyless-wikipedia",
      sources,
      note: sources.length > 0
        ? "Live results from Wikipedia's public API (keyless, free). Configure a free-tier search provider key on the server for broader web coverage."
        : "No results found on Wikipedia for this query. A free-tier search provider key would broaden coverage."
    };
  } catch {
    return {
      query: trimmed,
      mode: "unavailable",
      sources: [],
      note: "Web research is temporarily unavailable. Nothing was simulated — try again shortly."
    };
  }
}
