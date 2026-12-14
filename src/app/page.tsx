"use client";

import React, { useState } from "react";
import {
  X,
  Share2,
  Download,
  Copy,
  Check,
  MessageCircle,
  Phone,
  Smartphone,
} from "lucide-react";

const DEFAULT_WHATSAPP_NUMBER = "0506680765";
const DEFAULT_CALL_NUMBER = "0596102287";
const DEFAULT_MOMO_NUMBER = "0530462111";
const DEFAULT_MOMO_NAME = "Uzain Enterprise / Fazerat Khadijah Abubakar";
const DEFAULT_STORE_URL = "https://chop2door.markets";

interface FlyerShareModalProps {
  open: boolean;
  onClose: () => void;
  flyerImagePath?: string;
  whatsappNumber?: string;
  callNumber?: string;
  momoNumber?: string;
  momoName?: string;
  storeUrl?: string;
}

function toGhanaIntlPhone(raw: string) {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0")) return `233${digits.slice(1)}`;
  if (digits.startsWith("233")) return digits;
  return `233${digits}`;
}

export default function FlyerShareModal({
  open,
  onClose,
  flyerImagePath = "/chop2door-logo.jpg",
  whatsappNumber = DEFAULT_WHATSAPP_NUMBER,
  callNumber = DEFAULT_CALL_NUMBER,
  momoNumber = DEFAULT_MOMO_NUMBER,
  momoName = DEFAULT_MOMO_NAME,
  storeUrl = DEFAULT_STORE_URL,
}: FlyerShareModalProps) {
  const [copiedCaption, setCopiedCaption] = useState(false);

  if (!open) return null;

  const activeWhatsApp = whatsappNumber || DEFAULT_WHATSAPP_NUMBER;
  const activeCall = callNumber || DEFAULT_CALL_NUMBER;
  const activeMomo = momoNumber || DEFAULT_MOMO_NUMBER;

  const promoCaption =
    `🌾 *CHOP2DOOR CAPE COAST* — Fresh Market Foodstuffs & Clean Corn/Millet Milling!\n` +
    `• Cups, Olunkas & Rubbers • Daily Delivery 10:00 AM – 7:00 PM\n` +
    `• WhatsApp line: ${activeWhatsApp}\n` +
    `• Call line: ${activeCall}\n` +
    `• MoMo line: ${activeMomo} (${momoName})\n` +
    `• Order online: ${storeUrl}`;

  const whatsappShareHref = `https://wa.me/?text=${encodeURIComponent(promoCaption)}`;
  const directWhatsAppHref = `https://wa.me/${toGhanaIntlPhone(activeWhatsApp)}?text=${encodeURIComponent(
    "Hello CHOP2DOOR! I would like to place an order."
  )}`;

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(promoCaption);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 1800);
    } catch {
      setCopiedCaption(false);
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "CHOP2DOOR Cape Coast Flyer",
          text: promoCaption,
          url: storeUrl,
        });
      } catch {
        // User cancelled native share sheet
      }
    } else {
      handleCopyCaption();
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3.5 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-stone-200 overflow-hidden max-h-[90vh] flex flex-col"
      >
        <div className="bg-emerald-950 text-white px-4 sm:px-5 py-3.5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-amber-400" />
            <h2 className="font-extrabold text-sm">Share CHOP2DOOR Flyer</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-emerald-800 text-emerald-200"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 text-xs overflow-y-auto">
          <div className="bg-stone-50 border border-stone-200 rounded-2xl p-3 flex items-center justify-center">
            <img
              src={flyerImagePath}
              alt="CHOP2DOOR Cape Coast Promotional Flyer"
              className="max-h-48 w-auto object-contain rounded-xl"
            />
          </div>

          <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-3.5 space-y-1.5 text-stone-800">
            <p className="font-black text-emerald-950">Official Contact &amp; Payment Lines</p>
            <p className="flex items-center gap-2">
              <MessageCircle className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span>
                <strong>WhatsApp line:</strong> {activeWhatsApp}
              </span>
            </p>
            <p className="flex items-center gap-2">
              <Phone className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span>
                <strong>Call line:</strong> {activeCall}
              </span>
            </p>
            <p className="flex items-center gap-2">
              <Smartphone className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span>
                <strong>MoMo line:</strong> {activeMomo} ({momoName})
              </span>
            </p>
          </div>

          <div className="bg-stone-100 border border-stone-200 rounded-xl p-3 whitespace-pre-line text-[11px] text-stone-700 leading-relaxed">
            {promoCaption}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopyCaption}
              className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-stone-100 border border-stone-300 text-stone-900 font-extrabold py-2.5 px-3 rounded-xl transition"
            >
              {copiedCaption ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-emerald-800" />
                  <span>Copy Caption</span>
                </>
              )}
            </button>

            <a
              href={flyerImagePath}
              download="CHOP2DOOR-Flyer.jpg"
              className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-stone-100 border border-stone-300 text-stone-900 font-extrabold py-2.5 px-3 rounded-xl transition"
            >
              <Download className="w-3.5 h-3.5 text-emerald-800" />
              <span>Download Flyer</span>
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <a
              href={whatsappShareHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 bg-emerald-900 hover:bg-emerald-800 text-amber-300 font-extrabold py-3 px-3 rounded-xl transition"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Share on WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={handleNativeShare}
              className="inline-flex items-center justify-center gap-1.5 bg-stone-900 hover:bg-stone-800 text-white font-extrabold py-3 px-3 rounded-xl transition"
            >
              <Share2 className="w-4 h-4 text-amber-300" />
              <span>More Share Options</span>
            </button>
          </div>

          <div className="flex items-center justify-between pt-1 text-[11px] font-bold">
            <a
              href={directWhatsAppHref}
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-800 hover:underline"
            >
              Chat WhatsApp ({activeWhatsApp})
            </a>
            <a href={`tel:${activeCall}`} className="text-emerald-800 hover:underline">
              Call ({activeCall})
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
