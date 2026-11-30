import { useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";
import type { User } from "../context/AuthContext";

export default function Login() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [form, setForm] = useState({
    email: "", password: "", name: "", role: "BUYER",
    businessName: "", taxId: "", bankAccount: "",
  });
  const [error, setError] = useState("");
  const { login } = useAuth();
  const navigate = useNavigate();

  const set = (k: string, v: string) => setForm({ ...form, [k]: v });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    try {
      if (mode === "register") {
        await api("/auth/register", {
          method: "POST",
          body: {
            email: form.email, password: form.password, name: form.name, role: form.role,
            vendor: form.role === "VENDOR"
              ? { businessName: form.businessName, taxId: form.taxId, bankAccount: form.bankAccount }
              : undefined,
          },
        });
      }
      const data = await api<{ token: string; user: User }>("/auth/login", {
        method: "POST",
        body: { email: form.email, password: form.password },
      });
      login(data.token, data.user);
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    }
  }

  const input = "w-full rounded border px-3 py-2";

  return (
    <div className="mx-auto mt-10 max-w-sm rounded-lg border bg-white p-6">
      <h1 className="mb-4 text-xl font-semibold">{mode === "login" ? "Login" : "Create account"}</h1>
      <form onSubmit={submit} className="space-y-3">
        {mode === "register" && (
          <>
            <input className={input} placeholder="Name" value={form.name} onChange={(e) => set("name", e.target.value)} />
            <select className={input} value={form.role} onChange={(e) => set("role", e.target.value)}>
              <option value="BUYER">Buyer</option>
              <option value="VENDOR">Vendor</option>
            </select>
            {form.role === "VENDOR" && (
              <>
                <input className={input} placeholder="Business name" value={form.businessName} onChange={(e) => set("businessName", e.target.value)} />
                <input className={input} placeholder="Tax ID" value={form.taxId} onChange={(e) => set("taxId", e.target.value)} />
                <input className={input} placeholder="Bank account" value={form.bankAccount} onChange={(e) => set("bankAccount", e.target.value)} />
              </>
            )}
          </>
        )}
        <input className={input} type="email" placeholder="Email" value={form.email} onChange={(e) => set("email", e.target.value)} />
        <input className={input} type="password" placeholder="Password (8+ characters)" value={form.password} onChange={(e) => set("password", e.target.value)} />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className="w-full rounded bg-blue-600 py-2 text-white">
          {mode === "login" ? "Login" : "Register"}
        </button>
      </form>
      <button
        className="mt-3 text-sm text-blue-600"
        onClick={() => setMode(mode === "login" ? "register" : "login")}
      >
        {mode === "login" ? "New here? Create an account" : "Already have an account? Login"}
      </button>
    </div>
  );
}