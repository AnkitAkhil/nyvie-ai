import type { AIProvider, CompletionRequest, CompletionResult } from "./types";

type InteractionStep =
  | { type: "user_input"; content: { type: "text"; text: string }[] }
  | { type: "model_output"; content: { type: "text"; text: string }[] };

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const MAX_RETRIES = 2;
const PRIMARY_MODEL = "gemini-3.8-flash";
const FALLBACK_MODEL = "gemini-3.5-flash-lite";

export class GeminiProvider implements AIProvider {
  readonly name = "gemini";
  readonly model: string;
  private apiKey: string;

  constructor(apiKey: string, model?: string) {
    this.apiKey = apiKey;
    this.model = model || PRIMARY_MODEL;
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  private async callModel(model: string, request: CompletionRequest): Promise<string> {
    const input: InteractionStep[] = [
      ...request.history.map<InteractionStep>(item =>
        item.role === "assistant"
          ? { type: "model_output", content: [{ type: "text", text: item.content }] }
          : { type: "user_input", content: [{ type: "text", text: item.content }] }
      ),
      { type: "user_input", content: [{ type: "text", text: request.message }] }
    ];

    let lastError: Error = new Error("AI provider error.");
    // Primary model first; if it stays unavailable, fall back once to the lite model.
    for (const candidate of model === PRIMARY_MODEL ? [PRIMARY_MODEL, FALLBACK_MODEL] : [model]) {
      for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
        const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
          method: "POST",
          headers: {
            "x-goog-api-key": this.apiKey,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            model: candidate,
            store: false,
            system_instruction: request.system,
            input,
            generation_config: {
              max_output_tokens: request.maxOutputTokens ?? 1000
            }
          })
        });
        const result = await upstream.json();
        if (upstream.ok) {
          const steps: unknown[] = Array.isArray(result?.steps) ? result.steps : [];
          let text = "";
          for (const step of steps) {
            if (step && typeof step === "object" && (step as { type?: string }).type === "model_output") {
              const content = (step as { content?: unknown }).content;
              if (Array.isArray(content)) {
                for (const block of content) {
                  if (block && typeof block === "object" && typeof (block as { text?: unknown }).text === "string") {
                    text += (block as { text: string }).text;
                  }
                }
              }
            }
          }
          if (text) return text;
          break;
        }
        lastError = new Error(result?.error?.message || "AI provider error.");
        // 4xx (invalid key, malformed request) are permanent — never retried or fallen back.
        if (!RETRYABLE_STATUS.has(upstream.status)) throw lastError;
        if (candidate !== PRIMARY_MODEL || attempt === MAX_RETRIES) break;
        // 404/405-style model errors skip straight to the fallback instead of backing off.
        if (upstream.status === 429 || upstream.status >= 500) {
          await new Promise(r => setTimeout(r, 800 * Math.pow(2, attempt)));
        } else {
          break;
        }
      }
    }
    throw new Error(
      "NYVIE's AI engine is busy right now (Google's free tier is under heavy load). Please try again in a few moments."
    );
  }

  async complete(request: CompletionRequest): Promise<CompletionResult> {
    const text = await this.callModel(this.model, request);
    return { text, provider: this.name, model: this.model };
  }
}
