"use client";

import React, { useState } from "react";
import { createClient } from "@supabase/supabase-js";

// Initialize Supabase client (or import your existing client from @/lib/supabase)
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface CustomerAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (user: any) => void;
}

export default function CustomerAuthModal({
  isOpen,
  onClose,
  onSuccess,
}: CustomerAuthModalProps) {
  const [authMethod, setAuthMethod] = useState<"email" | "phone">("email");
  const [step, setStep] = useState<"input" | "otp">("input");
  const [contactValue, setContactValue] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  // Format Ghana phone numbers automatically (e.g., 024... -> +23324...)
  const formatPhone = (raw: string) => {
    const cleaned = raw.replace(/\s+/g, "");
    if (cleaned.startsWith("0") && cleaned.length === 10) {
      return "+233" + cleaned.slice(1);
    }
    return cleaned.startsWith("+") ? cleaned : `+233${cleaned}`;
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      if (authMethod === "email") {
        const { error } = await supabase.auth.signInWithOtp({
          email: contactValue.trim(),
          options: {
            shouldCreateUser: true,
          },
        });
        if (error) throw error;
        setMessage("A 6-digit verification code has been sent to your email.");
      } else {
        const formattedPhone = formatPhone(contactValue.trim());
        const { error } = await supabase.auth.signInWithOtp({
          phone: formattedPhone,
          options: {
            shouldCreateUser: true,
          },
        });
        if (error) throw error;
        setMessage(`A 6-digit code was sent to ${formattedPhone}.`);
      }

      setStep("otp");
    } catch (err: any) {
      setError(err.message || "Failed to send verification code.");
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
        const { data, error } = await supabase.auth.verifyOtp({
          email: contactValue.trim(),
          token: otp.trim(),
          type: "email",
        });
        if (error) throw error;
        if (onSuccess && data.user) onSuccess(data.user);
      } else {
        const formattedPhone = formatPhone(contactValue.trim());
        const { data, error } = await supabase.auth.verifyOtp({
          phone: formattedPhone,
          token: otp.trim(),
          type: "sms",
        });
        if (error) throw error;
        if (onSuccess && data.user) onSuccess(data.user);
      }

      resetAndClose();
    } catch (err: any) {
      setError(err.message || "Invalid or expired code. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const resetAndClose = () => {
    setStep("input");
    setContactValue("");
    setOtp("");
    setError(null);
    setMessage(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-gray-100">
        {/* Close Button */}
        <button
          onClick={resetAndClose}
          className="absolute right-4 top-4 text-gray-400 hover:text-gray-600 text-xl font-bold"
          aria-label="Close modal"
        >
          ✕
        </button>

        <h2 className="text-xl font-bold text-gray-900">
          {step === "input" ? "Sign In or Create Account" : "Enter Verification Code"}
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          {step === "input"
            ? "Track your orders and save delivery details."
            : `We sent a 6-digit code to ${contactValue}`}
        </p>

        {/* Method Toggle (Only shown on Step 1) */}
        {step === "input" && (
          <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-gray-100 p-1">
            <button
              type="button"
              onClick={() => {
                setAuthMethod("email");
                setContactValue("");
                setError(null);
              }}
              className={`rounded-lg py-2 text-sm font-medium transition ${
                authMethod === "email"
                  ? "bg-white text-gray-900 shadow-sm"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Email (Gmail)
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMethod("phone");
                setContactValue("");
                setError(null);
              }}
              className={`rounded-lg py-2 text-sm font-medium transition ${
                authMethod === "phone"
                  ? "bg-white text-gray-900 shadow-sm"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Phone (SMS/WhatsApp)
            </button>
          </div>
        )}

        {/* Alerts */}
        {error && (
          <div className="mt-4 rounded-lg bg-red-50 p-3 text-xs text-red-600 border border-red-200">
            {error}
          </div>
        )}
        {message && (
          <div className="mt-4 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-700 border border-emerald-200">
            {message}
          </div>
        )}

        {/* Step 1: Contact Input Form */}
        {step === "input" ? (
          <form onSubmit={handleSendOtp} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-gray-600 mb-1">
                {authMethod === "email" ? "Email Address" : "Mobile Number"}
              </label>
              <input
                type={authMethod === "email" ? "email" : "tel"}
                required
                value={contactValue}
                onChange={(e) => setContactValue(e.target.value)}
                placeholder={
                  authMethod === "email" ? "you@gmail.com" : "024 123 4567"
                }
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm focus:border-black focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-black py-3 text-sm font-semibold text-white hover:bg-gray-800 disabled:opacity-50 transition"
            >
              {loading ? "Sending Code..." : "Send 6-Digit Code"}
            </button>
          </form>
        ) : (
          /* Step 2: OTP Verification Form */
          <form onSubmit={handleVerifyOtp} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-gray-600 mb-1">
                6-Digit Verification Code
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-center text-lg font-bold tracking-[0.4em] focus:border-black focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading || otp.length < 6}
              className="w-full rounded-xl bg-black py-3 text-sm font-semibold text-white hover:bg-gray-800 disabled:opacity-50 transition"
            >
              {loading ? "Verifying..." : "Verify & Sign In"}
            </button>

            <div className="flex items-center justify-between text-xs text-gray-500 pt-1">
              <button
                type="button"
                onClick={() => {
                  setStep("input");
                  setOtp("");
                  setError(null);
                  setMessage(null);
                }}
                className="hover:underline"
              >
                ← Change {authMethod === "email" ? "email" : "number"}
              </button>
              <button
                type="button"
                onClick={handleSendOtp}
                disabled={loading}
                className="font-medium text-gray-800 hover:underline"
              >
                Resend code
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
