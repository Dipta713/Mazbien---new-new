import { findProduct } from "@/lib/products";
import { failJson, logIntegration } from "@/lib/integrationLog";

// Builds a Stripe Checkout page from the cart. Prices come from lib/products.ts on the server,
// never from the browser, so nobody can change a price by editing the page.
export async function POST(req: Request) {
  const { items } = await req.json().catch(() => ({ items: null }));
  if (!Array.isArray(items) || !items.length) return failJson("app", "empty_cart", "Your cart is empty.", 400);

  const lines: { id: string; name: string; blurb: string; cents: number; qty: number; merch: boolean }[] = [];
  for (const it of items.slice(0, 20)) {
    const p = findProduct(String(it?.id ?? ""));
    if (!p || lines.some((l) => l.id === p.id)) continue;
    const max = p.kind === "merch" ? 10 : 1;
    const qty = Math.max(1, Math.min(max, Math.floor(Number(it?.qty) || 1)));
    lines.push({ id: p.id, name: p.name, blurb: p.blurb, cents: Math.round(p.price * 100), qty, merch: p.kind === "merch" });
  }
  if (!lines.length) return failJson("app", "empty_cart", "We could not find those products. Please refresh the shop.", 400);

  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    logIntegration({ service: "stripe", action: "cart.checkout.create", ok: false, detail: "STRIPE_SECRET_KEY is not set" });
    return failJson("stripe", "no_key", "Checkout is not set up yet. Nothing was charged.", 503);
  }

  try {
    const origin = new URL(req.url).origin;
    const body = new URLSearchParams({
      mode: "payment",
      success_url: `${origin}/cart/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/cart`,
      "metadata[items]": lines.map((l) => `${l.id}:${l.qty}`).join(","),
    });
    lines.forEach((l, i) => {
      body.set(`line_items[${i}][quantity]`, String(l.qty));
      body.set(`line_items[${i}][price_data][currency]`, "cad");
      body.set(`line_items[${i}][price_data][unit_amount]`, String(l.cents));
      body.set(`line_items[${i}][price_data][product_data][name]`, l.name);
      body.set(`line_items[${i}][price_data][product_data][description]`, l.blurb.slice(0, 250));
    });
    // Merch ships to a real address, so Stripe asks for it. Digital-only carts skip this.
    if (lines.some((l) => l.merch)) {
      body.set("shipping_address_collection[allowed_countries][0]", "CA");
      body.set("shipping_address_collection[allowed_countries][1]", "US");
    }

    const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      logIntegration({ service: "stripe", action: "cart.checkout.create", ok: false, status: res.status, detail: `${json.error?.type}: ${json.error?.message}` });
      return failJson("stripe", json.error?.code ?? json.error?.type ?? "stripe_error", "The card page is not available right now. Nothing was charged. Please try again in a minute.");
    }
    logIntegration({ service: "stripe", action: "cart.checkout.create", ok: true, detail: `${lines.length} line(s)` });
    return Response.json({ ok: true, url: json.url });
  } catch (e) {
    logIntegration({ service: "stripe", action: "cart.checkout.create", ok: false, detail: (e as Error).message });
    return failJson("stripe", "unknown", "The card page is not available right now. Nothing was charged.");
  }
}
