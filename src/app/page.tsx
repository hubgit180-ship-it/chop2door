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
const SUPPORT_WHATSAPP = "233547616617";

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
const SUPPORT_WHATSAPP = "233547616617";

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
    <div className="min-h-screen bg-stone-50 text-stone-900 flex flex-col justify-between">
      <div>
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
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-3">
              <span className="inline-flex items-center gap-1.5 bg-amber-400/20 border border-amber-400/40 text-amber-300 text-xs font-extrabold px-3 py-1 rounded-full">
                <Sparkles className="w-3.5 h-3.5" />
                Same-Day Cape Coast Market Errands &amp; Milling
              </span>
              <h2 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
                Fresh Foodstuffs Measured, Milled &amp; Delivered to Your Door.
              </h2>
              <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed max-w-xl">
                Order by Olunka, Cup, Rubber, or Tuber from Kotokuraba &amp; Abura Market. We
                hand-pick, mill your corn/beans/groundnuts fresh, and deliver straight to UCC,
                Abura, Pedu, Elmina, and Moree.
              </p>
              <div className="flex flex-wrap gap-2 pt-1 text-xs font-bold">
                <span className="bg-emerald-950/70 border border-emerald-700 px-3 py-1.5 rounded-xl flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-400" />3 Daily Delivery Slots
                </span>
                <span className="bg-emerald-950/70 border border-emerald-700 px-3 py-1.5 rounded-xl flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                  Verified MoMo Checkout
                </span>
              </div>
            </div>

            <div className="lg:col-span-5 bg-gradient-to-br from-emerald-900/95 via-emerald-800/95 to-emerald-950/95 border border-amber-400/40 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-3.5 text-xs relative overflow-hidden">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 bg-amber-400/15 border border-amber-400/35 text-amber-300 font-extrabold text-[11px] px-3 py-1 rounded-full">
                  <Sparkles className="w-3.5 h-3.5" />
                  Our Market Promise
                </span>
                <span className="text-emerald-200 font-bold text-[11px]">
                  Kotokuraba &amp; Abura
                </span>
              </div>

              <h3 className="font-black text-base sm:text-lg text-white leading-snug">
                Your Personal Market Shopper in Cape Coast
              </h3>

              <p className="text-emerald-100/95 leading-relaxed">
                Skip the sun, traffic, and heavy market bags. Every Olunka, Cup, and Rubber is
                carefully hand-sorted at Kotokuraba &amp; Abura Market, milled fresh to your
                exact preference, and dispatched straight to your hostel, office, or home.
              </p>

              <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                <div className="bg-emerald-950/70 border border-emerald-700/70 rounded-xl p-2.5">
                  <p className="font-black text-amber-300 text-xs">100% Fresh</p>
                  <p className="text-[10px] text-emerald-200 mt-0.5">Hand-Picked</p>
                </div>
                <div className="bg-emerald-950/70 border border-emerald-700/70 rounded-xl p-2.5">
                  <p className="font-black text-amber-300 text-xs">True Measure</p>
                  <p className="text-[10px] text-emerald-200 mt-0.5">Full Olunka &amp; Cup</p>
                </div>
                <div className="bg-emerald-950/70 border border-emerald-700/70 rounded-xl p-2.5">
                  <p className="font-black text-amber-300 text-xs">Same-Day</p>
                  <p className="text-[10px] text-emerald-200 mt-0.5">Doorstep Drop</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
          <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search maize, gari, palm oil, dried fish, groundnuts, beans, yam..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-stone-50 border border-stone-300 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap transition ${
                    selectedCategory === cat
                      ? "bg-emerald-900 text-amber-300"
                      : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="bg-white border border-stone-200 rounded-2xl p-12 text-center text-sm text-stone-500">
              Loading fresh Cape Coast market prices...
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-2xl p-12 text-center text-sm text-stone-500">
              No foodstuffs match your search right now.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredProducts.map((product) => {
                const sortedVariants = [...(product.product_variants || [])].sort(
                  (a, b) => a.price_ghc - b.price_ghc
                );
                const startingPrice = sortedVariants[0]?.price_ghc ?? 0;

                return (
                  <div
                    key={product.id}
                    className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs flex flex-col justify-between space-y-3 hover:border-emerald-300 transition"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          {product.category && (
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                              {product.category}
                            </span>
                          )}
                          <h3 className="font-extrabold text-base text-stone-900">
                            {product.name}
                          </h3>
                        </div>

                        <span
                          className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0 ${
                            product.in_stock
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {product.in_stock ? "In Stock" : "Out of Stock"}
                        </span>
                      </div>

                      {product.notes && (
                        <p className="text-xs text-stone-600 leading-relaxed">{product.notes}</p>
                      )}

                      {product.prep_services && product.prep_services.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {product.prep_services.map((prep) => (
                            <span
                              key={prep}
                              className="bg-amber-50 border border-amber-200 text-amber-950 text-[10px] font-bold px-2 py-0.5 rounded"
                            >
                              {prep}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] text-stone-500 block">From</span>
                        <span className="font-black text-base text-emerald-950">
                          GH₵ {Number(startingPrice).toFixed(2)}
                        </span>
                        {sortedVariants[0]?.unit_label && (
                          <span className="text-[11px] text-stone-500 ml-1">
                            / {sortedVariants[0].unit_label}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={!product.in_stock || sortedVariants.length === 0}
                        onClick={() => openProductModal(product)}
                        className="inline-flex items-center gap-1.5 bg-emerald-900 hover:bg-emerald-800 disabled:bg-stone-300 text-amber-300 disabled:text-stone-500 font-extrabold text-xs px-3.5 py-2.5 rounded-xl transition"
                      >
                        <Plus className="w-4 h-4" />
                        Select Size
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <section className="pt-6 space-y-4">
            <div>
              <h2 className="font-black text-lg sm:text-xl text-emerald-950">
                What Cape Coast Customers Say
              </h2>
              <p className="text-xs text-stone-500">
                Verified feedback from UCC students, families, and busy professionals
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-3.5 h-3.5 ${
                            star <= rev.rating
                              ? "fill-amber-400 text-amber-400"
                              : "fill-stone-200 text-stone-300"
                          }`}
                        />
                      ))}
                    </div>
                    {rev.order_code && (
                      <span className="text-[10px] font-extrabold bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded">
                        Verified {rev.order_code}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-700 leading-relaxed">
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                  <p className="text-[11px] font-extrabold text-stone-900">
                    {rev.customer_name}
                    {rev.delivery_zone ? ` • ${rev.delivery_zone}` : ""}
                  </p>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleSubmitReview}
              className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 space-y-3 text-xs"
            >
              <h3 className="font-extrabold text-sm text-emerald-950">
                Ordered from CHOP2DOOR recently? Share your experience
              </h3>
              {reviewSubmitted && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold p-3 rounded-xl">
                  Thank you! Your review has been posted.
                </div>
              )}
              <div className="grid sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Your Name *"
                  value={reviewName}
                  onChange={(e) => setReviewName(e.target.value)}
                  className="border border-stone-300 rounded-xl px-3 py-2"
                />
                <input
                  type="text"
                  placeholder="Area (e.g. UCC Valco, Abura)"
                  value={reviewZone}
                  onChange={(e) => setReviewZone(e.target.value)}
                  className="border border-stone-300 rounded-xl px-3 py-2"
                />
                <input
                  type="text"
                  placeholder="Order Code (Optional, e.g. C2D-1234)"
                  value={reviewOrderCode}
                  onChange={(e) => setReviewOrderCode(e.target.value)}
                  className="border border-stone-300 rounded-xl px-3 py-2"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-stone-700">Rating:</span>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className="p-0.5"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        star <= reviewRating
                          ? "fill-amber-400 text-amber-400"
                          : "fill-stone-200 text-stone-300"
                      }`}
                    />
                  </button>
                ))}
              </div>
              <textarea
                required
                rows={2}
                placeholder="Write your comment about freshness, milling, or delivery..."
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                className="w-full border border-stone-300 rounded-xl px-3 py-2"
              />
              <button
                type="submit"
                disabled={submittingReview}
                className="bg-emerald-900 hover:bg-emerald-800 text-amber-300 font-extrabold px-4 py-2.5 rounded-xl transition"
              >
                {submittingReview ? "Submitting..." : "Post Review"}
              </button>
            </form>
          </section>
        </main>
      </div>

      <footer className="bg-emerald-950 text-emerald-200 border-t border-emerald-900 mt-10">
        <div className="max-w-6xl mx-auto px-4 py-6 flex flex-col items-center justify-center text-center gap-1.5 text-xs">
          <p className="font-semibold">
            &copy; {new Date().getFullYear()} CHOP2DOOR. All rights reserved.
          </p>
          <p className="font-extrabold text-amber-300">
            Created by Jamiltech &bull; 0547616617
          </p>
        </div>
      </footer>

      {activeProduct && (
        <div
          onClick={() => setActiveProduct(null)}
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden space-y-4"
          >
            <div className="bg-emerald-950 text-white px-5 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base">{activeProduct.name}</h3>
                {activeProduct.category && (
                  <span className="text-[11px] text-amber-300 font-semibold">
                    {activeProduct.category}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveProduct(null)}
                className="p-1 rounded-lg hover:bg-emerald-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 pb-5 space-y-4 text-xs">
              <div>
                <label className="block font-extrabold text-stone-800 mb-1.5">
                  1. Choose Measurement Unit *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[...(activeProduct.product_variants || [])]
                    .sort((a, b) => a.price_ghc - b.price_ghc)
                    .map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVariantId(v.id)}
                        className={`p-2.5 rounded-xl border text-left transition ${
                          selectedVariantId === v.id
                            ? "bg-emerald-900 text-white border-emerald-900"
                            : "bg-stone-50 text-stone-800 border-stone-300 hover:bg-stone-100"
                        }`}
                      >
                        <span className="font-bold block">{v.unit_label}</span>
                        <span
                          className={`font-black text-sm ${
                            selectedVariantId === v.id ? "text-amber-300" : "text-emerald-800"
                          }`}
                        >
                          GH₵ {Number(v.price_ghc).toFixed(2)}
                        </span>
                      </button>
                    ))}
                </div>
              </div>

              {activeProduct.varieties && activeProduct.varieties.length > 0 && (
                <div>
                  <label className="block font-extrabold text-stone-800 mb-1.5">
                    2. Select Variety
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {activeProduct.varieties.map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setSelectedVariety(v)}
                        className={`px-3 py-1.5 rounded-lg font-bold border ${
                          selectedVariety === v
                            ? "bg-emerald-800 text-white border-emerald-800"
                            : "bg-white text-stone-700 border-stone-300"
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeProduct.prep_services && activeProduct.prep_services.length > 0 && (
                <div>
                  <label className="block font-extrabold text-stone-800 mb-1.5">
                    3. Milling / Preparation Preference
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {activeProduct.prep_services.map((prep) => (
                      <button
                        key={prep}
                        type="button"
                        onClick={() => setSelectedPrep(prep)}
                        className={`px-3 py-1.5 rounded-lg font-bold border ${
                          selectedPrep === prep
                            ? "bg-amber-400 text-emerald-950 border-amber-500"
                            : "bg-white text-stone-700 border-stone-300"
                        }`}
                      >
                        {prep}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-stone-100">
                <span className="font-extrabold text-stone-800">Quantity:</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                    className="w-8 h-8 rounded-lg bg-stone-200 flex items-center justify-center font-black"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="font-black text-base w-6 text-center">{modalQty}</span>
                  <button
                    type="button"
                    onClick={() => setModalQty((q) => q + 1)}
                    className="w-8 h-8 rounded-lg bg-emerald-800 text-white flex items-center justify-center font-black"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={handleAddToCart}
                className="w-full bg-emerald-900 hover:bg-emerald-800 text-amber-300 font-extrabold text-sm py-3 rounded-xl transition"
              >
                Add to Basket
              </button>
            </div>
          </div>
        </div>
      )}

      {cartOpen && (
        <div
          onClick={() => setCartOpen(false)}
          className="fixed inset-0 z-50 bg-black/65 flex justify-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-lg h-full overflow-y-auto shadow-2xl flex flex-col justify-between"
          >
            <div>
              <div className="sticky top-0 z-10 bg-emerald-950 text-white px-5 py-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-amber-400" />
                  <h3 className="font-extrabold text-base">Your Market Basket &amp; Checkout</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setCartOpen(false)}
                  className="p-1 rounded-lg hover:bg-emerald-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-5 text-xs">
                {completedOrderCode ? (
                  <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-5 text-center space-y-3">
                    <CheckCircle2 className="w-12 h-12 text-emerald-700 mx-auto" />
                    <h4 className="font-black text-lg text-emerald-950">
                      Order Recorded: {completedOrderCode}
                    </h4>
                    <p className="text-stone-700 leading-relaxed">
                      Save your order code <strong>{completedOrderCode}</strong> to track live
                      market shopping &amp; rider delivery status anytime.
                    </p>
                    <a
                      href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(
                        `Hello CHOP2DOOR! I just placed order *${completedOrderCode}* (${customerName}). Please confirm my MoMo payment.`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 bg-emerald-800 hover:bg-emerald-700 text-white font-extrabold py-3 rounded-xl"
                    >
                      <MessageCircle className="w-4 h-4 text-amber-300" />
                      Send Order Code on WhatsApp
                    </a>
                  </div>
                ) : cart.length === 0 ? (
                  <div className="py-16 text-center text-sm text-stone-500">
                    Your market basket is empty. Add foodstuffs from the storefront to start!
                  </div>
                ) : (
                  <>
                    <div className="divide-y divide-stone-200 border border-stone-200 rounded-2xl px-3.5">
                      {cart.map((item) => (
                        <div
                          key={item.key}
                          className="py-3 flex items-center justify-between gap-2"
                        >
                          <div>
                            <p className="font-extrabold text-stone-900">{item.productName}</p>
                            <p className="text-[11px] text-stone-500">
                              {[item.variety, item.prepService, item.unitLabel]
                                .filter(Boolean)
                                .join(" • ")}
                            </p>
                            <p className="font-bold text-emerald-800 mt-0.5">
                              GH₵ {(item.priceGhc * item.quantity).toFixed(2)}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.key, -1)}
                              className="w-7 h-7 rounded-lg bg-stone-100 flex items-center justify-center font-bold"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-6 text-center font-extrabold">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.key, 1)}
                              className="w-7 h-7 rounded-lg bg-emerald-800 text-white flex items-center justify-center font-bold"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.key, -item.quantity)}
                              className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg ml-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <form onSubmit={handlePlaceOrder} className="space-y-3.5">
                      <h4 className="font-extrabold text-sm text-emerald-950">
                        Delivery &amp; MoMo Payment Details
                      </h4>

                      {checkoutError && (
                        <div className="bg-red-50 border border-red-200 text-red-700 font-bold p-3 rounded-xl">
                          {checkoutError}
                        </div>
                      )}

                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold text-stone-700 mb-1">
                            Full Name *
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Ama Mensah"
                            value={customerName}
                            onChange={(e) => setCustomerName(e.target.value)}
                            className="w-full border border-stone-300 rounded-xl px-3 py-2.5"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-stone-700 mb-1">
                            Phone / WhatsApp *
                          </label>
                          <input
                            type="tel"
                            required
                            placeholder="e.g. 024 123 4567"
                            value={customerPhone}
                            onChange={(e) => setCustomerPhone(e.target.value)}
                            className="w-full border border-stone-300 rounded-xl px-3 py-2.5"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block font-bold text-stone-700 mb-1">
                          Cape Coast Delivery Zone *
                        </label>
                        <select
                          value={deliveryZone}
                          onChange={(e) => setDeliveryZone(e.target.value)}
                          className="w-full border border-stone-300 rounded-xl px-3 py-2.5 bg-white font-semibold"
                        >
                          {CAPE_COAST_ZONES.map((z) => (
                            <option key={z.label} value={z.label}>
                              {z.label} (+GH₵ {z.fee})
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
                          className="w-full border border-stone-300 rounded-xl px-3 py-2.5 bg-white font-semibold"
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
                          placeholder="e.g. Valco Hall Block B, call on arrival"
                          value={landmark}
                          onChange={(e) => setLandmark(e.target.value)}
                          className="w-full border border-stone-300 rounded-xl px-3 py-2.5"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={handleCaptureGps}
                        disabled={locatingGps}
                        className="w-full inline-flex items-center justify-center gap-1.5 bg-stone-100 hover:bg-stone-200 border border-stone-300 text-stone-800 font-bold py-2.5 rounded-xl transition"
                      >
                        <Navigation className="w-3.5 h-3.5 text-emerald-700" />
                        {coords
                          ? `GPS Pin Attached (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}) ✓`
                          : locatingGps
                          ? "Capturing GPS Location..."
                          : "Attach Live GPS Pin for Rider (Optional)"}
                      </button>

                      <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3.5 space-y-2">
                        <p className="font-extrabold text-amber-950">
                          MTN MoMo Payment Instructions
                        </p>
                        <p className="text-stone-700">
                          Send <strong>GH₵ {grandTotal.toFixed(2)}</strong> to{" "}
                          <strong>{MOMO_NUMBER}</strong> ({MOMO_NAME}) and enter your Transaction
                          ID below:
                        </p>
                        <input
                          type="text"
                          placeholder="Enter 11-digit MoMo Transaction ID (optional)"
                          value={momoTxnId}
                          onChange={(e) => setMomoTxnId(e.target.value)}
                          className="w-full bg-white border border-amber-300 rounded-xl px-3 py-2 font-bold"
                        />
                      </div>

                      <div className="bg-stone-50 border border-stone-200 rounded-2xl p-3.5 space-y-1.5">
                        <div className="flex justify-between text-stone-600">
                          <span>Market Items Subtotal</span>
                          <span className="font-bold">GH₵ {itemsSubtotal.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-stone-600">
                          <span>Rider Delivery Fee</span>
                          <span className="font-bold">GH₵ {deliveryFee.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-sm font-black text-emerald-950 pt-1.5 border-t border-stone-200">
                          <span>Grand Total</span>
                          <span>GH₵ {grandTotal.toFixed(2)}</span>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={submittingOrder}
                        className="w-full bg-emerald-900 hover:bg-emerald-800 disabled:opacity-50 text-amber-300 font-black text-sm py-3.5 rounded-xl transition"
                      >
                        {submittingOrder
                          ? "Submitting Order..."
                          : `Confirm Order • GH₵ ${grandTotal.toFixed(2)}`}
                      </button>
                    </form>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {trackerOpen && (
        <div
          onClick={() => setTrackerOpen(false)}
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="bg-emerald-950 text-white px-5 py-4 flex items-center justify-between">
              <span className="font-extrabold text-sm flex items-center gap-2">
                <PackageCheck className="w-4 h-4 text-amber-400" />
                Track Your CHOP2DOOR Order
              </span>
              <button
                type="button"
                onClick={() => setTrackerOpen(false)}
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
                  placeholder="Enter Order Code (e.g. C2D-1234)"
                  value={trackCodeInput}
                  onChange={(e) => setTrackCodeInput(e.target.value)}
                  className="flex-1 border border-stone-300 rounded-xl px-3.5 py-2.5 uppercase font-extrabold"
                />
                <button
                  type="submit"
                  disabled={trackingBusy}
                  className="bg-emerald-900 hover:bg-emerald-800 text-amber-300 font-extrabold px-4 py-2.5 rounded-xl"
                >
                  {trackingBusy ? "..." : "Track"}
                </button>
              </form>

              {trackError && <p className="text-red-600 font-bold">{trackError}</p>}

              {trackedOrder && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-base text-emerald-950">
                      {trackedOrder.order_code}
                    </span>
                    <span className="bg-emerald-900 text-amber-300 font-extrabold px-2.5 py-1 rounded-full">
                      {trackedOrder.status}
                    </span>
                  </div>
                  <p className="text-stone-700">
                    <strong>Area:</strong> {trackedOrder.delivery_zone}
                  </p>
                  <p className="text-stone-700">
                    <strong>Slot:</strong> {trackedOrder.delivery_window}
                  </p>
                  <p className="text-stone-700">
                    <strong>Total:</strong> GH₵ {Number(trackedOrder.subtotal_ghc).toFixed(2)} (
                    {trackedOrder.payment_confirmed ? "MoMo Verified ✓" : "Pending MoMo Check"})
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

    set
