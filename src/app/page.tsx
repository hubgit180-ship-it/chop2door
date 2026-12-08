"use client";

import React, { useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  User,
  Mail,
  Phone,
  Lock,
  ShieldCheck,
  X,
  MessageCircle,
  CheckCircle2,
} from "lucide-react";

export type AuthenticatedCustomer = {
  id: string;
  fullName: string;
  phone: string;
  email: string;
};

type Props = {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (customer: AuthenticatedCustomer) => void;
};

export default function CustomerAuthModal({ open, onClose, onAuthenticated }: Props) {
  const [mode, setMode] = useState<"login" | "register" | "verify">("register");

  // Register fields
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpChannel, setOtpChannel] = useState<"email" | "phone">("email");

  // OTP Verification fields
  const [otpCode, setOtpCode] = useState("");
  const [otpInfo, setOtpInfo] = useState("");
  const [whatsappOtpUrl, setWhatsappOtpUrl] = useState<string | null>(null);

  // Login fields
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);

    try {
      const res = await fetch("/api/customer-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "register",
          fullName,
          phone,
          email,
          password,
          otpChannel,
        }),
      });
      const data = await res.json();
      setBusy(false);

      if (!res.ok || !data.ok) {
        setError(data.error || "Registration failed.");
        return;
      }

      setOtpInfo(data.message);
      setWhatsappOtpUrl(data.whatsappOtpUrl || null);
      setMode("verify");
    } catch {
      setBusy(false);
      setError("Network error during registration.");
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);

    try {
      const res = await fetch("/api/customer-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify_otp",
          email,
          otp: otpCode,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        setBusy(false);
        setError(data.error || "Invalid OTP code.");
        return;
      }

      await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      setBusy(false);
      onAuthenticated(data.profile);
      onClose();
    } catch {
      setBusy(false);
      setError("Network error verifying OTP.");
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);

    try {
      const res = await fetch("/api/customer-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "resolve_login",
          identifier: loginIdentifier,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        setBusy(false);
        setError(data.error || "Account not found.");
        return;
      }

      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: data.email,
        password: loginPassword,
      });

      setBusy(false);

      if (signInErr) {
        setError("Incorrect password. Please try again.");
        return;
      }

      onAuthenticated(data.profile);
      onClose();
    } catch {
      setBusy(false);
      setError("Network error signing in.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden my-auto">
        <div className="bg-emerald-950 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-amber-400" />
            <h2 className="font-extrabold text-base">
              {mode === "verify"
                ? "Verify Your 6-Digit OTP"
                : mode === "register"
                ? "Create CHOP2DOOR Account"
                : "Customer Sign In"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-emerald-200 hover:bg-emerald-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {mode !== "verify" && (
            <div className="grid grid-cols-2 gap-1.5 bg-stone-100 p-1 rounded-xl text-xs font-extrabold">
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
                className={`py-2 rounded-lg transition ${
                  mode === "register"
                    ? "bg-emerald-900 text-amber-300"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                New Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`py-2 rounded-lg transition ${
                  mode === "login"
                    ? "bg-emerald-900 text-amber-300"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                Sign In
              </button>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-semibold p-3 rounded-xl">
              {error}
            </div>
          )}

          {mode === "register" && (
            <form onSubmit={handleRegister} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-stone-700 mb-1">Full Name *</label>
                <div className="relative">
                  <User className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    placeholder="e.g. Kwame Mensah"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full border border-stone-300 rounded-xl pl-9 pr-3 py-2.5"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">Phone Number *</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    placeholder="e.g. 024 123 4567"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full border border-stone-300 rounded-xl pl-9 pr-3 py-2.5"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">Gmail Address *</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    placeholder="e.g. kwame@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full border border-stone-300 rounded-xl pl-9 pr-3 py-2.5"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">Create Password *</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="Minimum 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full border border-stone-300 rounded-xl pl-9 pr-3 py-2.5"
                  />
                </div>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-2">
                <span className="block font-extrabold text-amber-950">
                  Where should we send your 6-digit verification OTP?
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setOtpChannel("email")}
                    className={`py-2 px-2.5 rounded-lg border font-bold flex items-center justify-center gap-1.5 transition ${
                      otpChannel === "email"
                        ? "bg-emerald-900 text-amber-300 border-emerald-900"
                        : "bg-white text-stone-700 border-stone-300"
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5" />
                    My Gmail
                  </button>

                  <button
                    type="button"
                    onClick={() => setOtpChannel("phone")}
                    className={`py-2 px-2.5 rounded-lg border font-bold flex items-center justify-center gap-1.5 transition ${
                      otpChannel === "phone"
                        ? "bg-emerald-900 text-amber-300 border-emerald-900"
                        : "bg-white text-stone-700 border-stone-300"
                    }`}
                  >
                    <Phone className="w-3.5 h-3.5" />
                    My Phone Number
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full bg-emerald-800 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-sm py-3 rounded-xl transition"
              >
                {busy
                  ? "Sending Verification Code..."
                  : `Register & Send OTP to ${otpChannel === "email" ? "Gmail" : "Phone"}`}
              </button>
            </form>
          )}

          {mode === "verify" && (
            <form onSubmit={handleVerifyOtp} className="space-y-3.5 text-xs">
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-950 p-3 rounded-xl space-y-1.5">
                <p className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>{otpInfo}</span>
                </p>
                {whatsappOtpUrl && (
                  <a
                    href={whatsappOtpUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 w-full inline-flex items-center justify-center gap-1.5 bg-amber-400 hover:bg-amber-300 text-emerald-950 font-extrabold py-2 px-3 rounded-lg transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Open WhatsApp to View My 6-Digit OTP
                  </a>
                )}
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  Enter 6-Digit Verification OTP *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  placeholder="000000"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                  className="w-full text-center tracking-[0.4em] text-lg font-black border border-stone-300 rounded-xl px-4 py-3"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full bg-emerald-800 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-sm py-3 rounded-xl transition"
              >
                {busy ? "Verifying..." : "Verify & Complete Registration"}
              </button>

              <button
                type="button"
                onClick={() => setMode("register")}
                className="w-full text-center text-stone-500 hover:text-stone-800 font-bold"
              >
                ← Change Gmail or Phone Number
              </button>
            </form>
          )}

          {mode === "login" && (
            <form onSubmit={handleLogin} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  Phone Number or Gmail *
                </label>
                <input
                  type="text"
                  required
                  placeholder="024 123 4567 or kwame@gmail.com"
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">Password *</label>
                <input
                  type="password"
                  required
                  placeholder="Enter your password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full bg-emerald-800 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-sm py-3 rounded-xl transition"
              >
                {busy ? "Signing In..." : "Sign In to CHOP2DOOR"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
