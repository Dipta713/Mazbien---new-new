"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { removeFromCart, setQty, useCart } from "@/lib/cart";
import { findProduct, money } from "@/lib/products";
import ProductImage from "@/components/ProductImage";

export default function CartPage() {
  const lines = useCart();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => setReady(true), []);

  const rows = lines.flatMap((l) => {
    const p = findProduct(l.id);
    return p ? [{ p, qty: l.qty }] : [];
  });
  const total = rows.reduce((sum, r) => sum + r.p.price * r.qty, 0);
  const hasMerch = rows.some((r) => r.p.kind === "merch");

  async function checkout() {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/cart/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: rows.map((r) => ({ id: r.p.id, qty: r.qty })) }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok && json.url) {
        window.location.href = json.url;
        return;
      }
      setErr(json?.error?.userMessage ?? "Checkout is not available right now. Nothing was charged. Please try again.");
    } catch {
      setErr("We could not reach checkout. Nothing was charged. Please try again.");
    }
    setBusy(false);
  }

  if (!ready) return <section className="section py-16"><p className="text-ink/60">Loading your cart…</p></section>;

  if (!rows.length) {
    return (
      <section className="section py-20">
        <div className="panel mx-auto max-w-xl p-10 text-center">
          <ShoppingCart className="mx-auto text-brand" size={40} />
          <h1 className="mt-4 font-display text-3xl font-extrabold">Your cart is empty</h1>
          <p className="mt-2 text-ink/65">Lesson plans, certificates and merch are waiting in the shop.</p>
          <Link href="/shop" className="btn btn-primary mt-6">Go to the shop</Link>
        </div>
      </section>
    );
  }

  return (
    <section className="section py-12">
      <h1 className="font-display text-5xl font-extrabold">Your <span className="mark">cart</span></h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <ul className="space-y-4">
          {rows.map(({ p, qty }) => (
            <li key={p.id} className="panel flex gap-4 p-4">
              <Link href={`/shop/${p.id}`} className="w-28 shrink-0 sm:w-36"><ProductImage p={p} /></Link>
              <div className="flex flex-1 flex-col">
                <Link href={`/shop/${p.id}`} className="font-bold hover:underline">{p.name}</Link>
                <p className="text-sm text-ink/60">{p.kind === "merch" ? "Physical item" : "Digital: emailed after checkout"}</p>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-3">
                  {p.kind === "merch" ? (
                    <div className="inline-flex items-center gap-1 rounded-full border-2 border-ink/10 px-1">
                      <button aria-label="One less" onClick={() => setQty(p.id, qty - 1)} className="grid h-8 w-8 place-items-center rounded-full hover:bg-brand-soft"><Minus size={16} /></button>
                      <span className="w-6 text-center font-bold" aria-live="polite">{qty}</span>
                      <button aria-label="One more" onClick={() => setQty(p.id, qty + 1)} className="grid h-8 w-8 place-items-center rounded-full hover:bg-brand-soft"><Plus size={16} /></button>
                    </div>
                  ) : <span className="text-sm font-semibold text-ink/60">Qty 1</span>}
                  <span className="font-display text-xl font-extrabold">{money(p.price * qty)}</span>
                  <button onClick={() => removeFromCart(p.id)} className="inline-flex items-center gap-1 text-sm font-bold text-ink/55 hover:text-pink"><Trash2 size={16} /> Remove</button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="panel h-fit p-6">
          <h2 className="text-xl font-bold">Order summary</h2>
          <dl className="mt-4 space-y-2 text-sm">
            {rows.map(({ p, qty }) => (
              <div key={p.id} className="flex justify-between gap-3"><dt className="text-ink/70">{p.name} × {qty}</dt><dd className="font-semibold">{money(p.price * qty)}</dd></div>
            ))}
          </dl>
          <div className="mt-4 flex justify-between border-t border-ink/10 pt-4 text-lg font-extrabold"><span>Total (CAD)</span><span>{money(total)}</span></div>
          {hasMerch && <p className="mt-2 text-xs text-ink/55">You will enter your shipping address on the payment page (Canada and US).</p>}
          {err && <p role="alert" className="mt-4 rounded-xl bg-pink-soft p-3 text-sm font-semibold text-pink">{err}</p>}
          <button onClick={checkout} disabled={busy} className="btn btn-primary mt-5 w-full">{busy ? "Opening checkout…" : "Checkout with card"}</button>
          <p className="mt-3 text-center text-xs text-ink/50">Secure payment by Stripe. Prototype shop: use a test card in test mode.</p>
        </aside>
      </div>
    </section>
  );
}
