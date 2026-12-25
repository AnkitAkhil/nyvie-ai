import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const bodySchema = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(8).max(100),
  action: z.enum(["sign-up", "sign-in"])
});

/**
 * Handles both sign-up and sign-in. Email confirmation is off, so sign-up
 * returns a session immediately. Runs server-side so no auth logic or keys
 * live in frontend code.
 */
export async function POST(request: NextRequest) {
  try {
    const parsed = bodySchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Enter a valid email and a password of at least 8 characters." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    if (!supabase) {
      return NextResponse.json({ error: "Accounts are not configured yet." }, { status: 503 });
    }

    const { email, password, action } = parsed.data;
    const result = action === "sign-up"
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });

    if (result.error) {
      const message = result.error.message.includes("already registered")
        ? "That email is already registered — sign in instead."
        : result.error.message.includes("Invalid login")
          ? "Incorrect email or password."
          : "Couldn't complete that. Check your details and try again.";
      return NextResponse.json({ error: message }, { status: 401 });
    }

    return NextResponse.json({
      user: result.data.user ? { email: result.data.user.email } : null
    });
  } catch {
    return NextResponse.json({ error: "Sign-in failed. Please try again." }, { status: 500 });
  }
}
