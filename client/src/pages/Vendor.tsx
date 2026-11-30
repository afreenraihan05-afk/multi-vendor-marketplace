import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { api } from "../services/api";
import { money } from "../services/format";

type Product = { id: string; name: string; priceMinor: number; stock: number; archived: boolean };
type VendorOrder = { id: string; status: string; subtotalMinor: number };

const EMPTY = { name: "", description: "", price: "", category: "Electronics", stock: "", image: "" };

export default function Vendor() {
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<VendorOrder[]>([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState(EMPTY);

  async function load() {
    try {
      setProducts(await api<Product[]>("/products/vendor/mine"));
      setOrders(await api<VendorOrder[]>("/orders/vendor/mine"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }
  useEffect(() => {
    load();
  }, []);

  async function addProduct(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api("/products", {
        method: "POST",
        body: {
          name: form.name,
          description: form.description,
          priceMinor: Math.round(Number(form.price) * 100), // Rs ko paisa me
          category: form.category,
          stock: Number(form.stock),
          images: form.image ? [form.image] : [],
        },
      });
      setForm(EMPTY);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    }
  }

  async function act(path: string, method: string) {
    setError("");
    try {
      await api(path, { method });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    }
  }

  const input = "rounded border px-3 py-2 text-sm";
  return (
    <div className="mx-auto max-w-4xl p-6">
      <h1 className="mb-4 text-xl font-semibold">Vendor dashboard</h1>
      {error && <p className="mb-3 text-red-600">{error}</p>}

      <h2 className="mb-2 font-medium">Add product</h2>
      <form onSubmit={addProduct} className="mb-6 flex flex-wrap gap-2 rounded-lg border bg-white p-4">
        <input className={input} placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input className={input} placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <input className={input + " w-28"} placeholder="Price (Rs)" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
        <select className={input} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
          {["Electronics", "Fashion", "Home", "Books"].map((c) => <option key={c}>{c}</option>)}
        </select>
        <input className={input + " w-24"} placeholder="Stock" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} />
        <input className={input} placeholder="Image URL (optional)" value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} />
        <button className="rounded bg-blue-600 px-4 py-2 text-sm text-white">Add</button>
      </form>

      <h2 className="mb-2 font-medium">My products</h2>
      <div className="mb-6 rounded-lg border bg-white">
        {products.map((p) => (
          <div key={p.id} className="flex items-center justify-between border-b p-3 text-sm last:border-0">
            <span>{p.name} ({money(p.priceMinor)}, stock {p.stock}) {p.archived && "[archived]"}</span>
            <span className="flex gap-2">
              <button className="rounded border px-2 py-1" onClick={() => act(`/products/${p.id}/archive`, "PATCH")}>Archive</button>
              <button className="rounded border px-2 py-1 text-red-600" onClick={() => act(`/products/${p.id}`, "DELETE")}>Delete</button>
            </span>
          </div>
        ))}
      </div>

      <h2 className="mb-2 font-medium">My orders</h2>
      <div className="rounded-lg border bg-white">
        {orders.length === 0 && <p className="p-3 text-sm text-gray-500">No orders yet.</p>}
        {orders.map((o) => (
          <div key={o.id} className="flex items-center justify-between border-b p-3 text-sm last:border-0">
            <span>Order {o.id.slice(-8)}: {money(o.subtotalMinor)} <b>{o.status}</b></span>
            {o.status === "PAID" && (
              <button className="rounded bg-blue-600 px-3 py-1 text-white" onClick={() => act(`/orders/vendor/${o.id}/ship`, "PATCH")}>
                Mark shipped
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}