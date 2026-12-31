import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  ADMIN_COOKIE_NAME,
  requireAdminApiAuth,
} from "@/lib/admin-session";

export async function POST(req: NextRequest) {
  const denied = requireAdminApiAuth(req);
  if (denied) return denied;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json(
      { error: "Server auth configuration is incomplete." },
      { status: 500 }
    );
  }

  const body = await req.json().catch(() => null);
  const currentPin = typeof body?.currentPin === "string" ? body.currentPin.trim() : "";
  const newPin = typeof body?.newPin === "string" ? body.newPin.trim() : "";

  if (!currentPin || newPin.length < 6) {
    return NextResponse.json(
      { error: "Provide currentPin and a newPin of at least 6 characters." },
      { status: 400 }
    );
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase.rpc("change_admin_pin", {
    current_pin: currentPin,
    new_pin: newPin,
  });

  if (error) {
    return NextResponse.json(
      { error: "Unable to rotate PIN right now." },
      { status: 500 }
    );
  }

  if (data !== true) {
    return NextResponse.json(
      { error: "Current PIN did not match or new PIN is invalid." },
      { status: 400 }
    );
  }

  // Clear the active session cookie so you sign back in with the rotated PIN
  const res = NextResponse.json({ ok: true, rotated: true });
  res.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}
