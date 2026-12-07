"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { clearCart } from "@/lib/cart";
import { money } from "@/lib/products";

type Order = { items: { id: string; name: string; qty: number; price: number }[]; total: number; email: string; emailed: boolean; shipTo: string };

export default function SuccessView({ sessionId }: { sessionId: string }) {
  const [order, setOrder] = useState<Order | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!sessionId) { setErr("We could not find your order. Check your email for the Stripe receipt."); return; }
    // Send the order emails only once, even if the page is refreshed.
    const flag = `mazbien_order_${sessionId}`;
    let notify = false;
    try { notify = !sessionStorage.getItem(flag); sessionStorage.setItem(flag, "1"); } catch { notify = true; }
    fetch("/api/cart/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessionId, notify }) })
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) { setOrder(j); clearCart(); }
        else setErr(j?.error?.userMessage ?? "We could not confirm your payment yet.");
      })
      .catch(() => setErr("We could not confirm your payment yet. If you were charged, we will follow up."));
  }, [sessionId]);

  return (
    <section className="section py-16">
      <div className="panel mx-auto max-w-xl p-8">
        {!order && !err && <p className="text-ink/60">Confirming your payment…</p>}
        {err && (
          <>
            <h1 className="font-display text-3xl font-extrabold">We are checking your order</h1>
            <p role="alert" className="mt-3 text-ink/70">{err}</p>
            <Link href="/shop" className="btn btn-primary mt-6">Back to the shop</Link>
          </>
        )}
        {order && (
          <>
            <CheckCircle2 className="text-brand" size={44} />
            <h1 className="mt-3 font-display text-4xl font-extrabold">Order confirmed</h1>
            <ul className="mt-5 space-y-2">
              {order.items.map((i) => (
                <li key={i.id} className="flex justify-between gap-3"><span>{i.name} × {i.qty}</span><b>{money(i.price * i.qty)}</b></li>
              ))}
            </ul>
            <p className="mt-4 flex justify-between border-t border-ink/10 pt-4 text-lg font-extrabold"><span>Total paid (CAD)</span><span>{money(order.total)}</span></p>
            {order.shipTo && <p className="mt-3 text-sm text-ink/65">Shipping to: {order.shipTo}</p>}
            <p className="mt-4 text-ink/70">
              {order.emailed ? `We emailed your receipt and plans to ${order.email}.` : "Stripe has your payment. We will email your receipt and plans soon."}
            </p>
            <Link href="/shop" className="btn btn-primary mt-6">Keep shopping</Link>
          </>
        )}
      </div>
    </section>
  );
}
