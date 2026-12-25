import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const SYSTEM_PROMPT = `You are NYVIE, a helpful AI agent inside a public product.
Be clear, accurate, and action-oriented. Break complex requests into steps.
You may research conceptually and draft plans, but this MVP cannot browse the live web,
send messages, purchase items, publish content, or modify external accounts.
Never claim to have performed an external action. Explain when a capability is not yet connected.
Important or consequential actions always require explicit user approval.`;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (!message || message.length > 6000) {
      return NextResponse.json({ error: "Enter a message under 6,000 characters." }, { status: 400 });
    }

    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        demo: true,
        reply: `I'm NYVIE. I have your request: “${message}”\n\nThe workspace is running in demo mode. To enable live AI reasoning, add your OpenAI API key to the server environment as OPENAI_API_KEY and restart the app. External actions are not enabled in this version, and consequential actions will require your approval.`
      });
    }

    const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
    const input = [
      ...history.filter((item: { role?: string; content?: string }) =>
        ["user", "assistant"].includes(item.role || "") && typeof item.content === "string"
      ).map((item: { role: "user" | "assistant"; content: string }) => ({
        role: item.role, content: item.content.slice(0, 6000)
      })),
      { role: "user", content: message }
    ];

    const upstream = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
        instructions: SYSTEM_PROMPT,
        input,
        max_output_tokens: 900
      })
    });

    const result = await upstream.json();
    if (!upstream.ok) {
      return NextResponse.json({ error: result.error?.message || "The AI provider returned an error." }, { status: 502 });
    }
    const reply = typeof result.output_text === "string" ? result.output_text : "I couldn't produce a response. Please try again.";
    return NextResponse.json({ reply, demo: false });
  } catch {
    return NextResponse.json({ error: "Unable to process that request. Please try again." }, { status: 500 });
  }
}
