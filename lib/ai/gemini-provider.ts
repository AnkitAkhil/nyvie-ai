import type { AIProvider, CompletionRequest, CompletionResult } from "./types";

export class GeminiProvider implements AIProvider {
  readonly name = "gemini";
  readonly model: string;
  private apiKey: string;

  constructor(apiKey: string, model?: string) {
    this.apiKey = apiKey;
    this.model = model || "gemini-2.0-flash";
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  async complete(request: CompletionRequest): Promise<CompletionResult> {
    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "x-goog-api-key": this.apiKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: request.system }] },
          contents: [
            ...request.history.map(item => ({
              role: item.role === "assistant" ? "model" : "user",
              parts: [{ text: item.content }]
            })),
            { role: "user", parts: [{ text: request.message }] }
          ],
          generationConfig: {
            maxOutputTokens: request.maxOutputTokens ?? 1000
          }
        })
      }
    );
    const result = await upstream.json();
    if (!upstream.ok) {
      throw new Error(result?.error?.message || "AI provider error.");
    }
    const parts = result?.candidates?.[0]?.content?.parts;
    const text = Array.isArray(parts)
      ? parts.map((p: { text?: unknown }) => (typeof p.text === "string" ? p.text : "")).join("")
      : "";
    return { text: text || "I couldn't produce a response. Please try again.", provider: this.name, model: this.model };
  }
}
