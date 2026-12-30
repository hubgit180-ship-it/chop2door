import { NextResponse } from "next/server";
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function hashPin(pin: string, salt: string) {
  return crypto.scryptSync(pin, salt, 64).toString("hex");
}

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

    const { data, error } = await supabaseAdmin
      .from("admin_pin_auth")
      .select("pin_hash")
      .eq("id", 1)
      .single();

    if (error || !data?.pin_hash) {
      return NextResponse.json(
        { error: "Admin PIN is not configured." },
        { status: 500 }
      );
    }

    const [salt, storedHash] = data.pin_hash.split(":");
    if (!salt || !storedHash) {
      return NextResponse.json(
        { error: "Invalid stored PIN hash format." },
        { status: 500 }
      );
    }

    const computed = hashPin(pin, salt);
    const computedBuf = Buffer.from(computed, "hex");
    const storedBuf = Buffer.from(storedHash, "hex");

    const valid =
      computedBuf.length === storedBuf.length &&
      crypto.timingSafeEqual(computedBuf, storedBuf);

    if (!valid) {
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
