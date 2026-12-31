import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  ADMIN_COOKIE_NAME,
  createAdminSessionToken,
} from "@/lib/admin-session";

type AttemptRecord = {
  failures: number;
  lockedUntil: number;
};

const MAX_FAILURES = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

// Best-effort per-instance throttle on serverless; pair with DB/Redis for strict global limits.
const attempts = new Map<string, AttemptRecord>();

function getClientIp(req: NextRequest): string {
  const forwardedFor = req.headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0].trim();
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

function setSessionCookie(res: NextResponse, token: string, maxAge: number) {
  res.cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  });
}

export async function POST(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey || !process.env.ADMIN_SESSION_SECRET) {
    return NextResponse.json(
      { error: "Server auth configuration is incomplete." },
      { status: 500 }
    );
  }

  const ip = getClientIp(req);
  const now = Date.now();
  const current = attempts.get(ip);

  if (current && current.lockedUntil > now) {
    const retryAfterSeconds = Math.max(1, Math.ceil((current.lockedUntil - now) / 1000));
    return NextResponse.json(
      { error: "Too many failed PIN attempts. Try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfterSeconds) },
      }
    );
  }

  const body = await req.json().catch(() => null);
  const pin = typeof body?.pin === "string" ? body.pin.trim() : "";
  if (!pin) {
    return NextResponse.json({ error: "PIN is required." }, { status: 400 });
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase.rpc("verify_admin_pin", {
    input_pin: pin,
  });

  if (error) {
    return NextResponse.json(
      { error: "Unable to verify PIN right now." },
      { status: 500 }
    );
  }

  if (data !== true) {
    const nextFailures = (current?.failures ?? 0) + 1;
    const lockedUntil = nextFailures >= MAX_FAILURES ? now + LOCKOUT_MS : 0;
    attempts.set(ip, { failures: nextFailures, lockedUntil });

    return NextResponse.json(
      {
        error:
          nextFailures >= MAX_FAILURES
            ? "Too many failed PIN attempts. Locked for 15 minutes."
            : "Invalid PIN.",
      },
      { status: 401 }
    );
  }

  attempts.delete(ip);

  try {
    const { token, maxAge } = createAdminSessionToken();
    const res = NextResponse.json({ ok: true });
    setSessionCookie(res, token, maxAge);
    return res;
  } catch {
    return NextResponse.json(
      { error: "Session signing configuration is invalid." },
      { status: 500 }
    );
  }
}
