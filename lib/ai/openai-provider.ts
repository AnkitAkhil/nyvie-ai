import type { AIProvider, CompletionRequest, CompletionResult } from "./types";

export class OpenAIProvider implements AIProvider {
  readonly name = "openai";
  readonly model: string;
  private apiKey: string;

  constructor(apiKey: string, model?: string) {
    this.apiKey = apiKey;
    this.model = model || "gpt-4.1-mini";
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  async complete(request: CompletionRequest): Promise<CompletionResult> {
    const upstream = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${this.apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: this.model,
        instructions: request.system,
        input: [
          ...request.history.map(item => ({ role: item.role, content: item.content })),
          { role: "user" as const, content: request.message }
        ],
        max_output_tokens: request.maxOutputTokens ?? 1000
      })
    });
    const result = await upstream.json();
    if (!upstream.ok) {
      throw new Error(result?.error?.message || "AI provider error.");
    }
    const text = typeof result.output_text === "string"
      ? result.output_text
      : "I couldn't produce a response. Please try again.";
    return { text, provider: this.name, model: this.model };
  }
}
