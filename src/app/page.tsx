"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  ShoppingBag,
  Search,
  Sparkles,
  ArrowRight,
  MapPin,
  Clock,
  CheckCircle2,
  Plus,
  Minus,
  Trash2,
  X,
  Upload,
  Navigation,
  Star,
  Phone,
  MessageCircle,
  ShieldCheck,
  Package,
  AlertCircle,
} from "lucide-react";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const MOMO_NUMBER = "0506680765";
const MOMO_NAME = "CHOP2DOOR Markets";

type Variant = {
  id: number;
  product_id: number;
  unit_label: string;
  price_ghc: number;
};

type Product = {
  id: number;
  name: string;
  category?: string | null;
  varieties?: string[] | null;
  prep_services?: string[] | null;
  notes?: string | null;
  in_stock: boolean;
  product_variants: Variant[];
};

type CartItem = {
  key: string;
  productId: number;
  productName: string;
  variety: string;
  prepService: string;
  unitLabel: string;
  priceGhc: number;
  quantity: number;
};

type CustomerReview = {
  id: number;
  customer_name: string;
  delivery_zone: string | null;
  order_code: string | null;
  rating: number;
  comment: string;
  is_visible: boolean;
  created_at: string;
};

type TrackedOrder = {
  order_code: string;
  customer_name: string;
  delivery_zone: string;
  delivery_window: string;
  subtotal_ghc: number;
  status: string;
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

const CAPE_COAST_ZONES = [
  { label: "UCC Campus & Diaspora (GH₵ 10)", fee: 10 },
  { label: "Abura / Kotokuraba / Tantri (GH₵ 10)", fee: 10 },
  { label: "Pedu / Ola / Adisadel (GH₵ 12)", fee: 12 },
  { label: "Kakumdo / Apewosika / Kwasipra (GH₵ 12)", fee: 12 },
  { label: "Effutu / Nkanfoa / Brimsu (GH₵ 15)", fee: 15 },
  { label: "Elmina / Moree / Biriwa (GH₵ 20)", fee: 20 },
];

const DELIVERY_WINDOWS = [
  "Evening Slot (4:00 PM – 6:00 PM)",
  "Late Evening Slot (6:00 PM – 8:00 PM)",
];

function toGhanaIntlPhone(raw: string) {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0")) return `233${digits.slice(1)}`;
  if (digits.startsWith("233")) return digits;
  return `233${digits}`;
}

export default function CustomerStorefront() {
  const [products, setProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  // Per-product selected options on cards
  const [selectedVariants, setSelectedVariants] = useState<Record<number, number>>({});
  const [selectedVarieties, setSelectedVarieties] = useState<Record<number, string>>({});
  const [selectedPreps, setSelectedPreps] = useState<Record<number, string>>({});
  const [addedFlashId, setAddedFlashId] = useState<number | null>(null);

  // Cart & Checkout
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryZone, setDeliveryZone] = useState(CAPE_COAST_ZONES[0].label);
  const [deliveryWindow, setDeliveryWindow] = useState(DELIVERY_WINDOWS[0]);
  const [landmark, setLandmark] = useState("");
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);

  const [momoTxnId, setMomoTxnId] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [placedOrderSuccess, setPlacedOrderSuccess] = useState<{
    code: string;
    total: number;
    waUrl: string;
  } | null>(null);

  // Order Tracker Modal
  const [trackModalOpen, setTrackModalOpen] = useState(false);
  const [trackCodeInput, setTrackCodeInput] = useState("");
  const [trackingBusy, setTrackingBusy] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackedOrder, setTrackedOrder] = useState<TrackedOrder | null>(null);

  // Customer Review Submission
  const [reviewName, setReviewName] = useState("");
  const [reviewZone, setReviewZone] = useState("UCC Campus");
  const [reviewOrderCode, setReviewOrderCode] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewNotice, setReviewNotice] = useState<{ type: "error" | "success"; text: string } | null>(null);

  useEffect(() => {
    const fetchStoreData = async () => {
      setLoading(true);
      const [prodRes, revRes] = await Promise.all([
        supabase.from("products").select("*, product_variants(*)").order("name"),
        supabase
          .from("reviews")
          .select("*")
          .eq("is_visible", true)
          .order("created_at", { ascending: false })
          .limit(8),
      ]);

      if (!prodRes.error && prodRes.data) {
        const list = prodRes.data as Product[];
        setProducts(list);

        const defaultVars: Record<number, number> = {};
        const defaultVariety: Record<number, string> = {};
        const defaultPrep: Record<number, string> = {};

        list.forEach((p) => {
          const sortedVars = [...(p.product_variants || [])].sort(
            (a, b) => Number(a.price_ghc) - Number(b.price_ghc)
          );
          if (sortedVars[0]) defaultVars[p.id] = sortedVars[0].id;
          if (p.varieties && p.varieties.length > 0) defaultVariety[p.id] = p.varieties[0];
          if (p.prep_services && p.prep_services.length > 0) defaultPrep[p.id] = p.prep_services[0];
        });

        setSelectedVariants(defaultVars);
        setSelectedVarieties(defaultVariety);
        setSelectedPreps(defaultPrep);
      }

      if (!revRes.error && revRes.data) {
        setReviews(revRes.data as CustomerReview[]);
      }

      setLoading(false);
    };

    fetchStoreData();
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>(["All"]);
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return products.filter((p) => {
      if (selectedCategory !== "All" && (p.category || "General") !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q) ||
        (p.notes || "").toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategory, searchQuery]);

  const handleAddToCart = (product: Product) => {
    if (!product.in_stock) return;
    const sortedVars = [...(product.product_variants || [])].sort(
      (a, b) => Number(a.price_ghc) - Number(b.price_ghc)
    );
    const chosenVarId = selectedVariants[product.id] ?? sortedVars[0]?.id;
    const variant = sortedVars.find((v) => v.id === chosenVarId) || sortedVars[0];
    if (!variant) return;

    const variety = selectedVarieties[product.id] || "";
    const prepService = selectedPreps[product.id] || "";
    const key = `${product.id}|${variant.id}|${variety}|${prepService}`;

    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) {
        return prev.map((c) => (c.key === key ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          productName: product.name,
          variety,
          prepService,
          unitLabel: variant.unit_label,
          priceGhc: Number(variant.price_ghc),
          quantity: 1,
        },
      ];
    });

    setAddedFlashId(product.id);
    setTimeout(() => setAddedFlashId((prev) => (prev === product.id ? null : prev)), 1100);
  };

  const updateCartQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.key === key ? { ...item, quantity: Math.max(0, item.quantity + delta) } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const totalCartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const itemsSubtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.priceGhc * item.quantity, 0),
    [cart]
  );

  const selectedZoneObj = useMemo(
    () => CAPE_COAST_ZONES.find((z) => z.label === deliveryZone) || CAPE_COAST_ZONES[0],
    [deliveryZone]
  );

  const grandTotal = itemsSubtotal + selectedZoneObj.fee;

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      setCheckoutError("GPS location is not supported on this browser.");
      return;
    }
    setLocatingGps(true);
    setCheckoutError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocatingGps(false);
      },
      () => {
        setLocatingGps(false);
        setCheckoutError("Could not read GPS pin—please type your hostel or landmark below.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);

    if (cart.length === 0) {
      setCheckoutError("Your basket is empty.");
      return;
    }
    if (!customerName.trim() || !customerPhone.trim()) {
      setCheckoutError("Please enter your name and active phone/WhatsApp number.");
      return;
    }

    setSubmittingOrder(true);

    let uploadedReceiptUrl: string | null = null;
    if (receiptFile) {
      const ext = receiptFile.name.split(".").pop() || "jpg";
      const filePath = `receipts/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from("momo-receipts")
        .upload(filePath, receiptFile, { upsert: true });

      if (!uploadErr) {
        const { data: pub } = supabase.storage.from("momo-receipts").getPublicUrl(filePath);
        uploadedReceiptUrl = pub?.publicUrl || null;
      }
    }

    const orderCode = `C2D-${Math.floor(1000 + Math.random() * 9000)}`;
    const mapsUrl = gpsCoords
      ? `https://www.google.com/maps?q=${gpsCoords.lat},${gpsCoords.lng}`
      : null;

    const fullItemsSummary = [
      ...cart.map((c) => ({
        productName: c.productName,
        variety: c.variety || undefined,
        prepService: c.prepService || undefined,
        unitLabel: c.unitLabel,
        priceGhc: c.priceGhc,
        quantity: c.quantity,
      })),
      {
        productName: "Rider Delivery Fee",
        unitLabel: selectedZoneObj.label.split("(")[0].trim(),
        priceGhc: selectedZoneObj.fee,
        quantity: 1,
      },
    ];

    const { error: insertErr } = await supabase.from("orders").insert({
      order_code: orderCode,
      customer_name: customerName.trim(),
      customer_phone: customerPhone.trim(),
      delivery_zone: deliveryZone,
      landmark: landmark.trim() || null,
      delivery_window: deliveryWindow,
      items_summary: fullItemsSummary,
      subtotal_ghc: grandTotal,
      rider_fee_ghc: selectedZoneObj.fee,
      status: "Awaiting MoMo Verification",
      momo_transaction_id: momoTxnId.trim() || null,
      momo_receipt_url: uploadedReceiptUrl,
      payment_confirmed: false,
      latitude: gpsCoords?.lat ?? null,
      longitude: gpsCoords?.lng ?? null,
      google_maps_url: mapsUrl,
    });

    setSubmittingOrder(false);

    if (insertErr) {
      setCheckoutError(`Could not submit order: ${insertErr.message}`);
      return;
    }

    const itemsLines = cart
      .map(
        (i) =>
          `• ${i.quantity}x ${i.productName}${i.variety ? ` (${i.variety})` : ""}${
            i.prepService ? ` [${i.prepService}]` : ""
          } (${i.unitLabel}) - GH₵ ${(i.priceGhc * i.quantity).toFixed(2)}`
      )
      .join("\n");

    const waMsg =
      `Hello CHOP2DOOR! I just placed an order:\n` +
      `*Order Code:* ${orderCode}\n` +
      `*Name:* ${customerName.trim()}\n` +
      `*Area:* ${deliveryZone}\n` +
      `*Window:* ${deliveryWindow}\n` +
      `${landmark.trim() ? `*Landmark:* ${landmark.trim()}\n` : ""}` +
      `${momoTxnId.trim() ? `*MoMo Txn ID:* ${momoTxnId.trim()}\n` : ""}` +
      `*Total Paid:* GH₵ ${grandTotal.toFixed(2)}\n\n` +
      `*Items:*\n${itemsLines}`;

    const waUrl = `https://wa.me/${toGhanaIntlPhone(MOMO_NUMBER)}?text=${encodeURIComponent(
      waMsg
    )}`;

    setPlacedOrderSuccess({ code: orderCode, total: grandTotal, waUrl });
    setCart([]);
    setMomoTxnId("");
    setReceiptFile(null);
  };

  const handleTrackOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError(null);
    setTrackedOrder(null);

    const code = trackCodeInput.trim().toUpperCase();
    if (!code) return;

    setTrackingBusy(true);
    const { data, error } = await supabase
      .from("orders")
      .select(
        "order_code, customer_name, delivery_zone, delivery_window, subtotal_ghc, status, payment_confirmed, created_at, items_summary"
      )
      .eq("order_code", code)
      .maybeSingle();

    setTrackingBusy(false);

    if (error) {
      setTrackError(error.message);
      return;
    }
    if (!data) {
      setTrackError(`No order found with code "${code}". Check your code (e.g. C2D-4821).`);
      return;
    }

    setTrackedOrder(data as TrackedOrder);
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewNotice(null);

    if (!reviewName.trim() || !reviewComment.trim()) {
      setReviewNotice({ type: "error", text: "Please enter your name and review comment." });
      return;
    }

    setSubmittingReview(true);
    const { data, error } = await supabase
      .from("reviews")
      .insert({
        customer_name: reviewName.trim(),
        delivery_zone: reviewZone.trim() || null,
        order_code: reviewOrderCode.trim().toUpperCase() || null,
        rating: reviewRating,
        comment: reviewComment.trim(),
        is_visible: true,
      })
      .select()
      .single();

    setSubmittingReview(false);

    if (error) {
      setReviewNotice({ type: "error", text: error.message });
      return;
    }

    if (data) {
      setReviews((prev) => [data as CustomerReview, ...prev]);
    }
    setReviewName("");
    setReviewOrderCode("");
    setReviewComment("");
    setReviewRating(5);
    setReviewNotice({
      type: "success",
      text: "Thank you! Your review has been posted.",
    });
  };

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 flex flex-col">
      {/* Top Live Market Promo Ticker Banner */}
      <div className="bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-400 text-emerald-950 text-[11px] sm:text-xs font-extrabold py-1.5 px-3 text-center tracking-wide shadow-xs">
        <span className="inline-flex items-center justify-center gap-2 flex-wrap">
          <span>🌾 Fresh from Kotokuraba &amp; Abura Markets</span>
          <span className="hidden sm:inline">•</span>
          <span>
            ⚡ Same-Day Milling &amp; Evening Doorstep Delivery (4 PM – 8 PM) across Cape Coast
          </span>
        </span>
      </div>

      {/* Glassmorphic Sticky Storefront Header */}
      <header className="sticky top-0 z-40 bg-emerald-950/95 backdrop-blur-md text-white border-b border-emerald-800/80 shadow-lg">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-300 via-amber-400 to-amber-500 text-emerald-950 flex items-center justify-center font-black text-base shadow-md ring-2 ring-amber-300/40 shrink-0">
              C2D
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-base sm:text-xl tracking-tight text-white">
                  CHOP<span className="text-amber-400">2</span>DOOR
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 bg-emerald-800/90 border border-emerald-600/60 text-amber-300 text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                  CAPE COAST
                </span>
              </div>
              <p className="text-[11px] text-emerald-200/90 font-medium">
                Clean Market Foodstuffs &amp; Fresh Milling
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTrackError(null);
                setTrackModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 bg-emerald-900 hover:bg-emerald-800 border border-emerald-700 text-emerald-100 text-xs font-bold px-3 py-2 rounded-xl transition"
            >
              <Search className="w-3.5 h-3.5 text-amber-400" />
              <span>Track Order</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPlacedOrderSuccess(null);
                setCartOpen(true);
              }}
              className="relative inline-flex items-center gap-2 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-emerald-950 text-xs sm:text-sm font-black px-3.5 py-2 rounded-xl shadow-md transition"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Basket</span>
              {totalCartCount > 0 && (
                <span className="bg-emerald-950 text-amber-300 text-[11px] font-black px-2 py-0.5 rounded-full">
                  {totalCartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Upgraded Cape Coast Market Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 text-white">
        <div className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-amber-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-emerald-400/15 blur-3xl" />

        <div className="relative max-w-6xl mx-auto px-4 py-8 sm:py-12 grid lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-xs border border-white/15 px-3 py-1 rounded-full text-xs font-bold text-amber-300">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Skip the Market Stress • Measured in Cups, Olunkas &amp; Rubbers</span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-[42px] font-black tracking-tight leading-tight">
              Fresh Market Foodstuffs &amp;{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 to-yellow-400">
                Clean Corn &amp; Millet Milling
              </span>{" "}
              Delivered After Work.
            </h1>

            <p className="text-xs sm:text-sm text-emerald-100/90 max-w-xl leading-relaxed">
              Order hand-sorted grains, beans, gari, tubers, dried fish, and palm oil from
              Kotokuraba &amp; Abura markets—cleaned, milled to your texture, and delivered
              straight to <strong>UCC, Abura, Kakumdo, Effutu &amp; Cape Coast</strong>.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#market-catalog"
                className="inline-flex items-center gap-2 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-emerald-950 font-black text-xs sm:text-sm px-5 py-3 rounded-xl shadow-lg transition"
              >
                <span>Shop Fresh Market Items</span>
                <ArrowRight className="w-4 h-4" />
              </a>

              <button
                type="button"
                onClick={() => {
                  setTrackError(null);
                  setTrackModalOpen(true);
                }}
                className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-xs sm:text-sm px-4 py-3 rounded-xl transition"
              >
                <span>Track Existing Order</span>
              </button>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-emerald-300 font-bold mr-1">Delivery Zones:</span>
              {[
                "UCC Campus & Diaspora",
                "Abura",
                "Kakumdo",
                "Effutu",
                "Pedu / Ola",
                "Kotokuraba",
              ].map((zone) => (
                <span
                  key={zone}
                  className="bg-emerald-950/70 border border-emerald-700/70 text-emerald-100 px-2.5 py-0.5 rounded-full font-semibold"
                >
                  {zone}
                </span>
              ))}
            </div>
          </div>

          {/* Right Highlight Card */}
          <div className="lg:col-span-5">
            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-3xl p-5 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                    Today&apos;s Market Window
                  </span>
                  <h2 className="font-black text-base text-white">
                    4:00 PM – 8:00 PM Drop-off
                  </h2>
                </div>
                <span className="bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[11px] font-extrabold px-2.5 py-1 rounded-full">
                  Open for Orders
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="bg-emerald-950/60 border border-emerald-800/80 rounded-2xl p-3">
                  <p className="font-black text-amber-300 text-sm">100% Measured</p>
                  <p className="text-[11px] text-emerald-100/80 mt-0.5">
                    Exact Cups, Olunkas, &amp; Rubbers—no market guesswork
                  </p>
                </div>
                <div className="bg-emerald-950/60 border border-emerald-800/80 rounded-2xl p-3">
                  <p className="font-black text-amber-300 text-sm">Custom Prep</p>
                  <p className="text-[11px] text-emerald-100/80 mt-0.5">
                    Washed, stone-picked, roasted, or milled smooth
                  </p>
                </div>
                <div className="bg-emerald-950/60 border border-emerald-800/80 rounded-2xl p-3">
                  <p className="font-black text-amber-300 text-sm">MoMo Verified</p>
                  <p className="text-[11px] text-emerald-100/80 mt-0.5">
                    Fast MTN / Telecel MoMo with instant receipt upload
                  </p>
                </div>
                <div className="bg-emerald-950/60 border border-emerald-800/80 rounded-2xl p-3">
                  <p className="font-black text-amber-300 text-sm">GPS Doorstep</p>
                  <p className="text-[11px] text-emerald-100/80 mt-0.5">
                    Pin your hostel or house landmark for riders
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Catalog & Storefront */}
      <main id="market-catalog" className="max-w-6xl w-full mx-auto px-4 py-8 space-y-10 flex-1">
        {/* Search & Category Filter Bar */}
        <section className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-black text-lg sm:text-xl text-emerald-950">
                Cape Coast Market Foodstuffs
              </h2>
              <p className="text-xs text-stone-500">
                Choose your preferred variety, prep/milling service, and market measurement
              </p>
            </div>

            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search maize, gari, beans, palm oil, fish..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-stone-50 border border-stone-300 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition ${
                  selectedCategory === cat
                    ? "bg-emerald-900 text-amber-300 shadow-xs"
                    : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </section>

        {/* Products Grid */}
        {loading ? (
          <div className="bg-white border border-stone-200 rounded-2xl p-12 text-center text-sm text-stone-500">
            Loading fresh market foodstuffs from Kotokuraba &amp; Abura...
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white border border-stone-200 rounded-2xl p-12 text-center text-sm text-stone-500">
            No foodstuffs match your search. Try clearing the search box or switching category.
          </div>
        ) : (
          <section className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProducts.map((product) => {
              const sortedVars = [...(product.product_variants || [])].sort(
                (a, b) => Number(a.price_ghc) - Number(b.price_ghc)
              );
              const activeVarId = selectedVariants[product.id] ?? sortedVars[0]?.id;
              const activeVar =
                sortedVars.find((v) => v.id === activeVarId) || sortedVars[0];

              return (
                <div
                  key={product.id}
                  className={`bg-white border rounded-2xl p-4 sm:p-5 flex flex-col justify-between space-y-4 shadow-xs transition ${
                    product.in_stock
                      ? "border-stone-200 hover:border-emerald-300"
                      : "border-stone-200 opacity-70"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        {product.category && (
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                            {product.category}
                          </span>
                        )}
                        <h3 className="font-black text-base text-stone-900 mt-1">
                          {product.name}
                        </h3>
                      </div>

                      <span
                        className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full shrink-0 ${
                          product.in_stock
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {product.in_stock ? "In Stock" : "Out of Stock"}
                      </span>
                    </div>

                    {product.notes && (
                      <p className="text-xs text-stone-500 leading-relaxed">{product.notes}</p>
                    )}

                    {/* Varieties */}
                    {product.varieties && product.varieties.length > 0 && (
                      <div className="space-y-1">
                        <label className="block text-[11px] font-bold text-stone-600">
                          Variety:
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {product.varieties.map((v) => {
                            const selected = (selectedVarieties[product.id] || product.varieties![0]) === v;
                            return (
                              <button
                                key={v}
                                type="button"
                                onClick={() =>
                                  setSelectedVarieties((prev) => ({ ...prev, [product.id]: v }))
                                }
                                className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition ${
                                  selected
                                    ? "bg-emerald-900 border-emerald-900 text-white"
                                    : "bg-stone-50 border-stone-200 text-stone-700 hover:bg-stone-100"
                                }`}
                              >
                                {v}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Prep / Milling Services */}
                    {product.prep_services && product.prep_services.length > 0 && (
                      <div className="space-y-1">
                        <label className="block text-[11px] font-bold text-stone-600">
                          Prep / Milling Option:
                        </label>
                        <select
                          value={selectedPreps[product.id] || product.prep_services[0]}
                          onChange={(e) =>
                            setSelectedPreps((prev) => ({
                              ...prev,
                              [product.id]: e.target.value,
                            }))
                          }
                          className="w-full text-xs font-bold border border-stone-300 rounded-xl px-3 py-2 bg-stone-50"
                        >
                          {product.prep_services.map((prep) => (
                            <option key={prep} value={prep}>
                              {prep}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Measurement Unit Selector */}
                    {sortedVars.length > 0 && (
                      <div className="space-y-1">
                        <label className="block text-[11px] font-bold text-stone-600">
                          Measurement Size:
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                          {sortedVars.map((variant) => {
                            const isSelected = activeVar?.id === variant.id;
                            return (
                              <button
                                key={variant.id}
                                type="button"
                                onClick={() =>
                                  setSelectedVariants((prev) => ({
                                    ...prev,
                                    [product.id]: variant.id,
                                  }))
                                }
                                className={`text-left px-2.5 py-2 rounded-xl border text-xs transition ${
                                  isSelected
                                    ? "bg-amber-50 border-amber-400 text-emerald-950 font-extrabold"
                                    : "bg-white border-stone-200 text-stone-700 hover:bg-stone-50"
                                }`}
                              >
                                <span className="block truncate">{variant.unit_label}</span>
                                <span className="text-[11px] font-black text-emerald-800">
                                  GH₵ {Number(variant.price_ghc).toFixed(2)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Price & Add to Basket */}
                  <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold text-stone-400 uppercase block">
                        Selected Price
                      </span>
                      <span className="text-lg font-black text-emerald-950">
                        GH₵ {activeVar ? Number(activeVar.price_ghc).toFixed(2) : "0.00"}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={!product.in_stock || !activeVar}
                      onClick={() => handleAddToCart(product)}
                      className={`inline-flex items-center gap-1.5 text-xs font-extrabold px-4 py-2.5 rounded-xl transition ${
                        !product.in_stock
                          ? "bg-stone-200 text-stone-500 cursor-not-allowed"
                          : addedFlashId === product.id
                          ? "bg-emerald-600 text-white"
                          : "bg-emerald-900 hover:bg-emerald-800 text-amber-300"
                      }`}
                    >
                      {addedFlashId === product.id ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Added!</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4" />
                          <span>Add to Basket</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </section>
        )}

        {/* Customer Reviews Showcase & Submission */}
        <section className="bg-white border border-stone-200 rounded-3xl p-5 sm:p-7 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-100 pb-4">
            <div>
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                Verified Cape Coast Feedback
              </span>
              <h2 className="font-black text-lg sm:text-xl text-emerald-950">
                What Our Customers Say
              </h2>
            </div>
            <div className="inline-flex items-center gap-1.5 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-full text-xs font-extrabold text-amber-950">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
              <span>Trusted across UCC, Abura &amp; Cape Coast</span>
            </div>
          </div>

          {reviews.length > 0 && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-stone-50 border border-stone-200/80 rounded-2xl p-4 flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            s <= rev.rating
                              ? "fill-amber-400 text-amber-400"
                              : "fill-stone-200 text-stone-300"
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-xs text-stone-700 leading-relaxed">
                      &ldquo;{rev.comment}&rdquo;
                    </p>
                  </div>

                  <div className="pt-2 border-t border-stone-200/70 text-[11px]">
                    <p className="font-extrabold text-stone-900">{rev.customer_name}</p>
                    <p className="text-stone-500">
                      {rev.delivery_zone || "Cape Coast"}
                      {rev.order_code ? ` • ${rev.order_code}` : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Leave a Review Form */}
          <form
            onSubmit={handleSubmitReview}
            className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 sm:p-5 space-y-3 text-xs"
          >
            <h3 className="font-extrabold text-sm text-emerald-950">
              Ordered from CHOP2DOOR? Share Your Experience
            </h3>

            <div className="grid sm:grid-cols-4 gap-3">
              <input
                type="text"
                required
                placeholder="Your Name *"
                value={reviewName}
                onChange={(e) => setReviewName(e.target.value)}
                className="bg-white border border-stone-300 rounded-xl px-3 py-2.5"
              />
              <input
                type="text"
                placeholder="Area (e.g. UCC, Abura)"
                value={reviewZone}
                onChange={(e) => setReviewZone(e.target.value)}
                className="bg-white border border-stone-300 rounded-xl px-3 py-2.5"
              />
              <input
                type="text"
                placeholder="Order Code (optional, e.g. C2D-1234)"
                value={reviewOrderCode}
                onChange={(e) => setReviewOrderCode(e.target.value)}
                className="bg-white border border-stone-300 rounded-xl px-3 py-2.5"
              />
              <select
                value={reviewRating}
                onChange={(e) => setReviewRating(Number(e.target.value))}
                className="bg-white border border-stone-300 rounded-xl px-3 py-2.5 font-bold"
              >
                {[5, 4, 3, 2, 1].map((r) => (
                  <option key={r} value={r}>
                    {r} Star{r > 1 ? "s" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                required
                placeholder="Write a quick note about freshness, milling quality, or rider delivery..."
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                className="flex-1 bg-white border border-stone-300 rounded-xl px-3.5 py-2.5"
              />
              <button
                type="submit"
                disabled={submittingReview}
                className="bg-emerald-900 hover:bg-emerald-800 text-amber-300 font-extrabold px-5 py-2.5 rounded-xl shrink-0 transition"
              >
                {submittingReview ? "Posting..." : "Post Review"}
              </button>
            </div>

            {reviewNotice && (
              <p
                className={`font-bold ${
                  reviewNotice.type === "error" ? "text-red-600" : "text-emerald-800"
                }`}
              >
                {reviewNotice.text}
              </p>
            )}
          </form>
        </section>
      </main>

      {/* Upgraded Footer Banner with JamilTech Credit */}
      <footer className="bg-emerald-950 text-emerald-100 border-t border-emerald-900 mt-12">
        <div className="max-w-6xl mx-auto px-4 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="text-center sm:text-left space-y-1">
            <div className="flex items-center justify-center sm:justify-start gap-2">
              <span className="font-black text-base text-white">
                CHOP<span className="text-amber-400">2</span>DOOR
              </span>
              <span className="text-[10px] font-bold bg-emerald-900 text-amber-300 px-2 py-0.5 rounded-full">
                Cape Coast, Ghana
              </span>
            </div>
            <p className="text-emerald-300/80">
              Fresh foodstuffs &amp; hygienic milling delivered daily (4 PM – 8 PM).
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-1.5 text-center sm:text-right">
            <span className="inline-flex items-center gap-1.5 bg-white/5 border border-white/10 px-3 py-1.5 rounded-full text-[11px] font-semibold text-emerald-200">
              <span>Powered &amp; Engineered by</span>
              <strong className="text-amber-300 font-extrabold">JamilTech</strong>
            </span>
            <span className="text-[11px] text-emerald-400/70">
              © {new Date().getFullYear()} CHOP2DOOR Markets. All rights reserved.
            </span>
          </div>
        </div>
      </footer>

      {/* Basket & MoMo Checkout Drawer */}
      {cartOpen && (
        <div
          onClick={() => setCartOpen(false)}
          className="fixed inset-0 z-50 bg-black/70 flex justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-md h-full overflow-y-auto p-5 flex flex-col justify-between space-y-5 shadow-2xl"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-stone-200 pb-3">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-emerald-800" />
                  <h2 className="font-black text-base text-emerald-950">
                    Your Market Basket ({totalCartCount})
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setCartOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-stone-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {placedOrderSuccess ? (
                <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-5 text-center space-y-3">
                  <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto" />
                  <h3 className="font-black text-lg text-emerald-950">Order Placed!</h3>
                  <p className="text-xs text-stone-700">
                    Save your Order Tracking Code:
                  </p>
                  <div className="bg-white border border-emerald-300 rounded-xl py-2.5 px-4 font-black text-xl text-emerald-900 tracking-wider">
                    {placedOrderSuccess.code}
                  </div>
                  <p className="text-xs text-stone-600">
                    Total: <strong>GH₵ {placedOrderSuccess.total.toFixed(2)}</strong>
                  </p>
                  <a
                    href={placedOrderSuccess.waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 bg-emerald-800 hover:bg-emerald-700 text-white font-extrabold text-xs py-3 px-4 rounded-xl transition"
                  >
                    <MessageCircle className="w-4 h-4 text-amber-300" />
                    Send Order Receipt on WhatsApp
                  </a>
                </div>
              ) : cart.length === 0 ? (
                <div className="py-16 text-center text-sm text-stone-500">
                  Your market basket is empty. Add foodstuffs from the catalog to begin!
                </div>
              ) : (
                <>
                  {/* Basket Items */}
                  <div className="divide-y divide-stone-200 border border-stone-200 rounded-2xl px-3">
                    {cart.map((item) => (
                      <div
                        key={item.key}
                        className="py-3 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-extrabold text-stone-900 truncate">
                            {item.productName}
                          </p>
                          <p className="text-[11px] text-stone-500">
                            {[item.variety, item.prepService, item.unitLabel]
                              .filter(Boolean)
                              .join(" • ")}
                          </p>
                          <p className="font-bold text-emerald-800 mt-0.5">
                            GH₵ {(item.priceGhc * item.quantity).toFixed(2)}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.key, -1)}
                            className="w-7 h-7 rounded-lg bg-stone-100 hover:bg-stone-200 flex items-center justify-center"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-6 text-center font-extrabold">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.key, 1)}
                            className="w-7 h-7 rounded-lg bg-stone-100 hover:bg-stone-200 flex items-center justify-center"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.key, -item.quantity)}
                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Checkout Form */}
                  <form onSubmit={handlePlaceOrder} className="space-y-3 text-xs">
                    <div>
                      <label className="block font-bold text-stone-700 mb-1">Full Name *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Kwame Mensah"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="w-full border border-stone-300 rounded-xl px-3 py-2.5"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-stone-700 mb-1">
                        Phone / WhatsApp Number *
                      </label>
                      <input
                        type="tel"
                        required
                        placeholder="e.g. 024XXXXXXX"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        className="w-full border border-stone-300 rounded-xl px-3 py-2.5"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-stone-700 mb-1">
                        Cape Coast Delivery Zone *
                      </label>
                      <select
                        value={deliveryZone}
                        onChange={(e) => setDeliveryZone(e.target.value)}
                        className="w-full border border-stone-300 rounded-xl px-3 py-2.5 font-bold bg-white"
                      >
                        {CAPE_COAST_ZONES.map((z) => (
                          <option key={z.label} value={z.label}>
                            {z.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-stone-700 mb-1">
                        Delivery Time Slot *
                      </label>
                      <select
                        value={deliveryWindow}
                        onChange={(e) => setDeliveryWindow(e.target.value)}
                        className="w-full border border-stone-300 rounded-xl px-3 py-2.5 font-bold bg-white"
                      >
                        {DELIVERY_WINDOWS.map((w) => (
                          <option key={w} value={w}>
                            {w}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-stone-700 mb-1">
                        Hostel / House Landmark &amp; Notes
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Valco Hall Gate, Blue Gate near Abura Station..."
                        value={landmark}
                        onChange={(e) => setLandmark(e.target.value)}
                        className="w-full border border-stone-300 rounded-xl px-3 py-2.5"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleCaptureGps}
                      disabled={locatingGps}
                      className="w-full inline-flex items-center justify-center gap-1.5 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-900 font-bold py-2.5 rounded-xl transition"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      {locatingGps
                        ? "Getting GPS Location..."
                        : gpsCoords
                        ? "GPS Location Pinned ✓"
                        : "Pin My Exact GPS Location for Rider"}
                    </button>

                    {/* MoMo Payment Box */}
                    <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3.5 space-y-2">
                      <p className="font-extrabold text-amber-950">
                        MTN / Telecel MoMo Payment Instructions:
                      </p>
                      <p className="text-amber-900">
                        Send <strong>GH₵ {grandTotal.toFixed(2)}</strong> to{" "}
                        <strong>{MOMO_NUMBER}</strong> ({MOMO_NAME}) and enter your Transaction ID
                        or upload a screenshot below:
                      </p>
                      <input
                        type="text"
                        placeholder="MoMo Transaction ID (optional)"
                        value={momoTxnId}
                        onChange={(e) => setMomoTxnId(e.target.value)}
                        className="w-full bg-white border border-amber-300 rounded-xl px-3 py-2"
                      />
                      <label className="flex items-center justify-center gap-1.5 bg-white border border-dashed border-amber-400 rounded-xl py-2.5 px-3 cursor-pointer font-bold text-amber-950 hover:bg-amber-100/50">
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {receiptFile ? receiptFile.name : "Upload MoMo Screenshot (Optional)"}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {/* Totals Summary */}
                    <div className="bg-stone-100 rounded-xl p-3 space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span>Foodstuffs Subtotal:</span>
                        <strong>GH₵ {itemsSubtotal.toFixed(2)}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span>Rider Delivery Fee:</span>
                        <strong>GH₵ {selectedZoneObj.fee.toFixed(2)}</strong>
                      </div>
                      <div className="flex justify-between text-sm font-black text-emerald-950 pt-1 border-t border-stone-200">
                        <span>Grand Total:</span>
                        <span>GH₵ {grandTotal.toFixed(2)}</span>
                      </div>
                    </div>

                    {checkoutError && (
                      <p className="text-red-600 font-bold text-center">{checkoutError}</p>
                    )}

                    <button
                      type="submit"
                      disabled={submittingOrder}
                      className="w-full bg-emerald-900 hover:bg-emerald-800 disabled:opacity-50 text-amber-300 font-black text-sm py-3.5 rounded-xl shadow-md transition"
                    >
                      {submittingOrder ? "Submitting Order..." : "Confirm & Place Market Order"}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Track Order Modal */}
      {trackModalOpen && (
        <div
          onClick={() => setTrackModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 bg-emerald-950 text-white flex items-center justify-between">
              <span className="font-extrabold text-sm flex items-center gap-2">
                <Package className="w-4 h-4 text-amber-400" />
                Track Your CHOP2DOOR Order
              </span>
              <button
                type="button"
                onClick={() => setTrackModalOpen(false)}
                className="p-1 rounded-lg hover:bg-emerald-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <form onSubmit={handleTrackOrder} className="flex gap-2">
                <input
                  type="text"
                  required
                  placeholder="Enter Order Code (e.g. C2D-4821)"
                  value={trackCodeInput}
                  onChange={(e) => setTrackCodeInput(e.target.value)}
                  className="flex-1 uppercase font-extrabold border border-stone-300 rounded-xl px-3.5 py-2.5"
                />
                <button
                  type="submit"
                  disabled={trackingBusy}
                  className="bg-emerald-900 hover:bg-emerald-800 text-amber-300 font-extrabold px-4 py-2.5 rounded-xl"
                >
                  {trackingBusy ? "..." : "Track"}
                </button>
              </form>

              {trackError && (
                <p className="text-red-600 font-bold text-center">{trackError}</p>
              )}

              {trackedOrder && (
                <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-base text-emerald-950">
                      {trackedOrder.order_code}
                    </span>
                    <span className="bg-emerald-100 text-emerald-900 font-extrabold px-2.5 py-1 rounded-full">
                      {trackedOrder.status}
                    </span>
                  </div>
                  <p>
                    <strong>Customer:</strong> {trackedOrder.customer_name}
                  </p>
                  <p>
                    <strong>Delivery Area:</strong> {trackedOrder.delivery_zone}
                  </p>
                  <p>
                    <strong>Slot:</strong> {trackedOrder.delivery_window}
                  </p>
                  <p>
                    <strong>MoMo Payment:</strong>{" "}
                    {trackedOrder.payment_confirmed ? "Verified ✓" : "Awaiting Verification"}
                  </p>
                  <p className="font-black text-emerald-900 text-sm pt-1 border-t border-stone-200">
                    Total: GH₵ {Number(trackedOrder.subtotal_ghc).toFixed(2)}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
