import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

// The raw participant token lives only in this HTTP-only cookie; Postgres stores its SHA-256 hash.
type Ctx = { params: Promise<{ code: string }> };
const cookieName = (code: string) => `quiz_${code.toUpperCase()}`;
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function GET(_req: Request, { params }: Ctx) {
  const { code } = await params;
  const token = (await cookies()).get(cookieName(code))?.value;
  if (!token) return NextResponse.json({ me: null });
  const { data, error } = await supabase.rpc("get_me", { p_code: code, p_token: token });
  if (error) return fail(error.message, 500);
  return NextResponse.json({ me: data });
}

export async function POST(req: Request, { params }: Ctx) {
  const { code } = await params;
  const body = await req.json().catch(() => ({}));
  const jar = await cookies();

  if (body.action === "join") {
    const { data, error } = await supabase.rpc("join_session", { p_code: code, p_name: String(body.name ?? "") });
    if (error) return fail(error.message);
    jar.set(cookieName(code), data.token, {
      httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 12,
      secure: process.env.NODE_ENV === "production" && new URL(req.url).protocol === "https:",
    });
    return NextResponse.json({ me: { id: data.participant_id, name: data.name, answer: null } });
  }

  if (body.action === "answer") {
    const token = jar.get(cookieName(code))?.value;
    if (!token) return fail("You are not registered in this game", 401);
    const { data, error } = await supabase.rpc("submit_answer", {
      p_code: code, p_token: token, p_question: String(body.questionId ?? ""), p_option: String(body.option ?? ""),
    });
    if (error) return fail(error.message);
    return NextResponse.json(data);
  }

  return fail("Unknown action");
}
