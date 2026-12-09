"use client";

import React, { useState } from "react";
import { X, Download, Share2, Check, Copy, Megaphone } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
  flyerImagePath?: string;
  whatsappNumber?: string;
  storeUrl?: string;
};

export default function FlyerShareModal({
  open,
  onClose,
  flyerImagePath = "/chop2door-flyer.png",
  whatsappNumber = "0506680765",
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
    `📞 *WhatsApp / Call:* ${whatsappNumber}`;

  const generateFallbackFlyerDataUrl = (): string => {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";

    ctx.fillStyle = "#022c22";
    ctx.fillRect(0, 0, 1080, 1350);

    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 18;
    ctx.strokeRect(48, 48, 984, 1254);

    ctx.fillStyle = "#fbbf24";
    ctx.font = "900 34px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("CAPE COAST MARKET & MILLING DELIVERY", 540, 175);

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 104px sans-serif";
    ctx.fillText("CHOP2DOOR", 540, 310);

    ctx.fillStyle = "#a7f3d0";
    ctx.font = "700 38px sans-serif";
    ctx.fillText("Clean Foodstuffs & Fresh Milling Delivered Fast", 540, 390);

    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(340, 445, 400, 6);

    const lines = [
      "UCC • Science • Abura • Kotokuraba",
      "Kakumdo • Esuekyir • Ankaful • Effutu • C/poly",
      "Measured in Cups, Olunkas & Rubbers",
    ];
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 35px sans-serif";
    lines.forEach((line, idx) => {
      ctx.fillText(line, 540, 555 + idx * 66);
    });

    ctx.fillStyle = "#064e3b";
    ctx.fillRect(110, 795, 860, 235);
    ctx.fillStyle = "#fbbf24";
    ctx.font = "900 40px sans-serif";
    ctx.fillText("DAILY DELIVERIES: 10:00 AM – 7:00 PM", 540, 875);
    ctx.fillStyle = "#ecfdf5";
    ctx.font = "700 34px sans-serif";
    ctx.fillText(`WhatsApp / Call: ${whatsappNumber}`, 540, 940);
    ctx.fillText(`Order: ${activeUrl.replace(/^https?:\/\//, "")}`, 540, 995);

    ctx.fillStyle = "#fbbf24";
    ctx.font = "900 38px sans-serif";
    ctx.fillText("FAST MOMO CHECKOUT & INSTANT RECEIPT", 540, 1165);

    return canvas.toDataURL("image/png");
  };

  const handleDownloadFlyer = () => {
    const link = document.createElement("a");
    link.href = !imgMissing ? flyerImagePath : generateFallbackFlyerDataUrl();
    link.download = "CHOP2DOOR-Cape-Coast-Flyer.png";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleWhatsAppShare = async () => {
    if (typeof navigator !== "undefined" && navigator.share && navigator.canShare) {
      try {
        const res = await fetch(imgMissing ? generateFallbackFlyerDataUrl() : flyerImagePath);
        const blob = await res.blob();
        const file = new File([blob], "CHOP2DOOR-Cape-Coast-Flyer.png", { type: "image/png" });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: "CHOP2DOOR Cape Coast Delivery",
            text: adMessage,
            files: [file],
          });
          return;
        }
      } catch {
        // Fallback to WhatsApp link below
      }
    }

    const waUrl = `https://wa.me/?text=${encodeURIComponent(adMessage)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const handleFacebookShare = () => {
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
          {/* Flyer Preview */}
          <div className="rounded-2xl overflow-hidden border border-stone-200 bg-emerald-950 text-white shadow-inner">
            {!imgMissing ? (
              <img
                src={flyerImagePath}
                alt="CHOP2DOOR Cape Coast Flyer"
                onError={() => setImgMissing(true)}
                className="w-full max-h-64 object-contain mx-auto bg-emerald-950"
              />
            ) : (
              <div className="p-5 text-center space-y-2 border-4 border-amber-400 m-3 rounded-xl">
                <p className="text-[10px] font-black tracking-widest text-amber-400 uppercase">
                  Cape Coast Market &amp; Milling Delivery
                </p>
                <h3 className="text-2xl font-black tracking-tight text-white">
                  CHOP2DOOR
                </h3>
                <p className="text-xs text-emerald-200 font-semibold">
                  Clean Foodstuffs &amp; Fresh Milling Delivered to Your Doorstep
                </p>
                <div className="py-1 text-[11px] text-stone-100 space-y-0.5">
                  <p>UCC • Science • Abura • Kotokuraba</p>
                  <p>Kakumdo • Esuekyir • Ankaful • Effutu • C/poly</p>
                </div>
                <div className="bg-emerald-900/90 rounded-lg py-2 px-3 text-[11px]">
                  <p className="font-extrabold text-amber-300">
                    Open Daily: 10:00 AM – 7:00 PM
                  </p>
                  <p className="text-emerald-100">
                    WhatsApp / Call: {whatsappNumber} • {activeUrl.replace(/^https?:\/\//, "")}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Ready-to-Share Advert Message Box */}
          <div className="bg-amber-50/80 border border-amber-300 rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold text-amber-950 flex items-center gap-1.5">
                <Megaphone className="w-3.5 h-3.5 text-amber-600" />
                Advertisement Message (With Link &amp; Number)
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
              onClick={handleDownloadFlyer}
              className="w-full inline-flex items-center justify-center gap-2 bg-emerald-900 hover:bg-emerald-800 text-amber-300 font-extrabold py-3 rounded-xl transition"
            >
              <Download className="w-4 h-4" />
              Download Flyer Image
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleWhatsAppShare}
                className="inline-flex items-center justify-center gap-1.5 bg-[#25D366] hover:brightness-95 text-white font-extrabold py-2.5 px-3 rounded-xl transition"
              >
                Share on WhatsApp
              </button>

              <button
                type="button"
                onClick={handleFacebookShare}
                className="inline-flex items-center justify-center gap-1.5 bg-[#1877F2] hover:brightness-95 text-white font-extrabold py-2.5 px-3 rounded-xl transition"
              >
                Share on Facebook
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
