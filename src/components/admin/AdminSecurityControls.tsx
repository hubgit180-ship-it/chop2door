"use client";

import { useState, FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function AdminSecurityControls() {
  const router = useRouter();
  const [showPinForm, setShowPinForm] = useState(false);
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleLogout() {
    setBusy(true);
    try {
      await fetch("/api/admin/pin-logout", { method: "POST" });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleChangePin(e: FormEvent) {
    e.preventDefault();
    setStatus(null);

    if (newPin.trim().length < 6) {
      setStatus({ type: "err", msg: "New PIN must be at least 6 characters." });
      return;
    }
    if (newPin !== confirmPin) {
      setStatus({ type: "err", msg: "New PIN and confirmation do not match." });
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/admin/change-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPin: currentPin.trim(),
          newPin: newPin.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setStatus({ type: "err", msg: data.error || "Could not update PIN." });
        return;
      }

      setStatus({ type: "ok", msg: "PIN updated. Signing you out..." });
      setCurrentPin("");
      setNewPin("");
      setConfirmPin("");

      setTimeout(() => {
        router.refresh();
      }, 900);
    } catch {
      setStatus({ type: "err", msg: "Network error. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative flex items-center gap-2">
      <button
        type="button"
        onClick={() => {
          setShowPinForm((v) => !v);
          setStatus(null);
        }}
        className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
      >
        Change PIN
      </button>

      <button
        type="button"
        onClick={handleLogout}
        disabled={busy}
        className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:opacity-50"
      >
        {busy && !showPinForm ? "Signing out..." : "Sign Out"}
      </button>

      {showPinForm && (
        <div className="absolute right-0 top-11 z-50 w-72 rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">
            Update Admin PIN
          </h3>

          <form onSubmit={handleChangePin} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Current PIN
              </label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                New PIN (6+ characters)
              </label>
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Confirm New PIN
              </label>
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>

            {status && (
              <p
                className={`text-xs font-medium ${
                  status.type === "ok" ? "text-emerald-700" : "text-red-600"
                }`}
              >
                {status.msg}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowPinForm(false);
                  setStatus(null);
                }}
                className="px-2 py-1 text-xs font-medium text-slate-500 hover:text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-md bg-emerald-800 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-emerald-900 disabled:opacity-50"
              >
                {busy ? "Saving..." : "Save PIN"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
