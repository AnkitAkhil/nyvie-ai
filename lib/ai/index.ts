import type { AIProvider } from "./types";
import { demoProvider } from "./demo-provider";
import { OpenAIProvider } from "./openai-provider";
import { GeminiProvider } from "./gemini-provider";

/**
 * Provider registry. Each adapter is tried in order; the first configured
 * provider serves requests, otherwise the demo engine answers. Switching
 * providers is a server-environment change only — no code edits needed.
 *
 * Adding a free-tier provider later = implement AIProvider, add one line here.
 */
const candidates: AIProvider[] = [
  new OpenAIProvider(process.env.OPENAI_API_KEY || "", process.env.OPENAI_MODEL),
  new GeminiProvider(process.env.GEMINI_API_KEY || "", process.env.GEMINI_MODEL),
  // Example future free-tier adapters (no keys committed, all read server-side):
  // new OpenRouterProvider(process.env.OPENROUTER_API_KEY || "", FREE_MODEL),
  // new GroqProvider(process.env.GROQ_API_KEY || "", FREE_MODEL),
];

export function getActiveProvider(): AIProvider {
  return candidates.find(p => p.isConfigured()) ?? demoProvider;
}

export type { AIProvider, CompletionRequest, CompletionResult } from "./types";
