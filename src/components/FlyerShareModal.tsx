"use client";

import React, { useState } from "react";
import { X, Download, Share2, Check, Copy, Megaphone } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
  flyerImagePath?: string;
  whatsappNumber?: string;
  callNumber?: string;
  storeUrl?: string;
};

export default function FlyerShareModal({
  open,
  onClose,
  flyerImagePath = "/chop2door-logo.jpg",
  whatsappNumber = "0506680765",
  callNumber = "0530462111",
  storeUrl = "https://chop2door.markets",
}: Props) {
  const [imgMissing, setImgMissing] = useState(false);
  const [copiedAd, setCopiedAd] = useState(false);

  if (!open) return null;

  const activeUrl =
    typeof window !== "undefined" && window.location.origin
      ? window.location.origin
      : storeUrl;

  const adMessage =
    `🌾 *CHOP2DOOR CAPE COAST — FRESH MARKET & MILLING TO YOUR DOOR!* 🛵\n\n` +
    `Skip the market stress! Order clean foodstuffs measured in Cups, Olunkas & Rubbers—plus fresh corn & millet milling.\n\n` +
    `📍 *Delivery Areas:* UCC, Science, Abura, Kakumdo, Esuekyir, Ankaful, C/poly areas, Kotokuraba & Effutu\n` +
    `🕒 *Daily Delivery Hours:* 10:00 AM – 7:00 PM\n` +
    `💳 Easy Mobile Money checkout & instant printable/downloadable receipts!\n\n` +
    `🛒 *Order Online Here:* ${activeUrl}\n` +
    `💬 *WhatsApp:* ${whatsappNumber}\n` +
    `📞 *Call / MoMo:* ${callNumber}`;

  const triggerFlyerDownload = async () => {
    try {
      const response = await fetch(flyerImagePath);
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = "CHOP2DOOR-Flyer.jpg";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(objectUrl);
    } catch {
      const link = document.createElement("a");
      link.href = flyerImagePath;
      link.download = "CHOP2DOOR-Flyer.jpg";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const handleWhatsAppShareTogether = async () => {
    try {
      const res = await fetch(flyerImagePath);
      const blob = await res.blob();
      const file = new File([blob], "CHOP2DOOR-Flyer.jpg", {
        type: blob.type || "image/jpeg",
      });

      if (
        typeof navigator !== "undefined" &&
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: "CHOP2DOOR Cape Coast Delivery",
          text: adMessage,
          files: [file],
        });
        return;
      }
    } catch {
      // Fall through to download + WhatsApp text share if file share sheet is unavailable
    }

    await triggerFlyerDownload();
    const waUrl = `https://wa.me/?text=${encodeURIComponent(adMessage)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const handleFacebookShareTogether = async () => {
    try {
      const res = await fetch(flyerImagePath);
      const blob = await res.blob();
      const file = new File([blob], "CHOP2DOOR-Flyer.jpg", {
        type: blob.type || "image/jpeg",
      });

      if (
        typeof navigator !== "undefined" &&
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: "CHOP2DOOR Cape Coast Delivery",
          text: adMessage,
          files: [file],
        });
        return;
      }
    } catch {
      // Fall through to Facebook sharer URL
    }

    await triggerFlyerDownload();
    const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
      activeUrl
    )}&quote=${encodeURIComponent(adMessage)}`;
    window.open(fbUrl, "_blank", "noopener,noreferrer");
  };

  const handleCopyAdMessage = async () => {
    try {
      await navigator.clipboard.writeText(adMessage);
      setCopiedAd(true);
      setTimeout(() => setCopiedAd(false), 2000);
    } catch {
      // Ignore if clipboard unavailable
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        <div className="px-5 py-3.5 bg-emerald-950 text-white flex items-center justify-between shrink-0">
          <span className="font-extrabold text-sm flex items-center gap-2">
            <Share2 className="w-4 h-4 text-amber-400" />
            CHOP2DOOR Flyer &amp; Promo Ad
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-emerald-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          {/* Flyer Preview using /chop2door-logo.jpg */}
          <div className="rounded-2xl overflow-hidden border border-stone-200 bg-emerald-950 p-4 flex items-center justify-center">
            {!imgMissing ? (
              <img
                src={flyerImagePath}
                alt="CHOP2DOOR Flyer"
                onError={() => setImgMissing(true)}
                className="w-56 h-56 sm:w-64 sm:h-64 object-contain rounded-2xl bg-white p-2 shadow-lg"
              />
            ) : (
              <p className="text-amber-300 font-bold py-8 text-center">
                Make sure <strong>chop2door-logo.jpg</strong> is inside your{" "}
                <code>public/</code> folder.
              </p>
            )}
          </div>

          {/* Ready-to-Share Advert Message Box */}
          <div className="bg-amber-50/80 border border-amber-300 rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold text-amber-950 flex items-center gap-1.5">
                <Megaphone className="w-3.5 h-3.5 text-amber-600" />
                Advertisement Message (Shared With Flyer)
              </span>
              <button
                type="button"
                onClick={handleCopyAdMessage}
                className="inline-flex items-center gap-1 bg-white hover:bg-amber-100 border border-amber-300 text-emerald-950 font-extrabold px-2.5 py-1 rounded-lg transition"
              >
                {copiedAd ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Ad
                  </>
                )}
              </button>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-[11px] text-stone-800 bg-white border border-amber-200 rounded-xl p-3 leading-relaxed">
              {adMessage}
            </pre>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={triggerFlyerDownload}
              className="w-full inline-flex items-center justify-center gap-2 bg-emerald-900 hover:bg-emerald-800 text-amber-300 font-extrabold py-3 rounded-xl transition"
            >
              <Download className="w-4 h-4" />
              Download Flyer
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleWhatsAppShareTogether}
                className="inline-flex items-center justify-center gap-1.5 bg-[#25D366] hover:brightness-95 text-white font-extrabold py-2.5 px-3 rounded-xl transition"
              >
                Share Flyer + Ad on WhatsApp
              </button>

              <button
                type="button"
                onClick={handleFacebookShareTogether}
                className="inline-flex items-center justify-center gap-1.5 bg-[#1877F2] hover:brightness-95 text-white font-extrabold py-2.5 px-3 rounded-xl transition"
              >
                Share Flyer + Ad on Facebook
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
