"use client";
// The cart lives in the browser (localStorage), so no login is needed to add things.
import { useEffect, useState } from "react";
import { findProduct } from "@/lib/products";

export type CartLine = { id: string; qty: number };
const KEY = "mazbien_cart";
const EVT = "mazbien-cart-change";

function read(): CartLine[] {
  try { const raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) : []; } catch { return []; }
}
function write(lines: CartLine[]) {
  try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch {}
  window.dispatchEvent(new Event(EVT));
}

export function addToCart(id: string, qty = 1) {
  const p = findProduct(id);
  if (!p) return;
  const lines = read();
  const line = lines.find((l) => l.id === id);
  // Lesson plans and certificates are digital: only 1 of each. Merch can be 1 to 10.
  const max = p.kind === "merch" ? 10 : 1;
  if (line) line.qty = Math.min(max, line.qty + qty);
  else lines.push({ id, qty: Math.min(max, qty) });
  write(lines);
}
export function setQty(id: string, qty: number) {
  const p = findProduct(id);
  const max = p?.kind === "merch" ? 10 : 1;
  write(read().map((l) => (l.id === id ? { ...l, qty: Math.max(1, Math.min(max, qty)) } : l)));
}
export function removeFromCart(id: string) { write(read().filter((l) => l.id !== id)); }
export function clearCart() { write([]); }

export function useCart() {
  const [lines, setLines] = useState<CartLine[]>([]);
  useEffect(() => {
    const sync = () => setLines(read());
    sync();
    window.addEventListener(EVT, sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener(EVT, sync); window.removeEventListener("storage", sync); };
  }, []);
  return lines;
}