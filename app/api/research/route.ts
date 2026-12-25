import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { research } from "@/lib/research";

export const runtime = "nodejs";

const bodySchema = z.object({
  query: z.string().trim().min(1).max(300)
});

export async function POST(request: NextRequest) {
  try {
    const parsed = bodySchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter a search query under 300 characters." }, { status: 400 });
    }
    const result = await research(parsed.data.query);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Research request failed. Please try again." }, { status: 500 });
  }
}
