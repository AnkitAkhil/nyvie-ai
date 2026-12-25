import { NextResponse } from "next/server";
import { getActiveProvider } from "@/lib/ai";

export const runtime = "nodejs";

/**
 * Reports which capabilities are live vs simulated. Never returns secret
 * values — only whether a key exists, so the UI can label features honestly.
 */
export async function GET() {
  const provider = getActiveProvider();
  const searchKeyConfigured = Boolean(process.env.SEARCH_API_KEY);

  return NextResponse.json({
    ai: {
      mode: provider.name === "demo" ? "simulated" : "live",
      provider: provider.name,
      label: provider.name === "demo"
        ? "Simulated (demo engine)"
        : `Live AI via ${provider.name}`
    },
    research: {
      mode: searchKeyConfigured ? "live" : "live-keyless",
      label: searchKeyConfigured
        ? "Live web search (free-tier provider)"
        : "Live Wikipedia lookups (keyless)"
    },
    persistence: {
      mode: "live",
      label: "Supabase accounts and storage"
    },
    actions: {
      mode: "simulated",
      label: "Simulated — approvals are recorded, never executed"
    }
  });
}
