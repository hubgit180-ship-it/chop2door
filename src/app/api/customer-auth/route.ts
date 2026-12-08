import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in server environment."
    );
  }

  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function normalizeGhanaPhone(raw: string) {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("233") && digits.length === 12) return `0${digits.slice(3)}`;
  if (digits.startsWith("0") && digits.length === 10) return digits;
  if (digits.length === 9) return `0${digits}`;
  return digits;
}

function toIntlGhanaPhone(localPhone: string) {
  return `233${localPhone.replace(/^0/, "")}`;
}

export async function POST(req: Request) {
  try {
    const supabaseAdmin = getSupabaseAdmin();
    const body = await req.json();
    const { action } = body;

    // 1. REGISTER & SEND OTP TO CHOSEN CHANNEL (EMAIL OR PHONE)
    if (action === "register") {
      const fullName = String(body.fullName || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "").trim();
      const phone = normalizeGhanaPhone(String(body.phone || ""));
      const otpChannel = body.otpChannel === "phone" ? "phone" : "email";

      if (!fullName || !email || !password || phone.length !== 10) {
        return NextResponse.json(
          { error: "Enter full name, valid 10-digit Ghana phone number, Gmail, and password." },
          { status: 400 }
        );
      }

      if (password.length < 6) {
        return NextResponse.json(
          { error: "Password must be at least 6 characters." },
          { status: 400 }
        );
      }

      const { data: existingPhone } = await supabaseAdmin
        .from("customer_profiles")
        .select("id")
        .eq("phone_number", phone)
        .maybeSingle();

      if (existingPhone) {
        return NextResponse.json(
          { error: "This phone number is already registered. Please sign in instead." },
          { status: 400 }
        );
      }

      const { data: existingEmail } = await supabaseAdmin
        .from("customer_profiles")
        .select("id")
        .eq("email", email)
        .maybeSingle();

      if (existingEmail) {
        return NextResponse.json(
          { error: "This Gmail address is already registered. Please sign in instead." },
          { status: 400 }
        );
      }

      const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: false,
        user_metadata: { full_name: fullName, phone_number: phone },
      });

      if (createErr || !created.user) {
        return NextResponse.json(
          { error: createErr?.message || "Could not create account." },
          { status: 400 }
        );
      }

      const otpCode = String(Math.floor(100000 + Math.random() * 900000));
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

      const { error: profileErr } = await supabaseAdmin.from("customer_profiles").insert({
        id: created.user.id,
        full_name: fullName,
        phone_number: phone,
        email,
        otp_channel: otpChannel,
        otp_code: otpCode,
        otp_expires_at: expiresAt,
        is_verified: false,
      });

      if (profileErr) {
        return NextResponse.json(
          { error: `Profile setup error: ${profileErr.message}` },
          { status: 400 }
        );
      }

      if (otpChannel === "email") {
        const { error: otpErr } = await supabaseAdmin.auth.signInWithOtp({
          email,
          options: { shouldCreateUser: false },
        });

        if (otpErr) {
          return NextResponse.json(
            { error: `Could not send email OTP: ${otpErr.message}` },
            { status: 400 }
          );
        }

        return NextResponse.json({
          ok: true,
          channel: "email",
          destination: email,
          message: `Verification email sent to ${email}. Enter the 6-digit code from your Gmail inbox (or Spam folder).`,
        });
      } else {
        const intlPhone = toIntlGhanaPhone(phone);
        const waText = encodeURIComponent(
          `Your CHOP2DOOR verification code is *${otpCode}*. It expires in 10 minutes.`
        );

        return NextResponse.json({
          ok: true,
          channel: "phone",
          destination: phone,
          whatsappOtpUrl: `https://wa.me/${intlPhone}?text=${waText}`,
          message: `6-digit OTP generated for ${phone}. Tap the button below to receive it on WhatsApp.`,
        });
      }
    }

    // 2. VERIFY OTP CODE
    if (action === "verify_otp") {
      const email = String(body.email || "").trim().toLowerCase();
      const otp = String(body.otp || "").trim();

      if (!email || otp.length !== 6) {
        return NextResponse.json({ error: "Enter the 6-digit OTP code." }, { status: 400 });
      }

      const { data: profile } = await supabaseAdmin
        .from("customer_profiles")
        .select("*")
        .eq("email", email)
        .maybeSingle();

      if (!profile) {
        return NextResponse.json({ error: "Account not found." }, { status: 404 });
      }

      let verified = false;

      if (
        profile.otp_code === otp &&
        profile.otp_expires_at &&
        new Date(profile.otp_expires_at).getTime() > Date.now()
      ) {
        verified = true;
      } else if (profile.otp_channel === "email") {
        const { error: supaOtpErr } = await supabaseAdmin.auth.verifyOtp({
          email,
          token: otp,
          type: "email",
        });
        if (!supaOtpErr) verified = true;
      }

      if (!verified) {
        return NextResponse.json(
          { error: "Invalid or expired 6-digit OTP code. Please try again." },
          { status: 400 }
        );
      }

      await supabaseAdmin.auth.admin.updateUserById(profile.id, {
        email_confirm: true,
      });

      await supabaseAdmin
        .from("customer_profiles")
        .update({ is_verified: true, otp_code: null, otp_expires_at: null })
        .eq("id", profile.id);

      return NextResponse.json({
        ok: true,
        profile: {
          id: profile.id,
          fullName: profile.full_name,
          phone: profile.phone_number,
          email: profile.email,
        },
      });
    }

    // 3. RESOLVE PHONE OR GMAIL FOR LOGIN
    if (action === "resolve_login") {
      const identifier = String(body.identifier || "").trim().toLowerCase();
      if (!identifier) {
        return NextResponse.json({ error: "Enter your Gmail or Phone Number." }, { status: 400 });
      }

      const isEmail = identifier.includes("@");
      const query = supabaseAdmin.from("customer_profiles").select("*");
      const { data: profile } = isEmail
        ? await query.eq("email", identifier).maybeSingle()
        : await query.eq("phone_number", normalizeGhanaPhone(identifier)).maybeSingle();

      if (!profile) {
        return NextResponse.json(
          { error: "No account found with that Gmail or phone number." },
          { status: 404 }
        );
      }

      if (!profile.is_verified) {
        return NextResponse.json(
          { error: "Account not yet verified. Please complete OTP verification." },
          { status: 403 }
        );
      }

      return NextResponse.json({
        ok: true,
        email: profile.email,
        profile: {
          id: profile.id,
          fullName: profile.full_name,
          phone: profile.phone_number,
          email: profile.email,
        },
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Server error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
