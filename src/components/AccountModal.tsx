"use client";

import React, { useEffect, useState } from "react";
import { SupabaseClient, User } from "@supabase/supabase-js";
import {
  X,
  UserCircle2,
  LogOut,
  Package,
  Printer,
  CheckCircle2,
  Mail,
  Phone,
  Lock,
} from "lucide-react";

type Profile = {
  id: string;
  full_name: string;
  phone: string;
  email: string;
  default_zone: string;
  default_landmark: string;
};

type AccountOrder = {
  order_code: string;
  customer_name: string;
  customer_phone: string;
  delivery_zone: string;
  landmark: string | null;
  delivery_window: string;
  subtotal_ghc: number;
  status: string;
  momo_transaction_id: string | null;
  payment_confirmed: boolean;
  created_at: string;
  items_summary: Array<{
    productName: string;
    variety?: string;
    prepService?: string;
    unitLabel: string;
    priceGhc: number;
    quantity: number;
  }> | null;
};

type Props = {
  open: boolean;
  onClose: () => void;
  supabase: SupabaseClient;
  user: User | null;
  profile: Profile | null;
  zones: string[];
  onAuthChange: (user: User | null, profile: Profile | null) => void;
  onPrintReceipt: (order: AccountOrder) => void;
};

/**
 * Converts a phone number (e.g. 0241234567) to a synthetic auth email so
 * customers can sign up/in with Phone + Password without waiting for SMS OTP.
 */
function identifierToAuthEmail(raw: string): { authEmail: string; isPhone: boolean; cleanPhone: string } {
  const trimmed = raw.trim();
  if (trimmed.includes("@")) {
    return { authEmail: trimmed.toLowerCase(), isPhone: false, cleanPhone: "" };
  }
  const digits = trimmed.replace(/\D/g, "");
  const intl = digits.startsWith("0")
    ? `233${digits.slice(1)}`
    : digits.startsWith("233")
    ? digits
    : `233${digits}`;
  return {
    authEmail: `${intl}@phone.chop2door.markets`,
    isPhone: true,
    cleanPhone: trimmed,
  };
}

