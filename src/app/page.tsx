"use client";

import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  ShoppingBag,
  Search,
  Plus,
  Minus,
  Trash2,
  Clock,
  CheckCircle2,
  X,
  ShieldCheck,
  Navigation,
  Sparkles,
  PackageCheck,
  MessageCircle,
  Star,
} from "lucide-react";

type Variant = {
  id: number;
  product_id: number;
  unit_label: string;
  price_ghc: number;
};

type Product = {
  id: number;
  name: string;
  category: string | null;
  varieties: string[] | null;
  prep_services: string[] | null;
  notes: string | null;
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
  created_at: string;
};

type TrackedOrder = {
  order_code: string;
  status: string;
  subtotal_ghc: number;
  delivery_zone: string;
  delivery_window: string;
  payment_confirmed: boolean;
  created_at: string;
};

const CAPE_COAST_ZONES = [
  { label: "UCC Campus (Old Site / New Site / Valco / Kwapro / Amamoma)", fee: 12 },
  { label: "Abura / Pedu / Adisadel / Ola", fee: 12 },
  { label: "Kotokuraba / Tantri / Chapel Square / Bakaano", fee: 10 },
  { label: "Elmina / Bronyibima / Pershie", fee: 20 },
  { label: "Moree / Yamoransa / Biriwa", fee: 18 },
  { label: "Ekon / Amisano / Kakumdo", fee: 15 },
];

const DELIVERY_WINDOWS = [
  "Morning Market Run (9:00 AM – 12:00 PM)",
  "Afternoon Drop (1:00 PM – 4:00 PM)",
  "Evening Kitchen Prep (4:30 PM – 7:30 PM)",
];

const MOMO_NUMBER = "024 000 0000";
const MOMO_NAME = "CHOP2DOOR CAPE COAST";
const SUPPORT_WHATSAPP = "233240000000";

