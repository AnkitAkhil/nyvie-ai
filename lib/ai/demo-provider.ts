import type { AIProvider, CompletionRequest, CompletionResult } from "./types";

/**
 * Always-available fallback so the product works with zero credentials.
 * It echoes the request back and explains what is connected — it must never
 * pretend to be a live model.
 */
export const demoProvider: AIProvider = {
  name: "demo",
  model: "demo-echo",
  isConfigured: () => true,
  async complete(request: CompletionRequest): Promise<CompletionResult> {
    return {
      provider: "demo",
      model: "demo-echo",
      text:
        `I'm NYVIE. I received your request:\n\n“${request.message}”\n\n` +
        "This response comes from the built-in demo engine — no AI provider key is configured on the server. " +
        "Live responses, web research, and external actions are not active yet."
    };
  }
};
