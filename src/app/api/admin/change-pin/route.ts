import { NextResponse } from "next/server";
import crypto from "crypto";
import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function hasValidSession(cookieVal?: string) {
  if (!cookieVal) return false;
  try {
    const decoded = Buffer.from(cookieVal, "base64url").toString("utf8");
    const lastDot = decoded.lastIndexOf(".");
    if (lastDot === -1) return false;

    const payload = decoded.slice(0, lastDot);
    const sig = decoded.slice(lastDot + 1);
    const [prefix, expStr] = payload.split(":");

    if (prefix !== "admin" || !expStr || Date.now() > Number(expStr)) {
      return false;
    }

    const expected = crypto
      .createHmac("sha256", process.env.ADMIN_SESSION_SECRET!)
      .update(payload)
      .digest("hex");

    const sigBuf = Buffer.from(sig, "hex");
    const expBuf = Buffer.from(expected, "hex");
    return sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
  } catch {
    return false;
  }
}

function hashPin(pin: string, salt: string) {
  return crypto.scryptSync(pin, salt, 64).toString("hex");
}

function makePinHash(pin: string) {
  const salt = crypto.randomBytes(16).toString("hex");
  return `${salt}:${hashPin(pin, salt)}`;
}

export async function POST(req: Request) {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get("c2d_admin_session")?.value;

    if (!hasValidSession(sessionCookie)) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const currentPin =
      typeof body?.currentPin === "string" ? body.currentPin.trim() : "";
    const newPin =
      typeof body?.newPin === "string" ? body.newPin.trim() : "";

    if (!/^[A-Za-z0-9]{4,12}$/.test(newPin)) {
      return NextResponse.json(
        { error: "New PIN must be 4–12 letters or numbers." },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("admin_pin_auth")
      .select("pin_hash")
      .eq("id", 1)
      .single();

    if (error || !data?.pin_hash) {
      return NextResponse.json(
        { error: "Admin PIN record not found in Supabase." },
        { status: 500 }
      );
    }

    const [salt, storedHash] = data.pin_hash.split(":");
    if (!salt || !storedHash) {
      return NextResponse.json(
        { error: "Stored PIN hash is not in salt:scrypt format." },
        { status: 500 }
      );
    }

    const compBuf = Buffer.from(hashPin(currentPin, salt), "hex");
    const storeBuf = Buffer.from(storedHash, "hex");
    const currentOk =
      compBuf.length === storeBuf.length &&
      crypto.timingSafeEqual(compBuf, storeBuf);

    if (!currentOk) {
      return NextResponse.json(
        { error: "Current PIN is incorrect." },
        { status: 401 }
      );
    }

    const { error: updateErr } = await supabaseAdmin
      .from("admin_pin_auth")
      .update({
        pin_hash: makePinHash(newPin),
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Unable to update PIN right now." },
      { status: 500 }
    );
  }
}
