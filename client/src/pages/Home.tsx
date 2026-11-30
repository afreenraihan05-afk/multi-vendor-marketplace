import { useEffect, useState } from "react";
import { api } from "../services/api";
import { money } from "../services/format";
import { useCart } from "../context/CartContext";

type Product = {
  id: string;
  name: string;
  description: string;
  priceMinor: number;
  category: string;
  stock: number;
  rating: number;
  images: string[];
  vendor: { businessName: string };
};
type Page = { items: Product[]; nextCursor: string | null };

const CATEGORIES = ["", "Electronics", "Fashion", "Home", "Beauty", "Sports", "Toys", "Books"];

// Product ke naam se icon chuno (pehle wala match jeetta hai)
const ICONS: [string, string][] = [
  ["earbuds", "🎧"], ["headphones", "🎧"], ["speaker", "🔊"], ["watch", "⌚"],
  ["power bank", "🔋"], ["backpack", "🎒"], ["phone", "📱"], ["mouse", "🖱️"],
  ["keyboard", "⌨️"], ["webcam", "📷"], ["kurta", "👕"], ["hoodie", "🧥"],
  ["jacket", "🧥"], ["wallet", "👛"], ["sunglasses", "🕶️"], ["shirt", "👔"],
  ["shoes", "👟"], ["sneakers", "👟"], ["handbag", "👜"], ["sofa", "🛋️"],
  ["cushion", "🛏️"], ["bedsheet", "🛏️"], ["wall art", "🖼️"], ["clock", "🕒"],
  ["lamp", "💡"], ["mug", "☕"], ["basket", "🧺"], ["face wash", "🧴"],
  ["moisturizer", "🧴"], ["perfume", "🌸"], ["lipstick", "💄"], ["hair dryer", "💨"],
  ["yoga", "🧘"], ["dumbbell", "🏋️"], ["football", "⚽"], ["cricket", "🏏"],
  ["bottle", "💧"], ["teddy", "🧸"], ["blocks", "🧱"], ["rc car", "🚗"],
  ["puzzle", "🧩"], ["book", "📚"],
];

// Category ke hisaab se background rang
const TINTS: Record<string, string> = {
  Electronics: "bg-blue-100",
  Fashion: "bg-pink-100",
  Home: "bg-amber-100",
  Beauty: "bg-rose-100",
  Sports: "bg-green-100",
  Toys: "bg-purple-100",
  Books: "bg-orange-100",
};

function iconFor(name: string) {
  const n = name.toLowerCase();
  const hit = ICONS.find(([key]) => n.includes(key));
  return hit ? hit[1] : "🛍️";
}

// Asli image ho to wo, warna icon wala tile
function ProductVisual({ p }: { p: Product }) {
  const real = p.images?.[0];
  const isPlaceholder = !real || real.includes("placehold.co") || real.includes("loremflickr");
  if (!isPlaceholder) {
    return <img src={real} alt={p.name} className="mb-2 h-32 w-full rounded object-cover" />;
  }
  return (
    <div
      className={
        "mb-2 flex h-32 items-center justify-center rounded text-6xl " +
        (TINTS[p.category] || "bg-gray-100")
      }
    >
      {iconFor(p.name)}
    </div>
  );
}

export default function Home() {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("newest");
  const [inStock, setInStock] = useState(false);
  const [items, setItems] = useState<Product[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { add } = useCart();

  // reset = true: nayi search, false: "Load more"
  async function load(reset: boolean) {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (category) params.set("category", category);
    if (sort !== "newest") params.set("sort", sort);
    if (inStock) params.set("inStock", "true");
    if (!reset && cursor) params.set("cursor", cursor);
    const data = await api<Page>(`/products?${params.toString()}`);
    setItems((prev) => (reset ? data.items : [...prev, ...data.items]));
    setCursor(data.nextCursor);
    setLoading(false);
  }

  useEffect(() => {
    load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, sort, inStock]);

  // Frontend .filter(): type karte hi turant naam se filter
  const visible = items.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));

  const field = "rounded border px-3 py-2 text-sm";

  return (
    <div className="mx-auto max-w-6xl p-6">
      <div className="mb-6 rounded-lg bg-blue-50 p-6">
        <h1 className="text-2xl font-semibold text-blue-900">Shop from many sellers, one checkout</h1>
        <p className="text-sm text-blue-800">Your payment is held safely until delivery</p>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className={
              "rounded-full border px-4 py-1 text-sm " +
              (category === c ? "bg-blue-600 text-white" : "bg-white")
            }
          >
            {c || "All"}
          </button>
        ))}
      </div>

      <div className="mb-6 flex flex-wrap gap-3">
        <input
          className={field + " min-w-60 flex-1"}
          placeholder="Search products"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && load(true)}
        />
        <button className="rounded bg-blue-600 px-4 py-2 text-sm text-white" onClick={() => load(true)}>
          Search
        </button>
        <select className={field} value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="newest">Newest</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
          <option value="popular">Popular</option>
        </select>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={inStock} onChange={(e) => setInStock(e.target.checked)} />
          In stock only
        </label>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
        {visible.map((p) => (
          <div key={p.id} className="rounded-lg border bg-white p-3">
            <ProductVisual p={p} />
            <p className="font-medium">{p.name}</p>
            <p className="text-xs text-gray-500">by {p.vendor.businessName}</p>
            <p className="mt-1 text-sm">{money(p.priceMinor)}</p>
            <p className={"text-xs " + (p.stock > 0 ? "text-green-700" : "text-red-600")}>
              {p.stock > 0 ? "In stock (" + p.stock + ")" : "Out of stock"}
            </p>
            <button
              disabled={p.stock === 0}
              className="mt-2 w-full rounded bg-blue-600 py-1.5 text-sm text-white disabled:bg-gray-300"
              onClick={() =>
                add({
                  productId: p.id,
                  name: p.name,
                  priceMinor: p.priceMinor,
                  vendorName: p.vendor.businessName,
                })
              }
            >
              Add to cart
            </button>
          </div>
        ))}
      </div>

      {visible.length === 0 && !loading && <p className="mt-6 text-gray-500">No products found.</p>}
      {cursor && (
        <button
          className="mt-6 rounded border px-4 py-2"
          disabled={loading}
          onClick={() => load(false)}
        >
          {loading ? "Loading..." : "Load more"}
        </button>
      )}
    </div>
  );
}