"use client";

import React, { useState } from "react";
import { createClient, User } from "@supabase/supabase-js";
import { X, Phone, Mail, UserCheck, ArrowLeft } from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface CustomerAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (user: User) => void;
}

export default function CustomerAuthModal({
  isOpen,
  onClose,
  onSuccess,
}: CustomerAuthModalProps) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [authMethod, setAuthMethod] = useState<"phone" | "email">("phone");
  const [step, setStep] = useState<"input" | "otp">("input");

  const [fullName, setFullName] = useState("");
  const [contactValue, setContactValue] = useState("");
  const [otp, setOtp] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  // Format Ghana numbers automatically (024XXXXXXX -> +23324XXXXXXX)
  const formatGhanaPhone = (raw: string) => {
    const cleaned = raw.replace(/\s+/g, "").replace(/-/g, "");
    if (cleaned.startsWith("0") && cleaned.length === 10) {
      return "+233" + cleaned.slice(1);
    }
    if (cleaned.startsWith("233") && !cleaned.startsWith("+")) {
      return `+${cleaned}`;
    }
    return cleaned.startsWith("+") ? cleaned : `+233${cleaned}`;
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const metadata =
        mode === "signup" && fullName.trim()
          ? { full_name: fullName.trim() }
          : undefined;

      if (authMethod === "email") {
        const { error: otpErr } = await supabase.auth.signInWithOtp({
          email: contactValue.trim().toLowerCase(),
          options: {
            shouldCreateUser: true,
            data: metadata,
          },
        });
        if (otpErr) throw otpErr;
        setMessage("A 6-digit verification code has been sent to your email.");
      } else {
        const formattedPhone = formatGhanaPhone(contactValue.trim());
        const { error: otpErr } = await supabase.auth.signInWithOtp({
          phone: formattedPhone,
          options: {
            shouldCreateUser: true,
            data: metadata,
          },
        });
        if (otpErr) throw otpErr;
        setMessage(`A 6-digit code was sent to ${formattedPhone}.`);
      }

      setStep("otp");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Could not send verification code.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (authMethod === "email") {
        const { data, error: verifyErr } = await supabase.auth.verifyOtp({
          email: contactValue.trim().toLowerCase(),
          token: otp.trim(),
          type: "email",
        });
        if (verifyErr) throw verifyErr;

        if (data.user && mode === "signup" && fullName.trim()) {
          await supabase.auth.updateUser({
            data: { full_name: fullName.trim() },
          });
        }
        if (onSuccess && data.user) onSuccess(data.user);
      } else {
        const formattedPhone = formatGhanaPhone(contactValue.trim());
        const { data, error: verifyErr } = await supabase.auth.verifyOtp({
          phone: formattedPhone,
          token: otp.trim(),
          type: "sms",
        });
        if (verifyErr) throw verifyErr;

        if (data.user && mode === "signup" && fullName.trim()) {
          await supabase.auth.updateUser({
            data: { full_name: fullName.trim() },
          });
        }
        if (onSuccess && data.user) onSuccess(data.user);
      }

      resetAndClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Invalid or expired code. Please try again.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const resetAndClose = () => {
    setStep("input");
    setFullName("");
    setContactValue("");
    setOtp("");
    setError(null);
    setMessage(null);
    onClose();
  };

  return (
    <div
      onClick={resetAndClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-3.5 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-2xl bg-white shadow-2xl border border-stone-200 overflow-hidden"
      >
        {/* Header */}
        <div className="bg-emerald-950 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-base font-black leading-tight">
                {step === "otp"
                  ? "Verify Your Code"
                  : mode === "signin"
                  ? "Customer Sign In"
                  : "Create Customer Account"}
              </h2>
              <p className="text-[11px] text-emerald-200">
                CHOP2DOOR Cape Coast • Fast Checkout &amp; Order Tracking
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="p-1.5 rounded-lg hover:bg-emerald-800 text-emerald-200"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Sign In / Sign Up Switcher */}
          {step === "input" && (
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-stone-100 p-1 text-xs font-extrabold">
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setError(null);
                }}
                className={`rounded-lg py-2 transition ${
                  mode === "signin"
                    ? "bg-emerald-900 text-amber-300 shadow-xs"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError(null);
                }}
                className={`rounded-lg py-2 transition ${
                  mode === "signup"
                    ? "bg-emerald-900 text-amber-300 shadow-xs"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                Sign Up (Register)
              </button>
            </div>
          )}

          {/* Phone / Email Toggle */}
          {step === "input" && (
            <div className="grid grid-cols-2 gap-2 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setAuthMethod("phone");
                  setContactValue("");
                  setError(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 transition ${
                  authMethod === "phone"
                    ? "border-emerald-700 bg-emerald-50 text-emerald-950 font-extrabold"
                    : "border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
                }`}
              >
                <Phone className="w-3.5 h-3.5 text-emerald-700" />
                <span>Phone Number</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAuthMethod("email");
                  setContactValue("");
                  setError(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 transition ${
                  authMethod === "email"
                    ? "border-emerald-700 bg-emerald-50 text-emerald-950 font-extrabold"
                    : "border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
                }`}
              >
                <Mail className="w-3.5 h-3.5 text-emerald-700" />
                <span>Email Address</span>
              </button>
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          {message && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-800">
              {message}
            </div>
          )}

          {step === "input" ? (
            <form onSubmit={handleSendOtp} className="space-y-3 text-xs">
              {mode === "signup" && (
                <div>
                  <label className="block font-bold text-stone-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Ama Mensah"
                    className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  {authMethod === "phone"
                    ? "Mobile / WhatsApp Number *"
                    : "Email Address *"}
                </label>
                <input
                  type={authMethod === "phone" ? "tel" : "email"}
                  required
                  value={contactValue}
                  onChange={(e) => setContactValue(e.target.value)}
                  placeholder={
                    authMethod === "phone"
                      ? "e.g. 024 123 4567"
                      : "e.g. ama@gmail.com"
                  }
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-emerald-900 hover:bg-emerald-800 disabled:opacity-50 py-3 text-xs font-black text-amber-300 shadow-sm transition"
              >
                {loading
                  ? "Sending Code..."
                  : mode === "signup"
                  ? "Send Code & Register"
                  : "Send Sign-In Code"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  Enter 6-Digit Code *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  placeholder="123456"
                  className="w-full rounded-xl border border-stone-300 px-4 py-3 text-center text-lg font-black tracking-[0.4em] focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading || otp.length < 6}
                className="w-full rounded-xl bg-emerald-900 hover:bg-emerald-800 disabled:opacity-50 py-3 text-xs font-black text-amber-300 shadow-sm transition"
              >
                {loading
                  ? "Verifying..."
                  : mode === "signup"
                  ? "Complete Registration"
                  : "Verify & Sign In"}
              </button>

              <div className="flex items-center justify-between pt-1 text-[11px] text-stone-600">
                <button
                  type="button"
                  onClick={() => {
                    setStep("input");
                    setOtp("");
                    setError(null);
                    setMessage(null);
                  }}
                  className="inline-flex items-center gap-1 font-bold hover:text-stone-900"
                >
                  <ArrowLeft className="w-3 h-3" />
                  <span>Change {authMethod === "phone" ? "number" : "email"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={loading}
                  className="font-extrabold text-emerald-800 hover:underline"
                >
                  Resend Code
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
