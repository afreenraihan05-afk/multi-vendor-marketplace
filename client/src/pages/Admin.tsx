import { useEffect, useState } from "react";
import { api } from "../services/api";
import { money } from "../services/format";

type Payout = { id: string; amountMinor: number; status: string; vendorOrder: { vendor: { businessName: string } } };
type Dispute = { id: string; totalMinor: number; buyer: { name: string; email: string } };
type Vendor = { id: string; businessName: string; taxId: string; approved: boolean };
type Analytics = {
  ordersPerDay: Record<string, number>;
  revenuePerVendor: Record<string, number>;
  platformFeeMinor: number;
};

export default function Admin() {
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [stats, setStats] = useState<Analytics | null>(null);
  const [error, setError] = useState("");

  async function load() {
    try {
      setPayouts(await api<Payout[]>("/orders/admin/payouts"));
      setDisputes(await api<Dispute[]>("/refunds/admin/disputes"));
      setVendors(await api<Vendor[]>("/admin/vendors"));
      setStats(await api<Analytics>("/admin/analytics"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }
  useEffect(() => {
    load();
  }, []);

  async function act(path: string, body?: unknown) {
    setError("");
    try {
      await api(path, { method: "POST", body });
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  }

  const btn = "rounded border px-2 py-1 text-sm";
  const card = "mb-6 rounded-lg border bg-white";
  return (
    <div className="mx-auto max-w-4xl p-6">
      <h1 className="mb-4 text-xl font-semibold">Admin dashboard</h1>
      {error && <p className="mb-3 text-red-600">{error}</p>}

      {stats && (
        <div className="mb-6 grid gap-3 md:grid-cols-3">
          <div className="rounded-lg border bg-white p-4"><p className="text-xs text-gray-500">Platform revenue</p><p className="text-xl font-semibold">{money(stats.platformFeeMinor)}</p></div>
          <div className="rounded-lg border bg-white p-4"><p className="text-xs text-gray-500">Orders per day</p>{Object.entries(stats.ordersPerDay).map(([d, n]) => <p key={d} className="text-sm">{d}: {n}</p>)}</div>
          <div className="rounded-lg border bg-white p-4"><p className="text-xs text-gray-500">Revenue per vendor</p>{Object.entries(stats.revenuePerVendor).map(([v, r]) => <p key={v} className="text-sm">{v}: {money(r)}</p>)}</div>
        </div>
      )}

      <h2 className="mb-2 font-medium">Vendor onboarding</h2>
      <div className={card}>
        {vendors.map((v) => (
          <div key={v.id} className="flex items-center justify-between border-b p-3 text-sm last:border-0">
            <span>{v.businessName} (tax ID {v.taxId}) {v.approved ? "[approved]" : "[pending]"}</span>
            {!v.approved && <button className={btn} onClick={() => act(`/admin/vendors/${v.id}/approve`, { approved: true })}>Approve</button>}
          </div>
        ))}
      </div>

      <h2 className="mb-2 font-medium">Refund disputes</h2>
      <div className={card}>
        {disputes.length === 0 && <p className="p-3 text-sm text-gray-500">No disputes.</p>}
        {disputes.map((d) => (
          <div key={d.id} className="flex items-center justify-between border-b p-3 text-sm last:border-0">
            <span>{d.buyer.name} ({d.buyer.email}), {money(d.totalMinor)}</span>
            <span className="flex gap-2">
              <button className={btn} onClick={() => act(`/refunds/admin/${d.id}/approve`)}>Approve refund</button>
              <button className={btn} onClick={() => act(`/refunds/admin/${d.id}/reject`)}>Reject</button>
            </span>
          </div>
        ))}
      </div>

      <h2 className="mb-2 font-medium">Vendor payouts</h2>
      <div className={card}>
        {payouts.length === 0 && <p className="p-3 text-sm text-gray-500">No payouts yet.</p>}
        {payouts.map((p) => (
          <div key={p.id} className="flex items-center justify-between border-b p-3 text-sm last:border-0">
            <span>{p.vendorOrder.vendor.businessName}: {money(p.amountMinor)} <b>{p.status}</b></span>
            {p.status === "SCHEDULED" && (
              <span className="flex gap-2">
                <button className={btn} onClick={() => act(`/orders/admin/payouts/${p.id}/approve`)}>Approve</button>
                <button className={btn} onClick={() => act(`/orders/admin/payouts/${p.id}/reject`)}>Reject</button>
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}