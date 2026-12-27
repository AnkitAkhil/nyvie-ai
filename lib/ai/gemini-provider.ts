import type { AIProvider, CompletionRequest, CompletionResult } from "./types";

type InteractionStep =
  | { type: "user_input"; content: { type: "text"; text: string }[] }
  | { type: "model_output"; content: { type: "text"; text: string }[] };

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const MAX_RETRIES = 2;
const PRIMARY_MODEL = "gemini-3.8-flash";
const FALLBACK_MODEL = "gemini-3.5-flash-lite";
// A single upstream attempt must finish quickly enough that the whole
// retry/fallback chain (plus backoff) stays under the preview proxy timeout.
const ATTEMPT_TIMEOUT_MS = 25_000;
// Total budget for the entire chain: primary attempts + backoff + one fallback attempt.
const TOTAL_BUDGET_MS = 70_000;

function logProviderError(scope: string, status: number, message: string) {
  // Server-side logging only; never logs the API key or request contents.
  console.error(`[gemini:${scope}] status=${status} message=${message.slice(0, 200)}`);
}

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

  private extractText(result: unknown): string {
    const steps: unknown[] = Array.isArray((result as { steps?: unknown })?.steps) ? (result as { steps: unknown[] }).steps : [];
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
    return text;
  }

  private async attempt(model: string, request: CompletionRequest): Promise<{ ok: true; text: string } | { ok: false; status: number; message: string }> {
    const input: InteractionStep[] = [
      ...request.history.map<InteractionStep>(item =>
        item.role === "assistant"
          ? { type: "model_output", content: [{ type: "text", text: item.content }] }
          : { type: "user_input", content: [{ type: "text", text: item.content }] }
      ),
      { type: "user_input", content: [{ type: "text", text: request.message }] }
    ];

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ATTEMPT_TIMEOUT_MS);
    try {
      const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "x-goog-api-key": this.apiKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model,
          store: false,
          system_instruction: request.system,
          input,
          generation_config: {
            max_output_tokens: request.maxOutputTokens ?? 1000
          }
        })
      });
      // Google may return an HTML error page under load; read as text first.
      const raw = await upstream.text();
      let result: unknown = null;
      try {
        result = raw ? JSON.parse(raw) : null;
      } catch {
        result = null;
      }
      if (upstream.ok) {
        const text = this.extractText(result);
        if (text) return { ok: true, text };
        logProviderError(model, upstream.status, "response had no text content");
        return { ok: false, status: 502, message: "AI provider returned an empty response." };
      }
      const message =
        result && typeof result === "object" && typeof (result as { error?: { message?: unknown } }).error?.message === "string"
          ? (result as { error: { message: string } }).error.message
          : raw.slice(0, 200) || "AI provider error.";
      logProviderError(model, upstream.status, message);
      return { ok: false, status: upstream.status, message };
    } catch (error) {
      const aborted = error instanceof Error && error.name === "AbortError";
      logProviderError(model, 0, aborted ? "attempt timed out" : (error instanceof Error ? error.message : "network error"));
      return { ok: false, status: aborted ? 504 : 502, message: aborted ? "AI provider timed out." : "AI provider network error." };
    } finally {
      clearTimeout(timer);
    }
  }

  async complete(request: CompletionRequest): Promise<CompletionResult> {
    const startedAt = Date.now();
    let lastMessage = "AI provider error.";

    for (const model of this.model === PRIMARY_MODEL ? [PRIMARY_MODEL, FALLBACK_MODEL] : [this.model]) {
      for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
        const remaining = TOTAL_BUDGET_MS - (Date.now() - startedAt);
        if (remaining < 2_000) break;
        const outcome = await this.attempt(model, request);
        if (outcome.ok) return { text: outcome.text, provider: this.name, model };
        lastMessage = outcome.message;
        // 4xx other than rate limits (invalid key, malformed request) are permanent.
        if (outcome.status !== 429 && outcome.status < 500) throw new Error(outcome.message);
        if (Date.now() - startedAt + 800 * Math.pow(2, attempt) >= TOTAL_BUDGET_MS) break;
        await new Promise(r => setTimeout(r, 800 * Math.pow(2, attempt)));
        if (model === PRIMARY_MODEL && attempt === MAX_RETRIES) break; // fall through to fallback model
      }
    }

    throw new Error(
      "NYVIE's AI engine is busy right now (Google's free tier is under heavy load). Please try again in a few moments."
    );
  }
}