export default function AccountModal({
  open,
  onClose,
  supabase,
  user,
  profile,
  zones,
  onAuthChange,
  onPrintReceipt,
}: Props) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [tab, setTab] = useState<"profile" | "orders">("profile");

  // Auth form fields
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authMsg, setAuthMsg] = useState<{ type: "error" | "success"; text: string } | null>(null);

  // Profile editor fields
  const [pName, setPName] = useState("");
  const [pPhone, setPPhone] = useState("");
  const [pZone, setPZone] = useState("");
  const [pLandmark, setPLandmark] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  // Order history
  const [orders, setOrders] = useState<AccountOrder[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  useEffect(() => {
    if (profile) {
      setPName(profile.full_name || "");
      setPPhone(profile.phone || "");
      setPZone(profile.default_zone || "");
      setPLandmark(profile.default_landmark || "");
    }
  }, [profile]);

  useEffect(() => {
    if (!open || !user || tab !== "orders") return;
    const loadOrders = async () => {
      setLoadingOrders(true);
      const { data } = await supabase
        .from("orders")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);
      setOrders((data as AccountOrder[]) || []);
      setLoadingOrders(false);
    };
    loadOrders();
  }, [open, user, tab, supabase]);

  if (!open) return null;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthMsg(null);

    if (!identifier.trim() || password.length < 6) {
      setAuthMsg({
        type: "error",
        text: "Enter a valid phone number or email and a password (at least 6 characters).",
      });
      return;
    }

    const { authEmail, isPhone, cleanPhone } = identifierToAuthEmail(identifier);
    setAuthBusy(true);

    if (mode === "signup") {
      if (!fullName.trim()) {
        setAuthBusy(false);
        setAuthMsg({ type: "error", text: "Please enter your full name." });
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email: authEmail,
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            phone: isPhone ? cleanPhone : "",
          },
        },
      });

      if (error) {
        setAuthBusy(false);
        setAuthMsg({ type: "error", text: error.message });
        return;
      }

      if (data.user) {
        const newProfile: Profile = {
          id: data.user.id,
          full_name: fullName.trim(),
          phone: isPhone ? cleanPhone : "",
          email: isPhone ? "" : authEmail,
          default_zone: "",
          default_landmark: "",
        };
        await supabase.from("profiles").upsert(newProfile);
        onAuthChange(data.user, newProfile);
        setAuthMsg({ type: "success", text: "Account created! You are signed in." });
      }
      setAuthBusy(false);
      return;
    }

    // Sign In
    const { data, error } = await supabase.auth.signInWithPassword({
      email: authEmail,
      password,
    });

    if (error) {
      setAuthBusy(false);
      setAuthMsg({
        type: "error",
        text: "Invalid phone/email or password. Please check and try again.",
      });
      return;
    }

    if (data.user) {
      const { data: prof } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", data.user.id)
        .maybeSingle();
      onAuthChange(data.user, (prof as Profile) || null);
    }
    setAuthBusy(false);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    setProfileMsg(null);

    const updated: Profile = {
      id: user.id,
      full_name: pName.trim(),
      phone: pPhone.trim(),
      email: profile?.email || (user.email?.endsWith("@phone.chop2door.markets") ? "" : user.email || ""),
      default_zone: pZone,
      default_landmark: pLandmark.trim(),
    };

    const { error } = await supabase.from("profiles").upsert(updated);
    setSavingProfile(false);

    if (error) {
      setProfileMsg(`Error: ${error.message}`);
      return;
    }
    onAuthChange(user, updated);
    setProfileMsg("Saved! Your checkout details will auto-fill next time.");
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    onAuthChange(null, null);
    setIdentifier("");
    setPassword("");
    setAuthMsg(null);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3.5 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
      >
        <div className="px-4 sm:px-5 py-3.5 bg-emerald-950 text-white flex items-center justify-between shrink-0">
          <span className="font-extrabold text-sm flex items-center gap-2">
            <UserCircle2 className="w-5 h-5 text-amber-400" />
            {user ? "My Chop2Door Account" : mode === "signin" ? "Customer Sign In" : "Create Account"}
          </span>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-emerald-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs">
          {!user ? (
            <>
              <div className="grid grid-cols-2 bg-stone-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setMode("signin");
                    setAuthMsg(null);
                  }}
                  className={`py-2 rounded-lg font-extrabold transition ${
                    mode === "signin" ? "bg-emerald-900 text-amber-300 shadow-xs" : "text-stone-600"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setAuthMsg(null);
                  }}
                  className={`py-2 rounded-lg font-extrabold transition ${
                    mode === "signup" ? "bg-emerald-900 text-amber-300 shadow-xs" : "text-stone-600"
                  }`}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-3">
                {mode === "signup" && (
                  <div>
                    <label className="block font-bold text-stone-700 mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Ama Mensah"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5"
                    />
                  </div>
                )}

                <div>
                  <label className="block font-bold text-stone-700 mb-1">
                    Phone Number or Email *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400">
                      {identifier.includes("@") ? (
                        <Mail className="w-4 h-4" />
                      ) : (
                        <Phone className="w-4 h-4" />
                      )}
                    </span>
                    <input
                      type="text"
                      required
                      placeholder="024XXXXXXX or you@email.com"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      className="w-full border border-stone-300 rounded-xl pl-10 pr-3.5 py-2.5"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">Password *</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      placeholder="At least 6 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full border border-stone-300 rounded-xl pl-10 pr-3.5 py-2.5"
                    />
                  </div>
                </div>

                {authMsg && (
                  <p
                    className={`font-bold text-center ${
                      authMsg.type === "error" ? "text-red-600" : "text-emerald-700"
                    }`}
                  >
                    {authMsg.text}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full bg-emerald-900 hover:bg-emerald-800 disabled:opacity-50 text-amber-300 font-black text-sm py-3 rounded-xl transition"
                >
                  {authBusy
                    ? "Please wait..."
                    : mode === "signin"
                    ? "Sign In"
                    : "Create My Account"}
                </button>
              </form>

              <p className="text-[11px] text-stone-500 text-center">
                Save your delivery address and view all your past Chop2Door receipts anytime.
              </p>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                <div>
                  <p className="font-black text-sm text-emerald-950">
                    {profile?.full_name || "Customer"}
                  </p>
                  <p className="text-[11px] text-emerald-700">
                    {profile?.phone || profile?.email || "Signed in"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1 bg-white border border-stone-300 hover:bg-red-50 hover:text-red-700 text-stone-700 font-bold px-3 py-1.5 rounded-lg"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>

              <div className="grid grid-cols-2 bg-stone-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setTab("profile")}
                  className={`py-2 rounded-lg font-extrabold transition ${
                    tab === "profile" ? "bg-white text-emerald-950 shadow-xs" : "text-stone-600"
                  }`}
                >
                  Profile &amp; Address
                </button>
                <button
                  type="button"
                  onClick={() => setTab("orders")}
                  className={`py-2 rounded-lg font-extrabold inline-flex items-center justify-center gap-1 transition ${
                    tab === "orders" ? "bg-white text-emerald-950 shadow-xs" : "text-stone-600"
                  }`}
                >
                  <Package className="w-3.5 h-3.5" />
                  My Orders
                </button>
              </div>

              {tab === "profile" ? (
                <form onSubmit={handleSaveProfile} className="space-y-3">
                  <div>
                    <label className="block font-bold text-stone-700 mb-1">Full Name</label>
                    <input
                      type="text"
                      value={pName}
                      onChange={(e) => setPName(e.target.value)}
                      className="w-full border border-stone-300 rounded-xl px-3 py-2.5"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-stone-700 mb-1">
                      Phone / WhatsApp Number
                    </label>
                    <input
                      type="tel"
                      value={pPhone}
                      onChange={(e) => setPPhone(e.target.value)}
                      placeholder="e.g. 024XXXXXXX"
                      className="w-full border border-stone-300 rounded-xl px-3 py-2.5"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-stone-700 mb-1">Default Area</label>
                    <select
                      value={pZone}
                      onChange={(e) => setPZone(e.target.value)}
                      className="w-full border border-stone-300 rounded-xl px-3 py-2.5 bg-white font-bold"
                    >
                      <option value="">Select default area...</option>
                      {zones.map((z) => (
                        <option key={z} value={z}>
                          {z}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-stone-700 mb-1">Default Landmark</label>
                    <input
                      type="text"
                      value={pLandmark}
                      onChange={(e) => setPLandmark(e.target.value)}
                      placeholder="e.g. Valco Hall Gate, Abura..."
                      className="w-full border border-stone-300 rounded-xl px-3 py-2.5"
                    />
                  </div>
                  {profileMsg && (
                    <p className="text-emerald-700 font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      {profileMsg}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="w-full bg-emerald-900 hover:bg-emerald-800 text-amber-300 font-extrabold py-2.5 rounded-xl"
                  >
                    {savingProfile ? "Saving..." : "Save Profile"}
                  </button>
                </form>
              ) : loadingOrders ? (
                <p className="text-center text-stone-500 py-8">Loading your orders...</p>
              ) : orders.length === 0 ? (
                <p className="text-center text-stone-500 py-8">
                  You haven&apos;t placed any orders under this account yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {orders.map((ord) => (
                    <div
                      key={ord.order_code}
                      className="bg-stone-50 border border-stone-200 rounded-xl p-3 flex items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-black text-emerald-950">{ord.order_code}</p>
                        <p className="text-[11px] text-stone-500">
                          {new Date(ord.created_at).toLocaleDateString("en-GH", {
                            dateStyle: "medium",
                          })}{" "}
                          • {ord.status}
                        </p>
                        <p className="font-extrabold text-emerald-800">
                          GH₵ {Number(ord.subtotal_ghc).toFixed(2)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onPrintReceipt(ord)}
                        className="inline-flex items-center gap-1 bg-white border border-stone-300 hover:bg-stone-100 text-stone-800 font-bold px-2.5 py-2 rounded-lg shrink-0"
                      >
                        <Printer className="w-3.5 h-3.5 text-emerald-800" />
                        Receipt
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
