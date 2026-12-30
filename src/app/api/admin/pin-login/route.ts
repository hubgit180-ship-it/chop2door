import { NextResponse } from "next/server";
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";

function signSession(payload: string, secret: string) {
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  return Buffer.from(`${payload}.${sig}`).toString("base64url");
}

export async function POST(req: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const sessionSecret = process.env.ADMIN_SESSION_SECRET;

    if (!supabaseUrl || !serviceRoleKey || !sessionSecret) {
      console.error("pin-login missing env vars:", {
        hasUrl: Boolean(supabaseUrl),
        hasServiceRoleKey: Boolean(serviceRoleKey),
        hasSessionSecret: Boolean(sessionSecret),
      });
      return NextResponse.json(
        { error: "Server auth configuration is incomplete." },
        { status: 500 }
      );
    }

    const body = await req.json().catch(() => null);
    const pin = typeof body?.pin === "string" ? body.pin.trim() : "";

    if (!pin) {
      return NextResponse.json({ error: "PIN is required." }, { status: 400 });
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: isValid, error } = await supabaseAdmin.rpc(
      "verify_admin_pin",
      { input_pin: pin }
    );

    if (error) {
      console.error("pin-login rpc error:", {
        message: error.message,
        details: error.details,
        hint: error.hint,
        code: error.code,
      });
      return NextResponse.json(
        { error: "Unable to verify PIN right now." },
        { status: 500 }
      );
    }

    if (!isValid) {
      return NextResponse.json({ error: "Incorrect PIN." }, { status: 401 });
    }

    const exp = Date.now() + 1000 * 60 * 60 * 12; // 12 hours
    const token = signSession(`admin:${exp}`, sessionSecret);

    const res = NextResponse.json({ ok: true });
    res.cookies.set("c2d_admin_session", token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    return res;
  } catch (err) {
    console.error("pin-login unexpected error:", err);
    return NextResponse.json(
      { error: "Unable to verify PIN right now." },
      { status: 500 }
    );
  }
}
