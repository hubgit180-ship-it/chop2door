import { NextResponse } from "next/server";
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function signSession(payload: string) {
  const secret = process.env.ADMIN_SESSION_SECRET!;
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  return Buffer.from(`${payload}.${sig}`).toString("base64url");
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const pin = typeof body?.pin === "string" ? body.pin.trim() : "";

    if (!pin) {
      return NextResponse.json({ error: "PIN is required." }, { status: 400 });
    }

    const { data: isValid, error } = await supabaseAdmin.rpc(
      "verify_admin_pin",
      { input_pin: pin }
    );

    if (error) {
      return NextResponse.json(
        { error: "Unable to verify PIN right now." },
        { status: 500 }
      );
    }

    if (!isValid) {
      return NextResponse.json({ error: "Incorrect PIN." }, { status: 401 });
    }

    const exp = Date.now() + 1000 * 60 * 60 * 12; // 12 hours
    const token = signSession(`admin:${exp}`);

    const res = NextResponse.json({ ok: true });
    res.cookies.set("c2d_admin_session", token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    return res;
  } catch {
    return NextResponse.json(
      { error: "Unable to verify PIN right now." },
      { status: 500 }
    );
  }
}
