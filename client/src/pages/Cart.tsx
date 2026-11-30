import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../services/api";
import { money } from "../services/format";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";

const FEE_PERCENT = 10; // sirf dikhane ke liye, asli hisaab server karta hai

type CheckoutResult = { orderId: string; totalMinor: number; feeMinor: number };

export default function Cart() {
  const { items, remove, clear } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Checkout vendor ke hisaab se items ko group karta hai
  const groups: Record<string, typeof items> = {};
  for (const i of items) {
    if (!groups[i.vendorName]) groups[i.vendorName] = [];
    groups[i.vendorName].push(i);
  }

  const vendorTotals = Object.entries(groups).map(([vendor, list]) => {
    const subtotal = list.reduce((s, i) => s + i.priceMinor * i.qty, 0);
    return { vendor, list, subtotal, fee: Math.round((subtotal * FEE_PERCENT) / 100) };
  });
  const grandTotal = vendorTotals.reduce((s, v) => s + v.subtotal + v.fee, 0);
  const totalFee = vendorTotals.reduce((s, v) => s + v.fee, 0);

  async function pay() {
    setError("");
    setBusy(true);
    try {
      // 1) Order banao (server price, stock aur fee khud nikalta hai)
      const order = await api<CheckoutResult>("/checkout", {
        method: "POST",
        body: { items: items.map((i) => ({ productId: i.productId, qty: i.qty })) },
      });
      // 2) Mock payment: order PAID ho jata hai, paisa escrow me
      await api(`/orders/${order.orderId}/mock-pay`, { method: "POST" });
      clear();
      navigate("/orders");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Payment failed");
    } finally {
      setBusy(false);
    }
  }

  if (items.length === 0)
    return (
      <div className="mx-auto max-w-3xl p-6">
        <p className="text-gray-500">Your cart is empty.</p>
        <Link to="/" className="text-blue-600">Go shopping</Link>
      </div>
    );

  return (
    <div className="mx-auto max-w-3xl p-6">
      <h1 className="mb-4 text-xl font-semibold">Checkout</h1>

      {vendorTotals.map((v) => (
        <div key={v.vendor} className="mb-4 rounded-lg border bg-white p-4">
          <p className="mb-2 font-medium">{v.vendor}</p>
          {v.list.map((i) => (
            <div key={i.productId} className="flex items-center justify-between py-1 text-sm">
              <span>{i.name} x{i.qty}</span>
              <span className="flex items-center gap-3">
                {money(i.priceMinor * i.qty)}
                <button className="text-red-600" onClick={() => remove(i.productId)}>Remove</button>
              </span>
            </div>
          ))}
          <div className="mt-2 flex justify-between border-t pt-2 text-sm">
            <span>Vendor total</span>
            <span>{money(v.subtotal)}</span>
          </div>
        </div>
      ))}

      <div className="rounded-lg border bg-white p-4 text-sm">
        <div className="flex justify-between text-gray-600">
          <span>Platform fee ({FEE_PERCENT}%)</span>
          <span>{money(totalFee)}</span>
        </div>
        <div className="mt-1 flex justify-between text-base font-semibold">
          <span>Total</span>
          <span>{money(grandTotal)}</span>
        </div>
        <p className="mt-3 rounded bg-green-50 p-2 text-green-800">
          Payment is held safely until you confirm delivery
        </p>
        {error && <p className="mt-3 text-red-600">{error}</p>}

        {!user ? (
          <Link to="/login" className="mt-3 block rounded bg-blue-600 py-2 text-center text-white">
            Login to pay
          </Link>
        ) : user.role !== "BUYER" ? (
          <p className="mt-3 text-gray-500">Only buyer accounts can place orders.</p>
        ) : (
          <button
            disabled={busy}
            onClick={pay}
            className="mt-3 w-full rounded bg-blue-600 py-2 text-white disabled:bg-gray-300"
          >
            {busy ? "Processing..." : "Pay now (test payment)"}
          </button>
        )}
      </div>
    </div>
  );
}