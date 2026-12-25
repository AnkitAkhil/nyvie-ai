export type ChatTurn = { role: "user" | "assistant"; content: string };

export type CompletionRequest = {
  system: string;
  history: ChatTurn[];
  message: string;
  maxOutputTokens?: number;
};

export type CompletionResult = {
  text: string;
  provider: string;
  model: string;
};

export interface AIProvider {
  readonly name: string;
  readonly model: string;
  isConfigured(): boolean;
  complete(request: CompletionRequest): Promise<CompletionResult>;
}
