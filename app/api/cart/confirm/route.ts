import { findProduct, money } from "@/lib/products";
import { failJson, logIntegration } from "@/lib/integrationLog";
import { esc, sendEmail } from "@/lib/email";

// Called once from the success page. Asks Stripe if the cart was really paid, then emails the order.
export async function POST(req: Request) {
  const { sessionId, notify } = await req.json().catch(() => ({}));
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || typeof sessionId !== "string" || !sessionId.startsWith("cs_")) {
    return failJson("stripe", "bad_request", "We could not confirm that order.", 400);
  }

  try {
    const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, { headers: { Authorization: `Bearer ${key}` } });
    const s = await res.json().catch(() => ({}));
    if (!res.ok || s.payment_status !== "paid") {
      logIntegration({ service: "stripe", action: "cart.checkout.retrieve", ok: false, status: res.status, detail: s.error?.message ?? `payment_status=${s.payment_status}` });
      return failJson("stripe", "not_paid", "We could not confirm your payment yet. If you were charged, we will see it in Stripe and follow up.");
    }

    const items = String(s.metadata?.items ?? "").split(",").flatMap((pair) => {
      const [id, q] = pair.split(":");
      const p = findProduct(id);
      return p ? [{ p, qty: Math.max(1, Number(q) || 1) }] : [];
    });
    const total = typeof s.amount_total === "number" ? s.amount_total / 100 : items.reduce((n, i) => n + i.p.price * i.qty, 0);
    const buyerEmail: string = s.customer_details?.email ?? "";
    const buyerName: string = s.customer_details?.name ?? "";
    const ship = s.collected_information?.shipping_details ?? s.shipping_details ?? null;
    const a = ship?.address;
    const shipText = a ? [ship?.name, a.line1, a.line2, `${a.city ?? ""} ${a.state ?? ""} ${a.postal_code ?? ""}`.trim(), a.country].filter(Boolean).join(", ") : "";

    let emailed = false;
    if (notify) {
      const rowsHtml = items.map((i) => `<tr><td style="padding:6px 0">${esc(i.p.name)} × ${i.qty}</td><td style="padding:6px 0;text-align:right">${money(i.p.price * i.qty)}</td></tr>`).join("");
      const table = `<table style="width:100%;border-collapse:collapse;font-size:15px">${rowsHtml}<tr><td style="padding-top:10px;border-top:1px solid #ddd"><b>Total (CAD)</b></td><td style="padding-top:10px;border-top:1px solid #ddd;text-align:right"><b>${money(total)}</b></td></tr></table>`;

      // 1) Tell the owner
      await sendEmail({
        to: process.env.OWNER_EMAIL ?? "",
        subject: `New shop order: ${money(total)} from ${buyerName || buyerEmail || "a customer"}`,
        replyTo: buyerEmail || undefined,
        html: `<div style="font-family:Arial,sans-serif;max-width:560px"><h2 style="color:#E8590C">New shop order</h2><p><b>Customer:</b> ${esc(buyerName)} ${esc(buyerEmail)}</p>${shipText ? `<p><b>Ship to:</b> ${esc(shipText)}</p>` : ""}${table}<p style="color:#666;font-size:13px">Stripe session ${esc(sessionId)}</p></div>`,
      });

      // 2) Email the customer their receipt and any lesson plans
      const plans = items.filter((i) => i.p.plan).map((i) => `<h3 style="margin:18px 0 6px">${esc(i.p.name)}</h3>${i.p.plan!.map((w) => `<p style="margin:6px 0"><b>${esc(w.label)}:</b> ${w.items.map(esc).join("; ")}</p>`).join("")}`).join("");
      if (buyerEmail) {
        emailed = await sendEmail({
          to: buyerEmail,
          subject: "Your Mazbien IntelliHub order",
          html: `<div style="font-family:Arial,sans-serif;max-width:560px"><h2 style="color:#E8590C">Thank you for your order${buyerName ? `, ${esc(buyerName.split(" ")[0])}` : ""}!</h2>${table}${shipText ? `<p>Your merch ships to: ${esc(shipText)}</p>` : ""}${plans ? `<h2 style="color:#E8590C;margin-top:24px">Your plans</h2>${plans}` : ""}<p style="color:#666;font-size:13px">Questions? Just reply to this email.</p></div>`,
        });
      }
    }

    logIntegration({ service: "stripe", action: "cart.checkout.retrieve", ok: true, detail: `${items.length} item(s), ${money(total)}` });
    return Response.json({ ok: true, items: items.map((i) => ({ id: i.p.id, name: i.p.name, qty: i.qty, price: i.p.price })), total, email: buyerEmail, emailed, shipTo: shipText });
  } catch (e) {
    logIntegration({ service: "stripe", action: "cart.checkout.retrieve", ok: false, detail: (e as Error).message });
    return failJson("stripe", "unknown", "We could not confirm your payment yet. If you were charged, we will follow up.");
  }
}
