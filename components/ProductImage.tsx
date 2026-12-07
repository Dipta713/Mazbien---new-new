"use client";
import { useState } from "react";
import type { Product } from "@/lib/products";

const TILE: Record<Product["kind"], string> = {
  merch: "from-sun-soft to-brand-soft",
  lesson: "from-brand-soft to-pink-soft",
  certificate: "from-mint-soft to-sun-soft",
};

/** Product picture. If the image fails to load, a soft colour block shows instead (no emojis). */
export default function ProductImage({ p, big = false, className = "" }: { p: Product; big?: boolean; className?: string }) {
  const [ok, setOk] = useState(true);
  const [fbOk, setFbOk] = useState(true);
  const size = big ? "h-64 sm:h-80" : "h-40";
  return (
    <div className={`relative w-full overflow-hidden rounded-2xl bg-gradient-to-br ${TILE[p.kind]} ${size} ${className}`}>
      {p.image && ok && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.image} alt={p.name} loading="lazy" onError={() => setOk(false)} className="absolute inset-0 h-full w-full object-cover" />
      )}
      {/* Photo failed or there is none: show the local illustration instead of a blank block */}
      {(!p.image || !ok) && p.fallback && fbOk && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.fallback} alt={p.name} onError={() => setFbOk(false)} className="absolute inset-0 h-full w-full object-cover" />
      )}
    </div>
  );
}
