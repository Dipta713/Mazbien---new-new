"use client";
import { useState } from "react";
import Link from "next/link";
import { Check, ShoppingCart } from "lucide-react";
import { addToCart, useCart } from "@/lib/cart";

export default function AddToCartButton({ id, small = false }: { id: string; small?: boolean }) {
  const lines = useCart();
  const [justAdded, setJustAdded] = useState(false);
  const inCart = lines.some((l) => l.id === id);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" className={`btn btn-primary ${small ? "!py-2.5" : ""}`}
        onClick={() => { addToCart(id); setJustAdded(true); setTimeout(() => setJustAdded(false), 1500); }}>
        {justAdded ? <><Check size={18} /> Added</> : <><ShoppingCart size={18} /> Add to cart</>}
      </button>
      {inCart && <Link href="/cart" className="text-sm font-bold text-brand underline">View cart</Link>}
    </div>
  );
}