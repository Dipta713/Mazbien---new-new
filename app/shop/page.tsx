import Link from "next/link";
import { KIND_LABEL, PRODUCTS, money, type Product } from "@/lib/products";
import AddToCartButton from "@/components/AddToCartButton";

export const metadata = { title: "Shop | Mazbien IntelliHub" };

const TILE: Record<Product["kind"], string> = {
  merch: "from-sun-soft to-brand-soft",
  lesson: "from-brand-soft to-pink-soft",
  certificate: "from-mint-soft to-sun-soft",
};

export function Tile({ p, big = false }: { p: Product; big?: boolean }) {
  if (p.image) return <img src={p.image} alt={p.name} className={`w-full rounded-2xl object-cover ${big ? "h-64" : "h-32"}`} />;
  return (
    <div className={`grid place-items-center rounded-2xl bg-gradient-to-br ${TILE[p.kind]} ${big ? "h-64 text-8xl" : "h-32 text-5xl"}`}>
      <span aria-hidden>{p.emoji}</span>
    </div>
  );
}

const SECTIONS: { kind: Product["kind"]; title: string; note: string }[] = [
  { kind: "lesson", title: "Lesson plans", note: "Follow along week by week or month by month." },
  { kind: "certificate", title: "Certificate courses", note: "Finish the modules and earn a certificate." },
  { kind: "merch", title: "Merch", note: "Wear it, sip from it, stick it on your laptop." },
];

export default function Shop() {
  return (
    <section className="section py-16">
      <h1 className="font-display text-5xl font-extrabold sm:text-6xl">Curated tech <span className="mark">and learning kits</span></h1>
      <p className="mt-4 max-w-xl text-ink/70">Sample products for this prototype. Add anything to your cart and check out with a card.</p>

      {SECTIONS.map((s) => (
        <div key={s.kind} className="mt-14">
          <h2 className="font-display text-3xl font-extrabold">{s.title}</h2>
          <p className="mt-1 text-ink/65">{s.note}</p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {PRODUCTS.filter((p) => p.kind === s.kind).map((p) => (
              <div key={p.id} className="flex flex-col rounded-3xl bg-white p-6 shadow-tile">
                <Link href={`/shop/${p.id}`}><Tile p={p} /></Link>
                <span className="chip mt-4 w-fit bg-brand-soft text-brand-deep">{KIND_LABEL[p.kind]}</span>
                <h3 className="mt-2 text-lg font-bold"><Link href={`/shop/${p.id}`} className="hover:underline">{p.name}</Link></h3>
                <p className="mt-1 flex-1 text-sm text-ink/65">{p.blurb}</p>
                <p className="mt-3 font-display text-2xl font-extrabold">{money(p.price)} {p.was && <s className="text-base font-medium text-ink/40">{money(p.was)}</s>}</p>
                <div className="mt-4 space-y-2">
                  <AddToCartButton id={p.id} small />
                  <Link href={`/shop/${p.id}`} className="block text-sm font-bold text-ink/60 underline">See what's included</Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}