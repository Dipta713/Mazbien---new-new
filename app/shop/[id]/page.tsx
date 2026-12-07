import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { KIND_LABEL, PRODUCTS, findProduct, money } from "@/lib/products";
import AddToCartButton from "@/components/AddToCartButton";
import ProductImage from "@/components/ProductImage";

export function generateStaticParams() {
  return PRODUCTS.map((p) => ({ id: p.id }));
}

export default function ProductPage({ params }: { params: { id: string } }) {
  const p = findProduct(params.id);
  if (!p) notFound();

  return (
    <section className="section py-12">
      <Link href="/shop" className="inline-flex items-center gap-1 text-sm font-bold text-ink/60 hover:text-ink"><ChevronLeft size={16} /> Back to the shop</Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-2">
        <ProductImage p={p} big />
        <div>
          <span className="chip bg-brand-soft text-brand-deep">{KIND_LABEL[p.kind]}</span>
          <h1 className="mt-3 font-display text-4xl font-extrabold sm:text-5xl">{p.name}</h1>
          <p className="mt-3 text-lg text-ink/70">{p.blurb}</p>
          <p className="mt-5 font-display text-4xl font-extrabold">{money(p.price)} {p.was && <s className="text-xl font-medium text-ink/40">{money(p.was)}</s>}</p>
          <div className="mt-5"><AddToCartButton id={p.id} /></div>
          {p.kind !== "merch" && <p className="mt-3 text-sm text-ink/60">Digital product. After checkout we email you your receipt and your plan.</p>}

          <h2 className="mt-8 text-xl font-bold">{p.kind === "merch" ? "What you get" : "What you will learn"}</h2>
          <ul className="mt-3 space-y-2">
            {p.learn.map((x) => <li key={x} className="flex gap-2"><span className="text-brand">✓</span> {x}</li>)}
          </ul>
        </div>
      </div>

      {p.plan && (
        <div className="mt-12">
          <h2 className="font-display text-3xl font-extrabold">The plan</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {p.plan.map((w) => (
              <div key={w.label} className="rounded-2xl bg-white p-5 shadow-tile">
                <p className="font-display text-lg font-extrabold text-brand-deep">{w.label}</p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink/75">
                  {w.items.map((i) => <li key={i}>{i}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}