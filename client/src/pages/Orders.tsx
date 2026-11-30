import { useEffect, useState } from "react";
import { api } from "../services/api";
import { money } from "../services/format";

type Order = {
  id: string;
  status: string;
  totalMinor: number;
  feeMinor: number;
  createdAt: string;
  vendorOrders: { id: string; subtotalMinor: number; status: string }[];
};

const COLORS: Record<string, string> = {
  PENDING: "bg-gray-100 text-gray-700",
  PAID: "bg-blue-100 text-blue-800",
  SHIPPED: "bg-amber-100 text-amber-800",
  DELIVERED: "bg-green-100 text-green-800",
  REFUNDED: "bg-purple-100 text-purple-800",
  DISPUTED: "bg-red-100 text-red-800",
  CANCELLED: "bg-gray-100 text-gray-700",
};

export default function Orders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState("");

  async function load() {
    try {
      setOrders(await api<Order[]>("/orders/mine"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load orders");
    }
  }
  useEffect(() => {
    load();
  }, []);

  async function act(path: string) {
    setError("");
    try {
      await api(path, { method: "POST" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed");
    }
  }

  return (
    <div className="mx-auto max-w-3xl p-6">
      <h1 className="mb-4 text-xl font-semibold">My orders</h1>
      {error && <p className="mb-3 text-red-600">{error}</p>}
      {orders.length === 0 && !error && <p className="text-gray-500">No orders yet.</p>}

      {orders.map((o) => (
        <div key={o.id} className="mb-4 rounded-lg border bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">Order {o.id.slice(-8)}</p>
            <span className={"rounded px-2 py-0.5 text-xs " + (COLORS[o.status] || "")}>{o.status}</span>
          </div>
          <p className="mt-1 text-sm">
            Total {money(o.totalMinor)} (fee {money(o.feeMinor)}), {o.vendorOrders.length} vendor(s)
          </p>

          <div className="mt-3 flex items-center gap-3 text-sm">
            {o.status === "PAID" && <span className="text-gray-500">Waiting for the vendor to ship</span>}
            {o.status === "SHIPPED" && (
              <button
                className="rounded bg-green-600 px-3 py-1 text-white"
                onClick={() => act(`/orders/${o.id}/confirm-delivery`)}
              >
                Confirm delivery
              </button>
            )}
            {o.status === "DELIVERED" && (
              <button
                className="rounded border px-3 py-1"
                onClick={() => act(`/refunds/${o.id}/request`)}
              >
                Request refund
              </button>
            )}
            {o.status === "DISPUTED" && <span className="text-red-700">Refund request is under review</span>}
          </div>
        </div>
      ))}
    </div>
  );
}