export default function Chop2DoorStorefront() {
  const [products, setProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [selectedVariety, setSelectedVariety] = useState("");
  const [selectedPrep, setSelectedPrep] = useState("");
  const [modalQty, setModalQty] = useState(1);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryZone, setDeliveryZone] = useState(CAPE_COAST_ZONES[0].label);
  const [landmark, setLandmark] = useState("");
  const [deliveryWindow, setDeliveryWindow] = useState(DELIVERY_WINDOWS[0]);
  const [momoTxnId, setMomoTxnId] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [completedOrderCode, setCompletedOrderCode] = useState<string | null>(null);

  const [trackerOpen, setTrackerOpen] = useState(false);
  const [trackCodeInput, setTrackCodeInput] = useState("");
  const [trackedOrder, setTrackedOrder] = useState<TrackedOrder | null>(null);
  const [trackingBusy, setTrackingBusy] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);

  const [reviewName, setReviewName] = useState("");
  const [reviewZone, setReviewZone] = useState("");
  const [reviewOrderCode, setReviewOrderCode] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  useEffect(() => {
    const fetchInitialData = async () => {
      setLoading(true);
      const [prodRes, revRes] = await Promise.all([
        supabase
          .from("products")
          .select("*, product_variants(*)")
          .order("name", { ascending: true }),
        supabase
          .from("reviews")
          .select("*")
          .eq("is_visible", true)
          .order("created_at", { ascending: false })
          .limit(6),
      ]);

      if (!prodRes.error && prodRes.data) {
        setProducts(prodRes.data as Product[]);
      }
      if (!revRes.error && revRes.data) {
        setReviews(revRes.data as CustomerReview[]);
      }
      setLoading(false);
    };

    fetchInitialData();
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
      if (selectedCategory !== "All" && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q) ||
        (p.notes || "").toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategory, searchQuery]);

  const openProductModal = (product: Product) => {
    const sortedVars = [...(product.product_variants || [])].sort(
      (a, b) => a.price_ghc - b.price_ghc
    );
    setActiveProduct(product);
    setSelectedVariantId(sortedVars[0]?.id ?? null);
    setSelectedVariety(product.varieties?.[0] || "");
    setSelectedPrep(product.prep_services?.[0] || "");
    setModalQty(1);
  };

  const handleAddToCart = () => {
    if (!activeProduct) return;
    const variant = (activeProduct.product_variants || []).find(
      (v) => v.id === selectedVariantId
    );
    if (!variant) return;

    const key = `${activeProduct.id}|${variant.id}|${selectedVariety}|${selectedPrep}`;
    setCart((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return prev.map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + modalQty } : item
        );
      }
      return [
        ...prev,
        {
          key,
          productId: activeProduct.id,
          productName: activeProduct.name,
          variety: selectedVariety,
          prepService: selectedPrep,
          unitLabel: variant.unit_label,
          priceGhc: Number(variant.price_ghc),
          quantity: modalQty,
        },
      ];
    });

    setActiveProduct(null);
    setCartOpen(true);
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

  const itemsSubtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.priceGhc * item.quantity, 0),
    [cart]
  );

  const deliveryFee = useMemo(() => {
    const found = CAPE_COAST_ZONES.find((z) => z.label === deliveryZone);
    return found ? found.fee : 12;
  }, [deliveryZone]);

  const grandTotal = itemsSubtotal + (cart.length > 0 ? deliveryFee : 0);
  const totalCartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      setCheckoutError("GPS location is not supported on this browser.");
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocatingGps(false);
      },
      () => {
        setLocatingGps(false);
        setCheckoutError("Could not capture GPS pin. Please type your landmark clearly.");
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
      setCheckoutError("Please enter your full name and phone/WhatsApp number.");
      return;
    }

    setSubmittingOrder(true);
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const orderCode = `C2D-${randomNum}`;

    const summaryWithRider = [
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
        unitLabel: deliveryZone.split("(")[0].trim(),
        priceGhc: deliveryFee,
        quantity: 1,
      },
    ];

    const googleMapsUrl = coords
      ? `https://maps.google.com/?q=${coords.lat},${coords.lng}`
      : null;

    const { error } = await supabase.from("orders").insert({
      order_code: orderCode,
      customer_name: customerName.trim(),
      customer_phone: customerPhone.trim(),
      delivery_zone: deliveryZone,
      landmark: landmark.trim() || null,
      delivery_window: deliveryWindow,
      items_summary: summaryWithRider,
      subtotal_ghc: grandTotal,
      rider_fee_ghc: deliveryFee,
      status: "Awaiting MoMo Verification",
      momo_transaction_id: momoTxnId.trim() || null,
      payment_confirmed: false,
      latitude: coords?.lat ?? null,
      longitude: coords?.lng ?? null,
      google_maps_url: googleMapsUrl,
    });

    setSubmittingOrder(false);

    if (error) {
      setCheckoutError(error.message);
      return;
    }

    setCompletedOrderCode(orderCode);
    setCart([]);
    setMomoTxnId("");
  };

  const handleTrackOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = trackCodeInput.trim().toUpperCase();
    if (!code) return;

    setTrackingBusy(true);
    setTrackError(null);
    setTrackedOrder(null);

    const { data, error } = await supabase
      .from("orders")
      .select(
        "order_code, status, subtotal_ghc, delivery_zone, delivery_window, payment_confirmed, created_at"
      )
      .eq("order_code", code)
      .maybeSingle();

    setTrackingBusy(false);

    if (error || !data) {
      setTrackError("Order code not found. Double-check your C2D-XXXX code.");
      return;
    }

    setTrackedOrder(data as TrackedOrder);
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewName.trim() || !reviewComment.trim()) return;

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

    if (!error && data) {
      setReviews((prev) => [data as CustomerReview, ...prev]);
      setReviewComment("");
      setReviewOrderCode("");
      setReviewSubmitted(true);
      setTimeout(() => setReviewSubmitted(false), 4000);
    }
  };

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 pb-20">
      <header className="sticky top-0 z-30 bg-emerald-950 text-white shadow-md">
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="bg-amber-400 text-emerald-950 font-black text-xs px-2 py-1 rounded-lg shrink-0">
              C2D
            </span>
            <div className="truncate">
              <h1 className="font-black text-base sm:text-lg tracking-tight leading-none">
                CHOP2DOOR
              </h1>
              <p className="text-[10px] text-emerald-300 font-semibold truncate">
                Kotokuraba &amp; Abura Market → Your Doorstep
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setTrackerOpen(true);
                setTrackError(null);
              }}
              className="inline-flex items-center gap-1.5 bg-emerald-900 hover:bg-emerald-800 border border-emerald-700 text-emerald-100 text-xs font-bold px-2.5 sm:px-3 py-2 rounded-xl transition"
            >
              <PackageCheck className="w-4 h-4 text-amber-300" />
              <span className="hidden md:inline">Track Order</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCompletedOrderCode(null);
                setCartOpen(true);
              }}
              className="relative inline-flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 text-emerald-950 font-black text-xs px-3 py-2 rounded-xl transition shadow-xs"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">Basket</span>
              <span className="bg-emerald-950 text-amber-300 text-[11px] font-black px-1.5 py-0.2 rounded-full">
                {totalCartCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      <section className="bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-800 text-white px-4 py-8 sm:py-11">
        <div className="max-w-6xl mx-auto space-y-3">
          <span className="inline-flex items-center gap-1.5 bg-amber-400/20 border border-amber-400/40 text-amber-300 text-xs font-extrabold px-3 py-1 rounded-full">
            <Sparkles className="w-3.5 h-3.5" />
            Same-Day Cape Coast Market Errands &amp; Milling
          </span>
          <h2 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight max-w-2xl">
            Fresh Foodstuffs Measured, Milled &amp; Delivered to Your Door.
          </h2>
          <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed max-w-xl">
            Order by Olunka
