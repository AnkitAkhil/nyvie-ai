import type { AIProvider, CompletionRequest, CompletionResult } from "./types";

type InteractionStep =
  | { type: "user_input"; content: { type: "text"; text: string }[] }
  | { type: "model_output"; content: { type: "text"; text: string }[] };

export class GeminiProvider implements AIProvider {
  readonly name = "gemini";
  readonly model: string;
  private apiKey: string;

  constructor(apiKey: string, model?: string) {
    this.apiKey = apiKey;
    this.model = model || "gemini-3.8-flash";
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  async complete(request: CompletionRequest): Promise<CompletionResult> {
    const input: InteractionStep[] = [
      ...request.history.map<InteractionStep>(item =>
        item.role === "assistant"
          ? { type: "model_output", content: [{ type: "text", text: item.content }] }
          : { type: "user_input", content: [{ type: "text", text: item.content }] }
      ),
      { type: "user_input", content: [{ type: "text", text: request.message }] }
    ];

    const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
      method: "POST",
      headers: {
        "x-goog-api-key": this.apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: this.model,
        store: false,
        system_instruction: request.system,
        input,
        generation_config: {
          max_output_tokens: request.maxOutputTokens ?? 1000
        }
      })
    });
    const result = await upstream.json();
    if (!upstream.ok) {
      throw new Error(result?.error?.message || "AI provider error.");
    }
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
    return { text: text || "I couldn't produce a response. Please try again.", provider: this.name, model: this.model };
  }
}
